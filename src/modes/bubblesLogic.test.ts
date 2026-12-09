import { computeSwitcherLayout } from '../switcherLayout'
import { companionPosition } from '../companion/companionLayout'
import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import {
  bubbleCount,
  hitIndex,
  inAnyZone,
  isOnScreen,
  nearestIndex,
  pickRadius,
  pitchIndexForRadius,
  PITCH_HIGH,
  PITCH_LOW,
  placeBubble,
  radiusRange,
  reservedZones,
  riseDistance,
  segmentProximity,
  shouldBeGolden,
  swayOffset,
  sweptIndices,
  zoneFade,
  zoneGap,
  type HitBubble,
  type Zone,
} from './bubblesLogic'

/** A deterministic rng cycling through the given values. */
function seq(...values: number[]): () => number {
  let i = 0
  return () => values[i++ % values.length]
}

const bubble = (x: number, y: number, r = 50, alive = true): HitBubble => ({ x, y, r, alive })

describe('bubbleCount', () => {
  it('is about 10 on desktop, about 6 on a phone and fewer in Bedtime', () => {
    expect(bubbleCount(1280, 800, false)).toBe(10)
    expect(bubbleCount(390, 844, false)).toBe(6)
    expect(bubbleCount(844, 390, false)).toBe(7)
    expect(bubbleCount(1280, 800, true)).toBeLessThan(bubbleCount(1280, 800, false))
    expect(bubbleCount(390, 844, true)).toBeLessThan(bubbleCount(390, 844, false))
  })

  it('never drops below the minimum', () => {
    expect(bubbleCount(320, 568, true)).toBeGreaterThanOrEqual(CONFIG.bubbles.minCount)
    expect(bubbleCount(844, 390, true)).toBeGreaterThanOrEqual(CONFIG.bubbles.minCount)
  })
})

describe('radiusRange', () => {
  it('keeps every bubble finger-sized, at least 44 px, on every screen', () => {
    for (const [w, h] of [[320, 568], [390, 844], [844, 390], [568, 320], [1280, 800], [2560, 1440]]) {
      const range = radiusRange(w, h)
      expect(range.min, `${w}x${h}`).toBeGreaterThanOrEqual(44)
      expect(range.max, `${w}x${h}`).toBeGreaterThan(range.min)
      expect(range.max, `${w}x${h}`).toBeLessThanOrEqual(CONFIG.bubbles.maxRadiusCeil)
    }
  })

  it('picks radii inside the range', () => {
    const range = radiusRange(1280, 800)
    expect(pickRadius(range, () => 0)).toBe(range.min)
    expect(pickRadius(range, () => 1)).toBe(range.max)
  })
})

describe('pitchIndexForRadius', () => {
  const range = { min: 40, max: 100 }
  it('is lower for bigger bubbles and stays inside the note table', () => {
    expect(pitchIndexForRadius(100, range)).toBe(PITCH_LOW)
    expect(pitchIndexForRadius(40, range)).toBe(PITCH_HIGH)
    expect(pitchIndexForRadius(70, range)).toBeLessThan(pitchIndexForRadius(50, range))
    expect(pitchIndexForRadius(500, range)).toBe(PITCH_LOW)
    expect(pitchIndexForRadius(1, range)).toBe(PITCH_HIGH)
    expect(PITCH_HIGH).toBeLessThan(15)
  })

  it('copes with a degenerate range', () => {
    expect(pitchIndexForRadius(50, { min: 50, max: 50 })).toBe(PITCH_HIGH)
  })
})

describe('shouldBeGolden', () => {
  it('follows the chance, and never while a golden bubble is alive', () => {
    expect(shouldBeGolden(() => 0.1, false)).toBe(true)
    expect(shouldBeGolden(() => 0.2, false)).toBe(false)
    expect(shouldBeGolden(() => 0, true)).toBe(false)
    expect(shouldBeGolden(() => 0.5, false, 0.9)).toBe(true)
  })
})

describe('hitIndex', () => {
  const bubbles = [bubble(100, 100, 40), bubble(300, 100, 40), bubble(500, 100, 40, false)]

  it('hits inside the bubble and within the generous slop, not beyond', () => {
    expect(hitIndex(bubbles, 100, 100)).toBe(0)
    expect(hitIndex(bubbles, 100 + 40 * 1.2, 100)).toBe(0)
    expect(hitIndex(bubbles, 100 + 40 * 1.3, 100)).toBe(-1)
    expect(hitIndex(bubbles, 300, 130)).toBe(1)
  })

  it('ignores bubbles that are not poppable', () => {
    expect(hitIndex(bubbles, 500, 100)).toBe(-1)
  })

  it('picks the nearest centre when bubbles overlap', () => {
    const pair = [bubble(100, 100, 60), bubble(150, 100, 60)]
    expect(hitIndex(pair, 140, 100)).toBe(1)
    expect(hitIndex(pair, 110, 100)).toBe(0)
  })
})

