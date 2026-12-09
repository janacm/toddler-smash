export interface SwitcherInsets {
  top: number
  right: number
  left?: number
}

export interface ParentButtonRect {
  x: number
  y: number
  width: number
  height: number
  cx: number
  cy: number
  hitLeft: number
  hitTop: number
  hitRight: number
  hitBottom: number
}

export interface SwitcherLayout {
  radius: number
  spacing: number
  marginRight: number
  y: number
  centers: number[]
}

const DEFAULT_RADIUS = 36
const DEFAULT_SPACING = 88
const DEFAULT_MARGIN = 20
const TOP_MARGIN = 44
const COMPACT_HEIGHT = 500
const COMPACT_RADIUS = 28
const COMPACT_SPACING = 68
const COMPACT_MARGIN = 18
const COMPACT_TOP_MARGIN = 38
const NARROW_WIDTH = 520
const NARROW_RADIUS = 32
const NARROW_SPACING = 82
const NARROW_MARGIN = 18
/** No button is ever drawn smaller than 48 px across (selected size) while the row can fit that. */
const MIN_TAP_RADIUS = 24
const MIN_GAP = 2

/**
 * Compute layout and padded hit rectangle for the top-right Parents hold button.
 * Pure and Phaser-free so Vitest and Playwright scripts share identical geometry.
 */
export function parentButtonLayout(
  width: number,
  height: number,
  inset: SwitcherInsets = { top: 0, right: 0 },
): ParentButtonRect {
  const compact = height < COMPACT_HEIGHT
  const narrow = width < 360
  const btnW = narrow ? 84 : 92
  const btnH = compact ? 26 : 28
  const marginRight = narrow ? 8 : 12
  const marginTop = compact ? 4 : 6
  const x = width - inset.right - marginRight - btnW
  const y = inset.top + marginTop
  const cx = x + btnW / 2
  const cy = y + btnH / 2
  return {
    x,
    y,
    width: btnW,
    height: btnH,
    cx,
    cy,
    hitLeft: x - 6,
    hitTop: Math.max(0, y - 6),
    hitRight: width,
    hitBottom: y + btnH + (compact ? 3 : 4),
  }
}

/** Return true when a pointer point sits inside the padded Parents button hit region. */
export function hitParentButton(point: { x: number; y: number }, rect: ParentButtonRect): boolean {
  return (
    point.x >= rect.hitLeft &&
    point.x <= rect.hitRight &&
    point.y >= rect.hitTop &&
    point.y <= rect.hitBottom
  )
}

/**
 * Compute responsive top-right mode-switcher button coordinates that always fit
 * inside the available viewport width including safe-area insets and sit cleanly
 * below the top-right Parents hold button.
 */
/**
 * Drawn size of an unselected button as a share of the selected one. It shrinks
 * to 0.8 but never below a 48 px circle, so every button stays finger-sized.
 */
export function unselectedScale(radius: number): number {
  return Math.min(1, Math.max(0.8, MIN_TAP_RADIUS / Math.max(1, radius)))
}

export function computeSwitcherLayout(
  width: number,
  count: number,
  inset: SwitcherInsets = { top: 0, right: 0, left: 0 },
  height = 800,
): SwitcherLayout {
  const safeLeft = inset.left ?? 0
  const safeRight = inset.right
  const available = Math.max(0, width - safeLeft - safeRight)
  const compact = height < COMPACT_HEIGHT
  const narrow = width < NARROW_WIDTH

  let radius = compact ? COMPACT_RADIUS : narrow ? NARROW_RADIUS : DEFAULT_RADIUS
  let spacing = compact ? COMPACT_SPACING : narrow ? NARROW_SPACING : DEFAULT_SPACING
  let marginRight = compact ? COMPACT_MARGIN : narrow ? NARROW_MARGIN : DEFAULT_MARGIN
  const topMargin = compact ? COMPACT_TOP_MARGIN : TOP_MARGIN
  const minLeftPad = narrow ? 12 : 20

  const needed = count > 0 ? minLeftPad + marginRight + radius * 2 + (count - 1) * spacing : 0
  if (count > 0 && needed > available) {
    const fit = available / needed
    marginRight = Math.max(8, Math.floor(marginRight * fit))
    const marginLeft = Math.max(8, Math.floor(minLeftPad * fit))
    // Keep 48 px buttons whenever one row can hold them, shrinking the gaps instead.
    const tapFits = count * MIN_TAP_RADIUS * 2 + (count - 1) * MIN_GAP + marginLeft + marginRight <= available
    radius = Math.max(tapFits ? MIN_TAP_RADIUS : 18, Math.floor(radius * fit))
    const innerSpan = Math.max(0, available - marginLeft - marginRight)
    if (count > 1) {
      spacing = Math.floor(Math.max(0, innerSpan - radius * 2) / (count - 1))
      if (spacing < radius * 2) {
        radius = Math.max(tapFits ? MIN_TAP_RADIUS : 14, Math.floor(innerSpan / (count * 2 + (count - 1) * 0.12)))
        spacing = Math.floor(Math.max(0, innerSpan - radius * 2) / (count - 1))
      }
    } else {
      spacing = 0
    }
  }

  const y = inset.top + topMargin + radius
  const centers = Array.from(
    { length: count },
    (_, i) => width - safeRight - marginRight - radius - (count - 1 - i) * spacing,
  )
  return { radius, spacing, marginRight, y, centers }
}

/** Leftmost horizontal edge occupied by the switcher buttons. */
export function switcherLeftEdge(
  width: number,
  count: number,
  inset: SwitcherInsets = { top: 0, right: 0, left: 0 },
  height = 800,
): number {
  const layout = computeSwitcherLayout(width, count, inset, height)
  if (layout.centers.length === 0) return width - inset.right
  return layout.centers[0] - layout.radius
}
