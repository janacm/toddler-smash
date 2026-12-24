import { CONFIG } from './config'
import { isDesktop } from './desktop'
import { currentMood } from './settings'
import { isDiagonalCornerHold, type Point } from './gestures'
import type { SmashEvent, StrokeEvent } from './toys/types'

export interface PlayAction {
  event: SmashEvent
  /** Original key, including navigation keys; absent for pointer input. */
  key?: string
}

export type ParentHoldEvent = 'start' | 'cancel' | 'complete'

export interface InputHooks {
  /** Runs before cosmetic throttling. Return true when the action was handled. */
  onAction?(action: PlayAction): boolean
  onSmash(e: SmashEvent): void
  onStroke(e: StrokeEvent): void
  onParentEscape(): void
  /** Return true when a pointer position lies inside the top-right Parents hold button. */
  isParentButton?(point: Point): boolean
  /** Notifies visual hold feedback as the top-right Parents button hold starts, cancels, or completes. */
  onParentHold?(event: ParentHoldEvent): void
}

/**
 * Turns a keyboard, a mouse, and a set of sticky fingers into a single stream
 * of SmashEvents.
 *
 * Most of this file is defensive. The design assumption is that the person at
 * the keyboard cannot read, cannot be told "don't press that", and will find
 * every key you forgot about.
 */
export function installInput(canvasParent: HTMLElement, hooks: InputHooks): () => void {
  let counter = 0
  let lastSpawn = 0
  let escapeHeldSince = 0

  // Fingers currently down, for the touch way into the grown-up panel. After
  // it fires, `cornersHeldSince` stays Infinity until the hold is released,
  // so keeping fingers on the corners doesn't toggle the panel repeatedly.
  const pointers = new Map<number, Point>()
  let cornersHeldSince = 0
  const updateCorners = () => {
    if (!isDiagonalCornerHold(pointers.values(), width(), height())) cornersHeldSince = 0
    else if (cornersHeldSince === 0) cornersHeldSince = performance.now()
  }

  let buttonHoldPointerId: number | null = null
  let buttonHeldSince = 0
  let buttonHoldPoint: Point = { x: 0, y: 0 }
  const cancelButtonHold = () => {
    if (buttonHoldPointerId === null) return
    const wasHolding = buttonHeldSince > 0 && buttonHeldSince < Infinity
    buttonHoldPointerId = null
    buttonHeldSince = 0
    if (wasHolding) hooks.onParentHold?.('cancel')
  }

  const width = () => window.innerWidth
  const height = () => window.innerHeight

  /** Rate limit. Returns false when we should skip the visual for this event. */
  const allowSpawn = (): boolean => {
    const now = performance.now()
    if (now - lastSpawn < currentMood().minSpawnIntervalMs) return false
    lastSpawn = now
    return true
  }

  const emit = (
    x: number,
    y: number,
    char: string,
    source: 'key' | 'pointer',
    pointerId?: number,
    key?: string,
    logical = true,
  ) => {
    const isLetter = /^[A-Z]$/.test(char)
    const isDigit = /^[0-9]$/.test(char)
    const event: SmashEvent = { x, y, char, isLetter, isDigit, index: counter++, source, pointerId }
    if (logical && hooks.onAction?.({ event, key })) return
    if (!allowSpawn()) return
    hooks.onSmash(event)
  }

  const onKeyDown = (ev: KeyboardEvent) => {
    // Let the grown-up combination through untouched.
    if (ev.key === CONFIG.parentEscape.key) {
      if (escapeHeldSince === 0) escapeHeldSince = performance.now()
      ev.preventDefault()
      return
    }

    // Swallow browser shortcuts: F5 reload, Tab focus jumps, space scroll,
    // quick-find, print, save. This is most of what makes a browser game
    // hostile to a toddler. In a browser, modifier combos pass through so a
    // grown-up can still close the tab; the desktop app has its own way out.
    if (isDesktop || (!ev.metaKey && !ev.ctrlKey && !ev.altKey)) ev.preventDefault()

    // A held key repeats ~30x/sec at the OS level. Ignoring repeats means a
    // forearm resting on the keyboard produces one burst per key and then
    // goes quiet, instead of a machine-gun that never stops.
    if (ev.repeat) return

    const char = normalizeChar(ev.key)

    // Position each key roughly where it sits on the keyboard, so sweeping
    // left-to-right sweeps across the screen. Unknown keys land randomly.
    const x = keyToX(ev.code, width())
    const y = keyToY(ev.code, height())
    emit(x, y, char, 'key', undefined, ev.key, !ev.metaKey && !ev.ctrlKey && !ev.altKey)
  }

  const onKeyUp = (ev: KeyboardEvent) => {
    if (ev.key === CONFIG.parentEscape.key) escapeHeldSince = 0
  }

  const onPointer = (ev: PointerEvent) => {
    ev.preventDefault()
    // Calling preventDefault() on pointerdown suppresses the browser's default
    // focus transfer into an embedded iframe after clicking outside it.
    window.focus?.()
    const point = { x: ev.clientX, y: ev.clientY }
    if (hooks.isParentButton?.(point)) {
      if (buttonHoldPointerId === null) {
        buttonHoldPointerId = ev.pointerId
        buttonHeldSince = performance.now()
        buttonHoldPoint = point
        hooks.onParentHold?.('start')
      }
      return
    }
    pointers.set(ev.pointerId, point)
    updateCorners()
    emit(ev.clientX, ev.clientY, '', 'pointer', ev.pointerId)
  }

  const onPointerMove = (ev: PointerEvent) => {
    if (ev.pointerId === buttonHoldPointerId) {
      const point = { x: ev.clientX, y: ev.clientY }
      buttonHoldPoint = point
      if (buttonHeldSince < Infinity && !hooks.isParentButton?.(point)) {
        cancelButtonHold()
      }
      return
    }
    if (!pointers.has(ev.pointerId)) return
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
    updateCorners()
    hooks.onStroke({ pointerId: ev.pointerId, x: ev.clientX, y: ev.clientY, phase: 'move' })
  }

  const onPointerEnd = (ev: PointerEvent) => {
    if (ev.pointerId === buttonHoldPointerId) {
      cancelButtonHold()
      return
    }
    if (!pointers.delete(ev.pointerId)) return
    updateCorners()
    hooks.onStroke({ pointerId: ev.pointerId, x: ev.clientX, y: ev.clientY, phase: 'end' })
  }

  // When a mouse leaves the viewport while held, browsers may stop sending
  // pointermove. A pointerout with no related target is the boundary signal.
  const onPointerOut = (ev: PointerEvent) => {
    if (ev.pointerId === buttonHoldPointerId && ev.relatedTarget === null) cancelButtonHold()
  }

  const onBlur = () => {
    cancelButtonHold()
    for (const [pointerId, p] of pointers) hooks.onStroke({ pointerId, ...p, phase: 'end' })
    pointers.clear()
    updateCorners()
    escapeHeldSince = 0
  }

  // Check the parent holds on a timer rather than in event handlers, because
  // key repeat can be disabled at the OS level and a still finger sends nothing.
  const holdTimer = window.setInterval(() => {
    const now = performance.now()
    if (escapeHeldSince > 0 && now - escapeHeldSince >= CONFIG.parentEscape.holdMs) {
      escapeHeldSince = 0
      cancelButtonHold()
      hooks.onParentEscape()
    }
    if (cornersHeldSince > 0 && now - cornersHeldSince >= CONFIG.parentEscape.holdMs) {
      cornersHeldSince = Infinity
      cancelButtonHold()
      hooks.onParentEscape()
    }
    if (buttonHeldSince > 0 && buttonHeldSince < Infinity && now - buttonHeldSince >= CONFIG.parentEscape.holdMs) {
      if (hooks.isParentButton?.(buttonHoldPoint)) {
        buttonHeldSince = Infinity
        hooks.onParentHold?.('complete')
        hooks.onParentEscape()
      } else {
        cancelButtonHold()
      }
    }
  }, 120)

  const blockContext = (ev: Event) => ev.preventDefault()

  window.addEventListener('keydown', onKeyDown, { passive: false })
  window.addEventListener('keyup', onKeyUp)
  canvasParent.addEventListener('pointerdown', onPointer, { passive: false })
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerEnd)
  window.addEventListener('pointercancel', onPointerEnd)
  window.addEventListener('pointerout', onPointerOut)
  window.addEventListener('blur', onBlur)
  window.addEventListener('contextmenu', blockContext)

  return () => {
    window.clearInterval(holdTimer)
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    canvasParent.removeEventListener('pointerdown', onPointer)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerEnd)
    window.removeEventListener('pointercancel', onPointerEnd)
    window.removeEventListener('pointerout', onPointerOut)
    window.removeEventListener('blur', onBlur)
    window.removeEventListener('contextmenu', blockContext)
  }
}

