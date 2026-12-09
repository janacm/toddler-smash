import { describe, expect, it } from 'vitest'
import { CONFIG, type MoodName } from './config'

const moods = Object.keys(CONFIG.moods) as MoodName[]

/** Keys the grown-up panel already uses for controls other than a mood. */
const RESERVED_PANEL_KEYS = ['c', 'f', 'q', 'r', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0']

describe('CONFIG.moods', () => {
  it('every mood defines the same fields', () => {
    const shape = (name: MoodName) => ({
      top: Object.keys(CONFIG.moods[name]).sort(),
      audio: Object.keys(CONFIG.moods[name].audio).sort(),
      motion: Object.keys(CONFIG.moods[name].motion).sort(),
      decay: Object.keys(CONFIG.moods[name].decay).sort(),
    })
    for (const name of moods) expect(shape(name), name).toEqual(shape('daytime'))
  })

  it('panel keys are single letters, unique, and not used by other panel controls', () => {
    const keys = moods.map((m) => CONFIG.moods[m].panelKey.toLowerCase())
    for (const key of keys) {
      expect(key).toMatch(/^[a-z]$/)
      expect(RESERVED_PANEL_KEYS).not.toContain(key)
    }
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('keeps every mood well below clipping volume', () => {
    for (const name of moods) {
      expect(CONFIG.moods[name].audio.volume, name).toBeGreaterThan(0)
      expect(CONFIG.moods[name].audio.volume, name).toBeLessThanOrEqual(0.3)
    }
  })

  it('bedtime is calmer than daytime', () => {
    const { daytime, bedtime } = CONFIG.moods
    expect(bedtime.timeScale).toBeLessThan(daytime.timeScale)
    expect(bedtime.audio.volume).toBeLessThan(daytime.audio.volume)
    expect(bedtime.minSpawnIntervalMs).toBeGreaterThan(daytime.minSpawnIntervalMs)
    expect(bedtime.animalSpawnWeight).toBeLessThanOrEqual(daytime.animalSpawnWeight)
  })

  it('animal spawn weight is balanced and positive', () => {
    for (const name of moods) {
      expect(CONFIG.moods[name].animalSpawnWeight, name).toBeGreaterThan(0)
      expect(CONFIG.moods[name].animalSpawnWeight, name).toBeLessThanOrEqual(3)
    }
  })

  it('bedtime softens attack, overtones, motion and decay', () => {
    const { daytime, bedtime } = CONFIG.moods
    expect(bedtime.audio.attackMs).toBeGreaterThan(daytime.audio.attackMs)
    expect(bedtime.audio.harmonicGain).toBeLessThan(daytime.audio.harmonicGain)
    expect(bedtime.motion.speedScale).toBeLessThan(daytime.motion.speedScale)
    expect(bedtime.motion.spinScale).toBeLessThan(daytime.motion.spinScale)
    expect(bedtime.motion.bounceScale).toBeLessThan(daytime.motion.bounceScale)
    expect(bedtime.decay.glyphMs).toBeGreaterThan(daytime.decay.glyphMs)
    expect(bedtime.decay.shapeMs).toBeGreaterThan(daytime.decay.shapeMs)
    expect(bedtime.decay.rippleMs).toBeGreaterThan(daytime.decay.rippleMs)
  })

  it('every mood defines the same motion and decay fields', () => {
    for (const name of moods) {
      expect(Object.keys(CONFIG.moods[name].motion).sort(), name).toEqual(Object.keys(CONFIG.moods.daytime.motion).sort())
      expect(Object.keys(CONFIG.moods[name].decay).sort(), name).toEqual(Object.keys(CONFIG.moods.daytime.decay).sort())
    }
  })

  it('every mood has a palette to draw with', () => {
    for (const name of moods) expect(CONFIG.moods[name].palette.length, name).toBeGreaterThanOrEqual(4)
  })
})

describe('CONFIG.moods room', () => {
  it('keeps the feedback loop stable and the send modest in every mood', () => {
    for (const name of moods) {
      const { room } = CONFIG.moods[name].audio
      expect(room.feedback, name).toBeGreaterThanOrEqual(0)
      expect(room.feedback, name).toBeLessThan(0.6)
      expect(room.wet, name).toBeGreaterThan(0)
      expect(room.wet, name).toBeLessThanOrEqual(0.4)
      expect(room.delayMs, name).toBeGreaterThan(0)
      expect(room.delayMs * 1.37, name).toBeLessThan(1000)
    }
  })

  it('Daytime is subtle; Bedtime is darker, longer and wetter but not louder overall', () => {
    const { daytime, bedtime } = CONFIG.moods
    expect(daytime.audio.room.wet).toBeGreaterThanOrEqual(0.12)
    expect(daytime.audio.room.wet).toBeLessThanOrEqual(0.18)
    expect(bedtime.audio.room.toneHz).toBeLessThan(daytime.audio.room.toneHz)
    expect(bedtime.audio.room.feedback).toBeGreaterThan(daytime.audio.room.feedback)
    expect(bedtime.audio.room.delayMs).toBeGreaterThan(daytime.audio.room.delayMs)
    expect(bedtime.audio.room.wet).toBeGreaterThanOrEqual(daytime.audio.room.wet)
    // Worst-case loudness of dry plus tail, scaled by the master volume.
    const loud = (m: (typeof CONFIG.moods)[MoodName]) => m.audio.volume * (1 + m.audio.room.wet / (1 - m.audio.room.feedback))
    expect(loud(bedtime)).toBeLessThan(loud(daytime))
  })
})

describe('CONFIG.bubbles', () => {
  const b = CONFIG.bubbles

  it('keeps bubbles finger-sized and ordered', () => {
    expect(b.minRadiusFloor).toBeGreaterThanOrEqual(44)
    expect(b.minRadiusCeil).toBeGreaterThanOrEqual(b.minRadiusFloor)
    expect(b.maxRadiusFloor).toBeGreaterThan(b.minRadiusFloor)
    expect(b.maxRadiusCeil).toBeGreaterThanOrEqual(b.maxRadiusFloor)
    expect(b.riseMax).toBeGreaterThanOrEqual(b.riseMin)
    expect(b.respawnMaxMs).toBeGreaterThanOrEqual(b.respawnMinMs)
    expect(b.swayMax).toBeGreaterThanOrEqual(b.swayMin)
  })

  it('is generous with taps, rare with gold, and calmer in Bedtime', () => {
    expect(b.hitSlop).toBeGreaterThanOrEqual(1.2)
    expect(b.goldenChance).toBeGreaterThan(0)
    expect(b.goldenChance).toBeLessThanOrEqual(0.2)
    expect(b.phoneCount).toBeLessThan(b.desktopCount)
    expect(b.minCount).toBeLessThanOrEqual(b.phoneCount - b.nightFewer)
    expect(b.nightDroplets).toBeLessThanOrEqual(b.droplets)
  })

  it('keeps the pooled sprites per pop well inside the pool cap', () => {
    const perPop = b.droplets + b.babyBubbles + 3
    expect(perPop * 4).toBeLessThan(CONFIG.limits.maxSprites)
    expect(b.goldenStars + perPop).toBeLessThan(CONFIG.limits.maxSprites / 2)
  })
})

describe('CONFIG.audio', () => {
  // AGENTS.md: random mashing only sounds musical because every note is on
  // this scale. Changing it is a deliberate decision, not a tweak.
  it('stays on the major pentatonic scale', () => {
    expect(CONFIG.audio.scaleSemitones).toEqual([0, 2, 4, 7, 9])
  })
})

describe('CONFIG.combo', () => {
  it('climbs a whole arpeggio plus its chord within the note table and voice cap', () => {
    const notes = CONFIG.audio.scaleSemitones.length * CONFIG.audio.octaves
    const peakStep = CONFIG.combo.maxCombo - 1
    expect(peakStep).toBeLessThan(notes)
    expect(peakStep + 5).toBeLessThan(notes)
    expect(CONFIG.combo.maxCombo).toBeGreaterThan(1)
    expect(4).toBeLessThanOrEqual(CONFIG.limits.maxVoices)
  })

  it('keeps the jitter guard shorter than the streak window', () => {
    expect(CONFIG.combo.minIntervalMs).toBeLessThan(CONFIG.combo.windowMs)
  })
})
