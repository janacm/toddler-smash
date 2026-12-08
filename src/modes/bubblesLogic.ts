import { companionPosition } from '../companion/companionLayout'
import { CONFIG } from '../config'

/**
 * Pure maths for the Bubbles sub-game: how many bubbles, how big, where they
 * may appear, which one a tap, a key or a swiping finger pops, and which note
 * a pop plays. No Phaser import, so Vitest covers all of it.
 */

export interface Point {
  x: number
  y: number
}

export interface Circle extends Point {
  r: number
}

/** A bubble as the hit tests see it. `alive` is false while it is respawning, dimmed or fading out. */
export interface HitBubble extends Circle {
  alive: boolean
}

/** A rectangle bubbles keep out of. `fade` zones also fade a bubble out as it rises into them. */
export interface Zone {
  left: number
  top: number
  right: number
  bottom: number
  fade: boolean
}

export interface RadiusRange {
  min: number
  max: number
}

export interface ZoneInput {
  width: number
  height: number
  insets: { top: number; right: number; bottom: number; left: number }
  /** Left edge and bottom edge of the top-right switcher row. */
  switcherLeft: number
  switcherBottom: number
  /** Bedtime nudges the companion below the moon. */
  night?: boolean
}

const B = CONFIG.bubbles

/** Pentatonic note-table indices for a pop: the biggest bubble is lowest. */
export const PITCH_LOW = 2
export const PITCH_HIGH = 10

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Bubbles on screen: about 10 on desktop, about 6 on a phone, fewer in Bedtime. */
export function bubbleCount(width: number, height: number, night: boolean): number {
  const base = width < 600 ? B.phoneCount : height < 500 ? B.compactCount : B.desktopCount
  return Math.max(B.minCount, night ? base - B.nightFewer : base)
}

/** Smallest and largest radius. The smallest is always finger-sized (44 px or more). */
export function radiusRange(width: number, height: number): RadiusRange {
  const short = Math.min(width, height)
  const min = clamp(short * B.minRadiusFrac, B.minRadiusFloor, B.minRadiusCeil)
  const max = Math.max(min + 8, clamp(short * B.maxRadiusFrac, B.maxRadiusFloor, B.maxRadiusCeil))
  return { min, max }
}

export function pickRadius(range: RadiusRange, rng: () => number): number {
  return range.min + (range.max - range.min) * rng()
}

/** A bubble's note: bigger = lower, always inside the pentatonic note table. */
export function pitchIndexForRadius(r: number, range: RadiusRange): number {
  const t = range.max === range.min ? 0 : clamp((r - range.min) / (range.max - range.min), 0, 1)
  return Math.round(PITCH_HIGH - t * (PITCH_HIGH - PITCH_LOW))
}

/** Roughly one respawn in eight is golden, and never while one is already alive. */
export function shouldBeGolden(rng: () => number, goldenAlive: boolean, chance: number = B.goldenChance): boolean {
  return !goldenAlive && rng() < chance
}

/** The bubble a tap lands on, with generous slop. If several overlap, the nearest centre wins. */
export function hitIndex(bubbles: readonly HitBubble[], x: number, y: number, slop: number = B.hitSlop): number {
  let best = -1
  let bestDist = Infinity
  bubbles.forEach((b, i) => {
    if (!b.alive) return
    const d = Math.hypot(x - b.x, y - b.y)
    if (d <= b.r * slop && d < bestDist) {
      best = i
      bestDist = d
    }
  })
  return best
}

/** The poppable bubble nearest (centre to point) to a key's on-screen position, or -1. */
export function nearestIndex(bubbles: readonly HitBubble[], x: number, y: number): number {
  let best = -1
  let bestDist = Infinity
  bubbles.forEach((b, i) => {
    if (!b.alive) return
    const d = Math.hypot(x - b.x, y - b.y)
    if (d < bestDist) {
      best = i
      bestDist = d
    }
  })
  return best
}

/** Distance from point `p` to segment `a`-`b`, and how far along it (0..1) the closest point is. */
export function segmentProximity(p: Point, a: Point, b: Point): { dist: number; t: number } {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = dx * dx + dy * dy
  const t = len === 0 ? 0 : clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len, 0, 1)
  return { dist: Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy), t }
}

/** Every poppable bubble a finger's move from `from` to `to` sweeps through, in the order it crosses them. */
export function sweptIndices(
  bubbles: readonly HitBubble[],
  from: Point,
  to: Point,
  slop: number = B.hitSlop,
): number[] {
  const swept: { i: number; t: number }[] = []
  bubbles.forEach((b, i) => {
    if (!b.alive) return
    const { dist, t } = segmentProximity(b, from, to)
    if (dist <= b.r * slop) swept.push({ i, t })
  })
  return swept.sort((p, q) => p.t - q.t).map((s) => s.i)
}

