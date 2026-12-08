/**
 * Where the thought-bubble companion sits. Pure and Phaser-free so the companion
 * and any mode that keeps clear of it (Bubbles) read one formula.
 */
export interface CompanionInsets {
  top: number
  left: number
}

export function companionPosition(
  width: number,
  height: number,
  insets: CompanionInsets,
  night: boolean,
): { x: number; y: number } {
  const x = insets.left + 54
  let y = insets.top + 88

  // On narrow screens (e.g. mobile phones < 600px wide), the switcher buttons
  // sit across the top row. Drop the companion below them.
  if (width < 600) y = insets.top + 178

  if (night) {
    const mx = width * 0.1 + insets.left
    const my = height * 0.15
    const r = Math.min(width, height) * 0.06
    if (Math.hypot(x - mx, y - my) < r + 56) y = my + r + 44
  }
  return { x, y }
}
