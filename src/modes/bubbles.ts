import Phaser from 'phaser'
import { GAME_IDS } from '../challenges/model'
import { CONFIG } from '../config'
import { safeAreaInsets } from '../safeArea'
import { computeSwitcherLayout } from '../switcherLayout'
import { SHAPE_KEYS, type ShapeKey } from '../textures'
import type { SmashEvent, StrokeEvent, Toy, ToyContext } from '../toys/types'
import {
  bubbleCount,
  hitIndex,
  isOnScreen,
  nearestIndex,
  pickRadius,
  pitchIndexForRadius,
  placeBubble,
  radiusRange,
  reservedZones,
  riseDistance,
  shouldBeGolden,
  swayOffset,
  sweptIndices,
  zoneFade,
  type HitBubble,
  type Point,
  type RadiusRange,
  type Zone,
} from './bubblesLogic'
import type { Mode } from './types'

/**
 * Bubbles: big soft bubbles with a little picture inside rise slowly and sway.
 * A tap pops the one under the finger, any key pops the one nearest to where
 * that key sits on the keyboard, and dragging pops everything the stroke sweeps
 * through. A popped bubble returns from the bottom. The bubbles are scenery
 * (built in `enter`); every pop effect goes through the pools.
 *
 * Bubbles never need aiming: a missed tap still ripples and sings, and a key
 * with every bubble mid-respawn blows a puff at its own position.
 */

const B = CONFIG.bubbles
const GOLD_DAY = 0xffc933
const GOLD_NIGHT = 0xf3d98b
/** Palette slot used when the golden bubble reports a colour to the companion. */
const GOLD_COLOR_INDEX = 2
const BODY_DEPTH = -60
const DIM_ALPHA = 0.22

interface Bubble {
  x: number
  y: number
  r: number
  baseX: number
  age: number
  phase: number
  swayAmp: number
  swaySpeed: number
  rise: number
  colorIndex: number
  shape: ShapeKey
  golden: boolean
  /** Poppable: on screen, not respawning. */
  alive: boolean
  /** The last departure was a pop (it grows back in the lower screen), not a drift off the top. */
  popped: boolean
  respawnAt: number
  fade: number
  wobble: number
  container: Phaser.GameObjects.Container
  body: Phaser.GameObjects.Image
  icon: Phaser.GameObjects.Image
  shine: Phaser.GameObjects.Image
}

interface Field {
  bubbles: Bubble[]
  range: RadiusRange
  zones: Zone[]
  night: boolean
  width: number
  height: number
}

let field: Field | undefined
/** The context `enter` was given, for hooks (puzzle refill) that arrive without one. */
let fieldCtx: ToyContext | undefined
let playground = false
let puzzleActive = false
/** Last point of each finger's stroke, so a drag can test the whole segment. */
const lastPoint = new Map<number, Point>()

const goldTint = (night: boolean) => (night ? GOLD_NIGHT : GOLD_DAY)

function hitView(f: Field): HitBubble[] {
  return f.bubbles.map((b) => ({
    x: b.x,
    y: b.y,
    r: b.r,
    alive: b.alive && !puzzleActive && b.fade >= B.minHitAlpha && isOnScreen(b, f.width, f.height),
  }))
}

function setLook(b: Bubble, ctx: ToyContext): void {
  const tint = b.golden ? goldTint(ctx.mood.night) : ctx.color(b.colorIndex)
  const iconTint = b.golden ? 0xffffff : ctx.color(b.colorIndex + 3)
  b.body.setTint(tint).setDisplaySize(b.r * 2, b.r * 2)
  b.shine.setDisplaySize(b.r * 2, b.r * 2)
  b.icon
    .setTexture(b.golden ? 'star' : b.shape)
    .setTint(iconTint)
    .setDisplaySize(b.r * (b.golden ? 1.15 : 0.95), b.r * (b.golden ? 1.15 : 0.95))
}

function placeAt(b: Bubble): void {
  b.container.setPosition(b.x + b.wobble, b.y)
  const dim = puzzleActive ? DIM_ALPHA : 1
  b.container.setAlpha(b.fade * dim)
}

