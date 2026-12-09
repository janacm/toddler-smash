import { describe, expect, it } from 'vitest'
import { companionPosition } from './companionLayout'

const none = { top: 0, left: 0 }

describe('companionPosition', () => {
  it('sits top-left on wide screens and lower on phones', () => {
    expect(companionPosition(1280, 800, none, false)).toEqual({ x: 54, y: 88 })
    expect(companionPosition(390, 844, none, false)).toEqual({ x: 54, y: 178 })
  })

  it('honours safe-area insets', () => {
    expect(companionPosition(1280, 800, { top: 20, left: 10 }, false)).toEqual({ x: 64, y: 108 })
  })

  it('drops below the Bedtime moon only when it would overlap it', () => {
    const night = companionPosition(1280, 800, none, true)
    const moonY = 800 * 0.15
    const moonR = 800 * 0.06
    expect(night.y).toBe(moonY + moonR + 44)
    // On a phone it is already low, and the moon nudge never lifts it back up.
    expect(companionPosition(390, 844, none, true).y).toBeGreaterThanOrEqual(178)
  })
})