/** Keep-clear rectangles: top-right switcher row, top-left companion, top-centre logo, bottom tray. */
export function reservedZones(input: ZoneInput): Zone[] {
  const { width, height, insets } = input
  const phone = width < 600
  const { x: companionX, y: companionY } = companionPosition(width, height, insets, input.night ?? false)
  const trayHalf = phone ? 170 : 220
  const trayHeight = (phone ? CONFIG.discovery.mobileBadgeStampSize : CONFIG.discovery.badgeStampSize) + 30
  return [
    { left: input.switcherLeft - 12, top: 0, right: width, bottom: input.switcherBottom + 14, fade: true },
    { left: 0, top: 0, right: companionX + 70, bottom: companionY + 64, fade: true },
    { left: width / 2 - 100, top: 0, right: width / 2 + 100, bottom: insets.top + 34, fade: true },
    {
      left: width / 2 - trayHalf,
      top: height - insets.bottom - trayHeight,
      right: width / 2 + trayHalf,
      bottom: height,
      fade: false,
    },
  ]
}

/** Gap between a circle's edge and a zone: negative when they overlap. */
export function zoneGap(c: Circle, z: Zone): number {
  const dx = Math.max(z.left - c.x, 0, c.x - z.right)
  const dy = Math.max(z.top - c.y, 0, c.y - z.bottom)
  return Math.hypot(dx, dy) - c.r
}

export function inAnyZone(c: Circle, zones: readonly Zone[], pad = 0): boolean {
  return zones.some((z) => zoneGap(c, z) < pad)
}

/**
 * 1 when well clear of every fade zone, falling to 0 as the bubble's edge
 * reaches one. At 0 the bubble is retired and re-enters from the bottom.
 */
export function zoneFade(c: Circle, zones: readonly Zone[], band: number = B.zoneFadePx): number {
  let fade = 1
  for (const z of zones) {
    if (!z.fade) continue
    fade = Math.min(fade, clamp(zoneGap(c, z) / band, 0, 1))
  }
  return fade
}

/**
 * Pick a spot for a bubble of radius `r`: 'scatter' anywhere on screen (the
 * first fill), 'bottom' just below the screen edge (a bubble that drifted away),
 * 'lower' somewhere in the lower part of the screen (a popped bubble, so a
 * mashed field refills at once). It never lands
 * in a keep-clear zone and prefers not to overlap another bubble; when every
 * try overlaps it takes the least-overlapping one rather than fail.
 */
export function placeBubble(
  rng: () => number,
  width: number,
  height: number,
  r: number,
  zones: readonly Zone[],
  others: readonly Circle[],
  mode: 'scatter' | 'bottom' | 'lower',
): Point {
  const margin = 12
  const minX = r + margin
  const maxX = width - r - margin
  const fallback: Point = { x: width / 2, y: height + r + 8 }
  let best: Point | null = null
  let bestGap = -Infinity
  // Prefer a spot clear of the whole fade band so a bubble starts fully opaque; on a cramped
  // screen (a landscape phone) settle for half the band, then none, instead of giving up.
  const pads = mode === 'bottom' ? [6] : [B.zoneFadePx, B.zoneFadePx / 2, 0]
  for (const pad of pads) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const x = maxX > minX ? minX + (maxX - minX) * rng() : width / 2
      const y =
        mode === 'bottom'
          ? height + r + 8 + rng() * r
          : mode === 'lower'
            ? height * B.refillTopFrac + r + (height * (1 - B.refillTopFrac) - 2 * r) * rng()
            : r + (height - 2 * r) * rng()
      if (inAnyZone({ x, y, r }, zones, pad)) continue
      const gap = others.reduce((g, o) => Math.min(g, Math.hypot(x - o.x, y - o.y) - (r + o.r)), Infinity)
      if (gap >= 0) return { x, y }
      if (gap > bestGap) {
        best = { x, y }
        bestGap = gap
      }
    }
    // A visible spot that only overlaps another bubble beats a wider clearance with no spot at all.
    if (best) return best
  }
  return fallback
}

/**
 * A bubble whose centre is still below the bottom edge (a re-entry) is not on
 * screen yet: keys and taps must skip it, so a press shows the on-screen puff
 * instead of popping a bubble nobody can see.
 */
export function isOnScreen(c: Point, width: number, height: number): boolean {
  return c.x >= 0 && c.x <= width && c.y <= height
}

/** Horizontal sway at `ageSec`, in px from the bubble's base column. */
export function swayOffset(amp: number, speed: number, ageSec: number, phase: number): number {
  return Math.sin(ageSec * speed + phase) * amp
}

/** Distance risen this frame: slower in Bedtime through both the mood's speed scale and the tween time scale. */
export function riseDistance(pxPerSec: number, dtMs: number, speedScale: number, timeScale: number): number {
  return (pxPerSec * dtMs * speedScale * timeScale) / 1000
}