/** (Re)start a bubble with a grow-in: from the bottom, anywhere, or in the lower screen. */
function spawn(f: Field, b: Bubble, ctx: ToyContext, mode: 'scatter' | 'bottom' | 'lower'): void {
  const rng = () => ctx.rng.frac()
  const others = f.bubbles.filter((o) => o !== b && o.alive)
  b.r = pickRadius(f.range, rng)
  b.golden = shouldBeGolden(rng, f.bubbles.some((o) => o !== b && o.alive && o.golden))
  b.colorIndex = ctx.rng.between(0, ctx.mood.palette.length - 1)
  b.shape = SHAPE_KEYS[ctx.rng.between(0, SHAPE_KEYS.length - 1)]
  const p = placeBubble(rng, ctx.width, ctx.height, b.r, f.zones, others, mode)
  b.baseX = p.x
  b.x = p.x
  b.y = p.y
  b.age = 0
  b.phase = rng() * Math.PI * 2
  b.swayAmp = Math.min(B.swayMin + (B.swayMax - B.swayMin) * rng(), Math.max(0, Math.min(p.x, ctx.width - p.x) - b.r))
  b.swaySpeed = B.swaySpeedMin + (B.swaySpeedMax - B.swaySpeedMin) * rng()
  b.rise = B.riseMin + (B.riseMax - B.riseMin) * rng()
  b.wobble = 0
  b.fade = 1
  b.alive = true
  setLook(b, ctx)
  placeAt(b)
  b.container.setVisible(true)
  ctx.scene.tweens.killTweensOf(b.container)
  b.container.setScale(0.25)
  ctx.scene.tweens.add({
    targets: b.container,
    scale: 1,
    duration: B.growInMs,
    ease: 'Back.easeOut',
  })
}

/** Take a bubble off the screen; it returns from the bottom after `delayMs`. */
function park(b: Bubble, ctx: ToyContext, delayMs: number): void {
  b.alive = false
  b.container.setVisible(false)
  ctx.scene.tweens.killTweensOf(b.container)
  ctx.scene.tweens.killTweensOf(b)
  b.respawnAt = ctx.scene.time.now + delayMs / Math.max(0.2, ctx.scene.tweens.timeScale)
}

function hide(sprite: Phaser.GameObjects.Image): () => void {
  return () => {
    sprite.setVisible(false)
    sprite.setActive(false)
  }
}

function ring(ctx: ToyContext, x: number, y: number, tint: number, from: number, to: number, alpha = 0.9): void {
  const r = ctx.pool.spawn('ring', x, y).setTint(tint).setScale(from).setAlpha(alpha)
  ctx.scene.tweens.add({
    targets: r,
    scale: to,
    alpha: 0,
    duration: ctx.mood.decay.rippleMs * 0.6,
    ease: 'Cubic.easeOut',
    onComplete: hide(r),
  })
}

function droplets(ctx: ToyContext, x: number, y: number, r: number, tint: number, count: number): void {
  const { speedScale } = ctx.mood.motion
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + ctx.rng.realInRange(-0.3, 0.3)
    const d = ctx.rng.between(r * 0.8, r * 1.3) * speedScale
    const dot = ctx.pool.spawn('dot', x + Math.cos(angle) * r * 0.7, y + Math.sin(angle) * r * 0.7)
    dot.setTint(tint).setScale(ctx.rng.realInRange(0.6, 1.1)).setAlpha(0.9)
    ctx.scene.tweens.add({
      targets: dot,
      x: x + Math.cos(angle) * (r * 0.7 + d),
      y: y + Math.sin(angle) * (r * 0.7 + d) + 24,
      duration: 650,
      ease: 'Quad.easeOut',
    })
    ctx.pool.retire(dot, 250, 400)
  }
}