describe('nearestIndex', () => {
  it('finds the nearest poppable bubble, however far away', () => {
    const bubbles = [bubble(100, 100), bubble(700, 700), bubble(400, 400, 50, false)]
    expect(nearestIndex(bubbles, 380, 380)).toBe(0)
    expect(nearestIndex(bubbles, 650, 650)).toBe(1)
  })

  it('returns -1 when every bubble is respawning', () => {
    expect(nearestIndex([bubble(1, 1, 50, false)], 0, 0)).toBe(-1)
    expect(nearestIndex([], 0, 0)).toBe(-1)
  })
})

describe('segmentProximity and sweptIndices', () => {
  it('measures distance to a segment, clamped at its ends', () => {
    expect(segmentProximity({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toEqual({ dist: 3, t: 0.5 })
    expect(segmentProximity({ x: -4, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toEqual({ dist: 5, t: 0 })
    expect(segmentProximity({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toEqual({ dist: 5, t: 0 })
  })

  it('pops every bubble a stroke crosses, in crossing order, and none it misses', () => {
    const bubbles = [bubble(400, 100, 30), bubble(200, 100, 30), bubble(300, 300, 30), bubble(600, 100, 30, false)]
    expect(sweptIndices(bubbles, { x: 100, y: 100 }, { x: 700, y: 100 })).toEqual([1, 0])
  })

  it('counts a stroke that passes within the slop but outside the bubble', () => {
    const bubbles = [bubble(200, 100, 40)]
    expect(sweptIndices(bubbles, { x: 0, y: 140 }, { x: 400, y: 140 })).toEqual([0])
    expect(sweptIndices(bubbles, { x: 0, y: 160 }, { x: 400, y: 160 })).toEqual([])
  })

  it('treats a stationary point as a tap', () => {
    const p = { x: 200, y: 100 }
    expect(sweptIndices([bubble(200, 100, 40)], p, p)).toEqual([0])
  })
})

describe('zones', () => {
  const input = { width: 1280, height: 800, insets: { top: 0, right: 0, bottom: 0, left: 0 }, switcherLeft: 924, switcherBottom: 116 }
  const zones = reservedZones(input)
  const phone = reservedZones({ width: 390, height: 844, insets: { top: 47, right: 0, bottom: 34, left: 0 }, switcherLeft: 60, switcherBottom: 140 })

  it('reserves the switcher row, companion, logo and tray', () => {
    expect(zones).toHaveLength(4)
    expect(inAnyZone({ x: 1100, y: 60, r: 50 }, zones)).toBe(true)
    expect(inAnyZone({ x: 54, y: 88, r: 40 }, zones)).toBe(true)
    expect(inAnyZone({ x: 640, y: 10, r: 40 }, zones)).toBe(true)
    expect(inAnyZone({ x: 640, y: 780, r: 40 }, zones)).toBe(true)
    expect(inAnyZone({ x: 640, y: 400, r: 50 }, zones)).toBe(false)
  })

  it('moves the companion zone lower on phones and honours safe-area insets', () => {
    expect(inAnyZone({ x: 54, y: 200, r: 40 }, phone)).toBe(true)
    expect(inAnyZone({ x: 54, y: 400, r: 40 }, phone)).toBe(false)
    const tray = phone[3]
    expect(tray.bottom).toBe(844)
    expect(tray.top).toBeLessThan(844 - 34 - 42)
    expect(tray.fade).toBe(false)
  })

  it('measures the gap from a circle to a zone', () => {
    const z: Zone = { left: 100, top: 100, right: 200, bottom: 200, fade: true }
    expect(zoneGap({ x: 150, y: 150, r: 10 }, z)).toBe(-10)
    expect(zoneGap({ x: 250, y: 150, r: 10 }, z)).toBe(40)
    expect(zoneGap({ x: 203, y: 204, r: 0 }, z)).toBe(5)
  })

  it('fades a rising bubble out as it nears a fade zone and ignores the tray', () => {
    const z: Zone[] = [{ left: 0, top: 0, right: 500, bottom: 100, fade: true }, { left: 0, top: 600, right: 500, bottom: 800, fade: false }]
    expect(zoneFade({ x: 250, y: 400, r: 40 }, z)).toBe(1)
    expect(zoneFade({ x: 250, y: 190, r: 40 }, z, 100)).toBeCloseTo(0.5)
    expect(zoneFade({ x: 250, y: 130, r: 40 }, z)).toBe(0)
    expect(zoneFade({ x: 250, y: 700, r: 40 }, z)).toBe(1)
  })
})

describe('placeBubble on a landscape phone', () => {
  it('almost never falls back to a below-screen spot, even with the full fade clearance', () => {
    const width = 844
    const height = 390
    const insets = { top: 0, right: 0, bottom: 0, left: 0 }
    const sw = computeSwitcherLayout(width, 5, insets, height)
    const zones = reservedZones({ width, height, insets, switcherLeft: sw.centers[0] - sw.radius, switcherBottom: sw.y + sw.radius })
    const range = radiusRange(width, height)
    let state = 12345
    const rng = () => ((state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296)
    let offscreen = 0
    const trials = 2000
    for (const mode of ['scatter', 'lower'] as const) {
      for (let i = 0; i < trials; i++) {
        const p = placeBubble(rng, width, height, pickRadius(range, rng), zones, [], mode)
        if (p.y > height) offscreen++
      }
    }
    expect(offscreen / (trials * 2)).toBeLessThan(0.02)
  })
})

describe('isOnScreen', () => {
  it('is false while a re-entering bubble is still centred below the bottom edge', () => {
    expect(isOnScreen({ x: 400, y: 800 + 60 + 8 }, 1280, 800)).toBe(false)
    expect(isOnScreen({ x: 400, y: 800 }, 1280, 800)).toBe(true)
    expect(isOnScreen({ x: 400, y: 300 }, 1280, 800)).toBe(true)
    expect(isOnScreen({ x: -5, y: 300 }, 1280, 800)).toBe(false)
    expect(isOnScreen({ x: 1300, y: 300 }, 1280, 800)).toBe(false)
  })
})

describe('placeBubble lower refill', () => {
  it('lands in the lower screen, on screen, and out of every keep-clear zone', () => {
    const zones = reservedZones({ width: 1280, height: 800, insets: { top: 0, right: 0, bottom: 0, left: 0 }, switcherLeft: 924, switcherBottom: 116 })
    let n = 0
    const rng = () => ((n = (n * 7919 + 13) % 997) + 1) / 998
    for (let i = 0; i < 40; i++) {
      const p = placeBubble(rng, 1280, 800, 60, zones, [], 'lower')
      expect(p.y).toBeGreaterThanOrEqual(800 * 0.3)
      expect(p.y).toBeLessThanOrEqual(800)
      expect(inAnyZone({ x: p.x, y: p.y, r: 60 }, zones)).toBe(false)
    }
  })
})

describe('companion keep-clear zone', () => {
  it('follows the companion position formula, including the Bedtime moon nudge', () => {
    for (const [width, height, night] of [[1280, 800, false], [390, 844, false], [1280, 800, true], [390, 844, true]] as const) {
      const insets = { top: 20, right: 0, bottom: 0, left: 10 }
      const c = companionPosition(width, height, insets, night)
      const zone = reservedZones({ width, height, insets, switcherLeft: width, switcherBottom: 0, night })[1]
      expect(zone.right).toBe(c.x + 70)
      expect(zone.bottom).toBe(c.y + 64)
    }
  })
})

describe('placeBubble', () => {
  const zones = reservedZones({ width: 390, height: 844, insets: { top: 0, right: 0, bottom: 0, left: 0 }, switcherLeft: 40, switcherBottom: 110 })

  it('scatters inside the screen and never inside a keep-clear zone', () => {
    let s = 12345
    const rng = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296)
    const placed: { x: number; y: number; r: number }[] = []
    for (let i = 0; i < 6; i++) {
      const r = 46
      const p = placeBubble(rng, 390, 844, r, zones, placed, 'scatter')
      expect(p.x).toBeGreaterThanOrEqual(r)
      expect(p.x).toBeLessThanOrEqual(390 - r)
      expect(p.y).toBeGreaterThanOrEqual(r)
      expect(p.y).toBeLessThanOrEqual(844 - r)
      expect(inAnyZone({ ...p, r }, zones)).toBe(false)
      placed.push({ ...p, r })
    }
  })

  it('respawns just below the bottom edge', () => {
    const p = placeBubble(seq(0.3, 0.5), 1280, 800, 60, zones, [], 'bottom')
    expect(p.y).toBeGreaterThan(800 + 60)
  })

  it('takes the least-overlapping spot when nothing is free, and has a fallback when zones block everything', () => {
    const crowd = Array.from({ length: 40 }, (_, i) => ({ x: 30 + (i % 8) * 45, y: 100 + Math.floor(i / 8) * 150, r: 60 }))
    const crowded = placeBubble(seq(0.5, 0.5, 0.9, 0.1), 390, 844, 46, [], crowd, 'scatter')
    expect(Number.isFinite(crowded.x) && Number.isFinite(crowded.y)).toBe(true)
    const everything: Zone[] = [{ left: -10, top: -10, right: 1000, bottom: 2000, fade: false }]
    const stuck = placeBubble(seq(0.5), 390, 844, 46, everything, [], 'scatter')
    expect(stuck).toEqual({ x: 195, y: 844 + 46 + 8 })
  })

  it('centres a bubble that is wider than the screen', () => {
    const p = placeBubble(seq(0.5), 100, 400, 80, [], [], 'bottom')
    expect(p.x).toBe(50)
  })
})

describe('motion maths', () => {
  it('sways within its amplitude', () => {
    for (let t = 0; t < 20; t += 0.7) expect(Math.abs(swayOffset(20, 0.8, t, 1.3))).toBeLessThanOrEqual(20)
    expect(swayOffset(20, 1, 0, 0)).toBe(0)
  })

  it('rises more slowly in Bedtime', () => {
    const { daytime, bedtime } = CONFIG.moods
    const day = riseDistance(40, 1000, daytime.motion.speedScale, daytime.timeScale)
    const night = riseDistance(40, 1000, bedtime.motion.speedScale, bedtime.timeScale)
    expect(night).toBeLessThan(day / 2)
    expect(riseDistance(40, 0, 1, 1)).toBe(0)
  })
})
