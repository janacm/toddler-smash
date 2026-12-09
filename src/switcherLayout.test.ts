import { describe, expect, it } from 'vitest'
import { challengeLayout } from './challenges/layout'
import { cornerSize, isDiagonalCornerHold } from './gestures'
import {
  computeSwitcherLayout,
  hitParentButton,
  parentButtonLayout,
  switcherLeftEdge,
  unselectedScale,
} from './switcherLayout'

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800, inset: { top: 0, right: 0 } },
  { name: 'tablet', width: 768, height: 1024, inset: { top: 0, right: 0 } },
  { name: 'iphone', width: 390, height: 844, inset: { top: 0, right: 0 } },
  { name: 'iphone-notch', width: 390, height: 844, inset: { top: 47, right: 0 } },
  { name: 'small-phone', width: 320, height: 568, inset: { top: 0, right: 0 } },
  { name: 'landscape-phone', width: 844, height: 390, inset: { top: 0, right: 0 } },
  { name: 'landscape-phone-safe-area', width: 844, height: 390, inset: { top: 20, right: 0 } },
  { name: 'compact-landscape', width: 568, height: 320, inset: { top: 0, right: 0 } },
] as const

describe('computeSwitcherLayout', () => {
  it('uses full-size spacing on desktop viewports below the Parents button', () => {
    const layout = computeSwitcherLayout(1280, 4)
    expect(layout.radius).toBe(36)
    expect(layout.spacing).toBe(88)
    expect(layout.y).toBe(80)
    expect(layout.centers).toEqual([960, 1048, 1136, 1224])
    expect(switcherLeftEdge(1280, 4)).toBe(924)
  })

  it('uses compact phone spacing on 390px viewports', () => {
    const layout = computeSwitcherLayout(390, 4)
    expect(layout.radius).toBe(32)
    expect(layout.spacing).toBe(82)
    expect(layout.y).toBe(76)
    expect(layout.centers).toEqual([94, 176, 258, 340])
  })

  it('fits all four buttons inside a 320px viewport with and without safe-area insets', () => {
    for (const inset of [
      { top: 0, right: 0, left: 0 },
      { top: 44, right: 16, left: 16 },
    ]) {
      const layout = computeSwitcherLayout(320, 4, inset)
      expect(layout.centers[0] - layout.radius).toBeGreaterThanOrEqual(inset.left)
      expect(layout.centers[3] + layout.radius).toBeLessThanOrEqual(320 - inset.right)
      expect(layout.spacing).toBeGreaterThanOrEqual(layout.radius * 2)
    }
  })

  it('shrinks radius cleanly on extremely tight widths and handles 0 or 1 buttons', () => {
    const tight = computeSwitcherLayout(180, 4)
    expect(tight.centers[0] - tight.radius).toBeGreaterThanOrEqual(0)
    expect(tight.centers[3] + tight.radius).toBeLessThanOrEqual(180)

    const single = computeSwitcherLayout(40, 1)
    expect(single.centers).toHaveLength(1)
    expect(single.spacing).toBe(0)

    const empty = computeSwitcherLayout(390, 0, { top: 0, right: 12 })
    expect(empty.centers).toEqual([])
    expect(switcherLeftEdge(390, 0, { top: 0, right: 12 })).toBe(378)
  })
})

/** The game buttons: smash, piano, drawing, dance, bubbles. */
const COUNT = 5

describe('five buttons', () => {
  it.each([
    { width: 320, height: 568 },
    { width: 360, height: 740 },
    { width: 390, height: 844 },
  ])('fit one row at $width px with 48 px buttons that never touch', ({ width, height }) => {
    for (const inset of [{ top: 0, right: 0, left: 0 }, { top: 47, right: 0, left: 0 }]) {
      const layout = computeSwitcherLayout(width, COUNT, inset, height)
      expect(layout.centers).toHaveLength(COUNT)
      expect(layout.radius * 2).toBeGreaterThanOrEqual(48)
      // Hit areas (1.15x) are at least 48 px across too, and neighbours do not overlap.
      expect(layout.radius * 2 * 1.15).toBeGreaterThanOrEqual(48)
      for (let i = 1; i < COUNT; i++) {
        expect(layout.centers[i] - layout.centers[i - 1]).toBeGreaterThanOrEqual(layout.radius * 2)
      }
      expect(layout.centers[0] - layout.radius).toBeGreaterThanOrEqual(0)
      expect(layout.centers[COUNT - 1] + layout.radius).toBeLessThanOrEqual(width)
      expect(switcherLeftEdge(width, COUNT, inset, height)).toBe(layout.centers[0] - layout.radius)
    }
  })

  it('keep 48 px buttons at 320 px even with side safe-area insets', () => {
    const inset = { top: 44, right: 16, left: 16 }
    const layout = computeSwitcherLayout(320, COUNT, inset, 568)
    expect(layout.radius * 2).toBeGreaterThanOrEqual(48)
    expect(layout.centers[0] - layout.radius).toBeGreaterThanOrEqual(inset.left)
    expect(layout.centers[COUNT - 1] + layout.radius).toBeLessThanOrEqual(320 - inset.right)
  })

  it('stay below the Parents button and above the phone companion (y = inset + 178, about 60 px tall)', () => {
    for (const width of [320, 360, 390]) {
      for (const top of [0, 47]) {
        const inset = { top, right: 0, left: 0 }
        const parent = parentButtonLayout(width, 800, inset)
        const layout = computeSwitcherLayout(width, COUNT, inset, 800)
        expect(layout.y - layout.radius * 1.15).toBeGreaterThan(parent.hitBottom)
        expect(layout.y + layout.radius * 1.15).toBeLessThan(top + 178 - 60)
        // The centred edge logo band (top 34 px) is above the buttons.
        expect(layout.y - layout.radius).toBeGreaterThan(top + 34)
      }
    }
  })

  it('keep the explainer banner corridor to the left of the row non-negative on desktop', () => {
    expect(switcherLeftEdge(1280, COUNT)).toBe(1280 - 20 - 72 - 4 * 88)
  })

  it('are all on screen at every tested viewport', () => {
    for (const { width, height, inset } of VIEWPORTS) {
      const layout = computeSwitcherLayout(width, COUNT, inset, height)
      expect(layout.centers[0] - layout.radius, `${width}x${height}`).toBeGreaterThanOrEqual(0)
      expect(layout.centers[COUNT - 1] + layout.radius, `${width}x${height}`).toBeLessThanOrEqual(width)
    }
  })
})