/** The picture inside hops out and drifts away. */
function hopPicture(ctx: ToyContext, b: Bubble): void {
  const { speedScale } = ctx.mood.motion
  const pic = ctx.pool.spawn(b.golden ? 'star' : b.shape, b.x, b.y)
  const size = b.r * (b.golden ? 1.15 : 0.95)
  pic.setDisplaySize(size, size).setTint(b.golden ? 0xffffff : ctx.color(b.colorIndex + 3))
  const base = pic.scale
  ctx.scene.tweens.add({
    targets: pic,
    x: b.x + ctx.rng.between(-50, 50) * speedScale,
    y: b.y - 120 * Math.max(0.4, speedScale),
    scale: base * 1.3,
    angle: ctx.rng.between(-25, 25),
    duration: 1000,
    ease: 'Sine.easeOut',
  })
  ctx.pool.retire(pic, 550, 450)
}

/** Playground reward: small pooled baby bubbles float up and fade. */
function babyBubbles(ctx: ToyContext, x: number, y: number, tint: number): void {
  const { speedScale } = ctx.mood.motion
  for (let i = 0; i < B.babyBubbles; i++) {
    const baby = ctx.pool.spawn('bubbleBody', x + ctx.rng.between(-20, 20), y + ctx.rng.between(-10, 10))
    const size = ctx.rng.between(26, 42)
    baby.setTint(tint).setDisplaySize(size, size).setAlpha(0.9)
    ctx.scene.tweens.add({
      targets: baby,
      x: baby.x + ctx.rng.between(-60, 60),
      y: baby.y - ctx.rng.between(150, 260) * Math.max(0.4, speedScale),
      duration: 1500,
      ease: 'Sine.easeOut',
    })
    ctx.pool.retire(baby, 900, 700)
  }
}

function goldenShower(ctx: ToyContext, x: number, y: number): void {
  const { speedScale } = ctx.mood.motion
  const tint = goldTint(ctx.mood.night)
  for (let i = 0; i < B.goldenStars; i++) {
    const angle = (i / B.goldenStars) * Math.PI * 2 + ctx.rng.realInRange(-0.2, 0.2)
    const d = ctx.rng.between(130, 280) * speedScale
    const star = ctx.pool.spawn(i % 3 === 0 ? 'dot' : 'star', x, y)
    star.setTint(i % 2 === 0 ? tint : ctx.color(i)).setScale(ctx.rng.realInRange(0.3, 0.6)).setAlpha(1)
    ctx.scene.tweens.add({
      targets: star,
      x: Phaser.Math.Clamp(x + Math.cos(angle) * d, 10, ctx.width - 10),
      y: y + Math.sin(angle) * d + 40,
      scale: star.scale * 1.5,
      angle: ctx.rng.between(-90, 90),
      duration: 900,
      ease: 'Cubic.easeOut',
    })
    ctx.pool.retire(star, 700, 450)
  }
}

/** Pop one bubble: droplets, a ring, a note, the picture hops out. */
function pop(f: Field, b: Bubble, ctx: ToyContext, sound = true): void {
  const tint = b.golden ? goldTint(ctx.mood.night) : ctx.color(b.colorIndex)
  const { x, y, r } = b
  const wasGolden = b.golden
  b.popped = true
  park(b, ctx, B.respawnMinMs + (B.respawnMaxMs - B.respawnMinMs) * ctx.rng.frac())

  ring(ctx, x, y, tint, (r * 2) / 128 * 0.9, (r * 2) / 128 * 1.7)
  droplets(ctx, x, y, r, tint, ctx.mood.night ? B.nightDroplets : B.droplets)
  hopPicture(ctx, b)
  if (playground) babyBubbles(ctx, x, y, tint)
  if (wasGolden) {
    ring(ctx, x, y, 0xffffff, (r * 2) / 128 * 0.6, (r * 2) / 128 * 2.4, 0.8)
    goldenShower(ctx, x, y)
    if (sound) ctx.synth.playWarmChord(2)
  } else if (sound) {
    ctx.synth.play(pitchIndexForRadius(r, f.range), 'bubble', 0.9)
  }
  ctx.checkMatch?.(
    wasGolden
      ? { colorIndex: GOLD_COLOR_INDEX, shape: 'star' }
      : { colorIndex: b.colorIndex % ctx.mood.palette.length, shape: b.shape },
  )
}

