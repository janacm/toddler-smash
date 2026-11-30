import { describe, expect, it } from 'vitest'
import { challengeLayout } from './challenges/layout'
import { cornerSize, isDiagonalCornerHold } from './gestures'
import {
  computeSwitcherLayout,
  hitParentButton,
  parentButtonLayout,
  switcherLeftEdge,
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

describe('top-right Parents button & non-overlap layout', () => {
  it.each(VIEWPORTS)(
    'keeps Parents button, mode switcher, edge logo, corner holds, and puzzle replay clear on $name',
    ({ width, height, inset }) => {
      const parent = parentButtonLayout(width, height, inset)
      const switcher = computeSwitcherLayout(width, 4, inset, height)

      expect(switcher.centers).toHaveLength(4)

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
      expect(Math.hypot(switcher.centers[3] - board.replay.x, switcher.y - board.replay.y)).toBeGreaterThan(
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