/** '' for anything that is not a single printable character. */
function normalizeChar(key: string): string {
  if (key.length !== 1) return ''
  const upper = key.toUpperCase()
  return /^[A-Z0-9]$/.test(upper) ? upper : ''
}

/** Approximate horizontal position of a physical key, 0..1 across the board. */
const ROWS: Record<string, string[]> = {
  digit: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  top: ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  home: ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  bottom: ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
}

function rowOf(code: string): { row: keyof typeof ROWS; idx: number } | null {
  const letter = code.startsWith('Key') ? code.slice(3) : code.startsWith('Digit') ? code.slice(5) : ''
  if (!letter) return null
  for (const row of Object.keys(ROWS) as (keyof typeof ROWS)[]) {
    const idx = ROWS[row].indexOf(letter)
    if (idx >= 0) return { row, idx }
  }
  return null
}

function keyToX(code: string, w: number): number {
  const pos = rowOf(code)
  if (!pos) return w * (0.2 + Math.random() * 0.6)
  const frac = (pos.idx + 0.5) / ROWS[pos.row].length
  return w * (0.1 + frac * 0.8)
}

function keyToY(code: string, h: number): number {
  const pos = rowOf(code)
  if (!pos) return h * (0.25 + Math.random() * 0.5)
  const bands: Record<keyof typeof ROWS, number> = { digit: 0.24, top: 0.4, home: 0.56, bottom: 0.72 }
  return h * bands[pos.row]
}