/** A short sideways shake of one bubble. */
function wobble(b: Bubble, ctx: ToyContext): void {
  if (!b.alive) return
  ctx.scene.tweens.killTweensOf(b)
  b.wobble = 0
  ctx.scene.tweens.add({ targets: b, wobble: 14, duration: 70, yoyo: true, repeat: 3, ease: 'Sine.easeInOut', onComplete: () => { b.wobble = 0 } })
}

/** A tap or key that has no bubble to pop still ripples, sings softly and nudges the nearest bubble. */
function whisper(f: Field, e: SmashEvent, ctx: ToyContext): void {
  const tint = ctx.color(e.index)
  ring(ctx, e.x, e.y, tint, 0.25, 1.1, 0.8)
  ctx.synth.play(e.index, 'bubble', 0.5)
  const i = nearestIndex(f.bubbles.map((b) => ({ x: b.x, y: b.y, r: b.r, alive: b.alive && isOnScreen(b, f.width, f.height) })), e.x, e.y)
  if (i >= 0) wobble(f.bubbles[i], ctx)
}

/** Every bubble was mid-respawn: a pooled puff at the key's own position. */
function puff(e: SmashEvent, ctx: ToyContext): void {
  const tint = ctx.color(e.index)
  ring(ctx, e.x, e.y, tint, 0.3, 1.5)
  for (let i = 0; i < 5; i++) {
    const dot = ctx.pool.spawn('dot', e.x + ctx.rng.between(-14, 14), e.y + ctx.rng.between(-8, 8))
    dot.setTint(ctx.color(e.index + i)).setScale(ctx.rng.realInRange(1, 1.8)).setAlpha(0.7)
    ctx.scene.tweens.add({
      targets: dot,
      x: dot.x + ctx.rng.between(-50, 50),
      y: dot.y - ctx.rng.between(60, 140) * Math.max(0.4, ctx.mood.motion.speedScale),
      duration: 900,
      ease: 'Sine.easeOut',
    })
    ctx.pool.retire(dot, 400, 450)
  }
  ctx.synth.play(e.index, 'bubble', 0.7)
}

function tapAt(f: Field, e: SmashEvent, ctx: ToyContext): void {
  const i = hitIndex(hitView(f), e.x, e.y)
  if (i >= 0) pop(f, f.bubbles[i], ctx)
  else whisper(f, e, ctx)
}

function keyAt(f: Field, e: SmashEvent, ctx: ToyContext): void {
  const i = nearestIndex(hitView(f), e.x, e.y)
  if (i >= 0) pop(f, f.bubbles[i], ctx)
  else puff(e, ctx)
}

const bubblesToy: Toy = {
  name: 'bubbles',
  match: () => true,
  play(e, ctx) {
    const f = field
    // During a puzzle the picture controls own every tap; the bubbles stay out of the way.
    if (!f || puzzleActive) return
    if (e.source === 'pointer') {
      if (e.pointerId !== undefined) lastPoint.set(e.pointerId, { x: e.x, y: e.y })
      tapAt(f, e, ctx)
    } else {
      keyAt(f, e, ctx)
    }
  },
}

function stroke(e: StrokeEvent, ctx: ToyContext): void {
  if (e.phase === 'end') {
    lastPoint.delete(e.pointerId)
    return
  }
  const f = field
  if (!f || puzzleActive) {
    lastPoint.set(e.pointerId, { x: e.x, y: e.y })
    return
  }
  // A move from an unknown finger (its press was rate-limited) starts a stroke here.
  const from = lastPoint.get(e.pointerId) ?? { x: e.x, y: e.y }
  const to = { x: e.x, y: e.y }
  for (const i of sweptIndices(hitView(f), from, to)) pop(f, f.bubbles[i], ctx)
  lastPoint.set(e.pointerId, to)
}

function applyDim(): void {
  field?.bubbles.forEach((b) => b.alive && placeAt(b))
}