describe('top-right Parents button & non-overlap layout', () => {
  it.each(VIEWPORTS)(
    'keeps Parents button, mode switcher, edge logo, corner holds, and puzzle replay clear on $name',
    ({ width, height, inset }) => {
      const parent = parentButtonLayout(width, height, inset)
      const switcher = computeSwitcherLayout(width, COUNT, inset, height)

      expect(switcher.centers).toHaveLength(COUNT)

      for (const centerX of switcher.centers) {
        // Strict disjoint hit regions & clear visual gap
        expect(parent.hitBottom).toBeLessThan(switcher.y - switcher.radius * 1.15)
        expect(parent.y + parent.height).toBeLessThan(switcher.y - switcher.radius)

        // Switcher buttons stay fully on screen
        expect(centerX - switcher.radius).toBeGreaterThanOrEqual(0)
        expect(centerX + switcher.radius).toBeLessThanOrEqual(width)
      }

      // Clear of puzzle replay button
      const board = challengeLayout(width, height, 'smash', {
        top: inset.top,
        right: inset.right,
        bottom: 0,
        left: 0,
      })
      expect(Math.hypot(switcher.centers[COUNT - 1] - board.replay.x, switcher.y - board.replay.y)).toBeGreaterThan(
        switcher.radius * 1.15 + 32,
      )

      // Clear of centered #edge-logo band
      expect(parent.x).toBeGreaterThan(width / 2 + 54)

      // Disjoint from diagonal corner hold zones (top-left and bottom-right)
      const cSize = cornerSize(width, height)
      expect(parent.hitLeft).toBeGreaterThan(cSize)
      expect(parent.hitBottom).toBeLessThan(height - cSize)
      expect(isDiagonalCornerHold([{ x: parent.cx, y: parent.cy }], width, height)).toBe(false)
    },
  )

  it('hit-tests inside, on edges, in corner padding, and outside the Parents button', () => {
    const rect = parentButtonLayout(1280, 800)

    expect(hitParentButton({ x: rect.cx, y: rect.cy }, rect)).toBe(true)
    expect(hitParentButton({ x: rect.hitLeft, y: rect.hitTop }, rect)).toBe(true)
    expect(hitParentButton({ x: rect.hitRight, y: rect.hitBottom }, rect)).toBe(true)
    expect(hitParentButton({ x: 1279, y: 2 }, rect)).toBe(true)

    expect(hitParentButton({ x: rect.hitLeft - 1, y: rect.cy }, rect)).toBe(false)
    expect(hitParentButton({ x: rect.cx, y: rect.hitBottom + 1 }, rect)).toBe(false)
    expect(hitParentButton({ x: 1281, y: rect.cy }, rect)).toBe(false)

    const insetRect = parentButtonLayout(390, 844, { top: 47, right: 0 })
    expect(hitParentButton({ x: insetRect.cx, y: insetRect.hitTop - 1 }, insetRect)).toBe(false)
  })
})

describe('unselectedScale', () => {
  it('shrinks to 0.8 on big buttons but keeps every drawn circle at least 48 px', () => {
    expect(unselectedScale(36)).toBe(0.8)
    expect(unselectedScale(24)).toBe(1)
    for (const radius of [24, 26, 28, 30, 32, 36]) {
      expect(radius * 2 * unselectedScale(radius)).toBeGreaterThanOrEqual(48)
      expect(unselectedScale(radius)).toBeLessThanOrEqual(1)
    }
  })

  it('is real on the five-button phone layouts', () => {
    for (const width of [320, 360, 390]) {
      const { radius } = computeSwitcherLayout(width, 5, { top: 0, right: 0, left: 0 }, 844)
      expect(radius * 2 * unselectedScale(radius)).toBeGreaterThanOrEqual(48)
    }
  })
})