function setPuzzleActive(active: boolean): void {
  puzzleActive = active
  // Entering a puzzle right after a barrage: refill the field so the dimmed backdrop is never empty.
  if (active && field && fieldCtx) {
    const f = field
    for (const b of f.bubbles) if (!b.alive) spawn(f, b, fieldCtx, 'scatter')
  }
  applyDim()
}

function setPlayground(active: boolean): void {
  playground = active
}

function enter(ctx: ToyContext): () => void {
  const { width, height } = ctx
  const insets = safeAreaInsets()
  // GAME_IDS.length is the number of switcher buttons (MODES is one-to-one with it).
  const sw = computeSwitcherLayout(width, GAME_IDS.length, insets, height)
  const f: Field = {
    bubbles: [],
    range: radiusRange(width, height),
    zones: reservedZones({
      width,
      height,
      insets,
      switcherLeft: sw.centers.length ? sw.centers[0] - sw.radius : width,
      switcherBottom: sw.y + sw.radius,
      night: ctx.mood.night,
    }),
    night: ctx.mood.night,
    width,
    height,
  }

  const count = bubbleCount(width, height, ctx.mood.night)
  for (let i = 0; i < count; i++) {
    const body = ctx.scene.add.image(0, 0, 'bubbleBody')
    const icon = ctx.scene.add.image(0, 0, 'star')
    const shine = ctx.scene.add.image(0, 0, 'bubbleShine')
    const container = ctx.scene.add.container(0, 0, [body, icon, shine]).setDepth(BODY_DEPTH).setVisible(false)
    const b: Bubble = {
      x: 0, y: 0, r: f.range.min, baseX: 0, age: 0, phase: 0, swayAmp: 0, swaySpeed: 1, rise: 30,
      colorIndex: 0, shape: 'star', golden: false, alive: false, popped: false, respawnAt: 0, fade: 1, wobble: 0,
      container, body, icon, shine,
    }
    f.bubbles.push(b)
    spawn(f, b, ctx, 'scatter')
  }
  field = f
  fieldCtx = ctx
  lastPoint.clear()

  const onUpdate = (_time: number, delta: number) => {
    try {
      const dt = Math.min(delta, 100)
      const now = ctx.scene.time.now
      const { speedScale } = ctx.mood.motion
      const timeScale = ctx.scene.tweens.timeScale
      for (const b of f.bubbles) {
        if (!b.alive) {
          // A popped bubble grows back in the lower screen; if it just drifted away it re-enters from the bottom.
          if (!puzzleActive && now >= b.respawnAt) spawn(f, b, ctx, b.popped ? 'lower' : 'bottom')
          continue
        }
        // Bubbles hold still, dimmed, while a puzzle is on screen.
        if (puzzleActive) continue
        b.age += (dt / 1000) * speedScale * timeScale
        b.y -= riseDistance(b.rise, dt, speedScale, timeScale)
        b.x = Phaser.Math.Clamp(b.baseX + swayOffset(b.swayAmp, b.swaySpeed, b.age, b.phase), b.r, ctx.width - b.r)
        b.fade = zoneFade(b, f.zones)
        if (b.fade <= 0 || b.y < -b.r) {
          // Drifted into the top controls: slip away and return from the bottom.
          b.popped = false
          park(b, ctx, 300 + 600 * ctx.rng.frac())
          continue
        }
        placeAt(b)
      }
    } catch {
      /* Scenery must never stop play. */
    }
  }
  ctx.scene.events.on(Phaser.Scenes.Events.UPDATE, onUpdate)

  return () => {
    ctx.scene.events.off(Phaser.Scenes.Events.UPDATE, onUpdate)
    for (const b of f.bubbles) {
      ctx.scene.tweens.killTweensOf(b)
      ctx.scene.tweens.killTweensOf(b.container)
      b.container.destroy()
    }
    if (field === f) {
      field = undefined
      fieldCtx = undefined
    }
    lastPoint.clear()
    puzzleActive = false
    playground = false
  }
}

export const bubbles: Mode = {
  name: 'bubbles',
  label: 'Bubbles',
  icon: 'iconBubbles',
  toys: [bubblesToy],
  enter,
  stroke,
  setPlayground,
  setPuzzleActive,
}
