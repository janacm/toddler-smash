import Phaser from 'phaser'
import { CONFIG } from './config'
import type { ParentHoldEvent } from './input'
import { SYSTEM_FONT, textResolution } from './textResolution'
import {
  hitParentButton,
  parentButtonLayout,
  type ParentButtonRect,
  type SwitcherInsets,
} from './switcherLayout'

const HOLD_HINT_MS = 1400

/**
 * Subtle, toddler-safe click-and-hold "Parents" button in the top-right corner.
 * Uses real wall-clock timing for hold progress so Bedtime tween scaling never
 * desyncs the fill bar from `CONFIG.parentEscape.holdMs`.
 */
export class ParentButton {
  private container: Phaser.GameObjects.Container
  private bg: Phaser.GameObjects.Graphics
  private progressGfx: Phaser.GameObjects.Graphics
  private iconGfx: Phaser.GameObjects.Graphics
  private label: Phaser.GameObjects.Text
  private rect: ParentButtonRect
  private night = false
  private holding = false
  private holdStartMs = 0
  private hintActive = false
  private hintTimer?: number

  constructor(private scene: Phaser.Scene) {
    this.rect = parentButtonLayout(scene.scale.width, scene.scale.height)
    this.container = scene.add.container(this.rect.x, this.rect.y).setDepth(5005)
    this.bg = scene.add.graphics()
    this.progressGfx = scene.add.graphics()
    this.iconGfx = scene.add.graphics()
    this.label = scene.add
      .text(0, 0, 'Parents', {
        fontFamily: SYSTEM_FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#475569',
        resolution: textResolution(),
      })
      .setOrigin(0, 0.5)

    this.container.add([this.bg, this.progressGfx, this.iconGfx, this.label])
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.onUpdate, this)
    this.render()
  }

  get visible(): boolean {
    return this.container.visible
  }

  layout(opts: { width: number; height: number; inset: SwitcherInsets; night: boolean }): void {
    this.rect = parentButtonLayout(opts.width, opts.height, opts.inset)
    this.night = opts.night
    this.container.setPosition(this.rect.x, this.rect.y)
    this.label.setFontSize(this.rect.width < 88 ? 11 : 12)
    this.render()
  }

  hit(point: { x: number; y: number }): boolean {
    return this.visible && hitParentButton(point, this.rect)
  }

  setVisible(visible: boolean): void {
    if (!visible) {
      this.holding = false
      this.hintActive = false
      this.clearHintTimer()
    }
    this.container.setVisible(visible)
    this.render()
  }

  handleHold(event: ParentHoldEvent): void {
    if (event === 'start') {
      this.clearHintTimer()
      this.hintActive = false
      this.holding = true
      this.holdStartMs = performance.now()
      this.render()
      return
    }

    if (event === 'cancel') {
      this.holding = false
      this.hintActive = true
      this.clearHintTimer()
      this.hintTimer = window.setTimeout(() => {
        this.hintActive = false
        this.hintTimer = undefined
        this.render()
      }, HOLD_HINT_MS)
      this.render()
      return
    }

    this.holding = false
    this.hintActive = false
    this.clearHintTimer()
    this.render()
  }

  destroy(): void {
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.onUpdate, this)
    this.clearHintTimer()
    this.container.destroy()
  }

  private clearHintTimer(): void {
    if (this.hintTimer !== undefined) {
      window.clearTimeout(this.hintTimer)
      this.hintTimer = undefined
    }
  }

  private onUpdate(): void {
    if (this.holding && this.visible) {
      this.drawProgress()
    }
  }

  private render(): void {
    const { width: w, height: h } = this.rect
    const radius = h / 2

    const bgColor = this.night
      ? this.holding
        ? 0x2a3361
        : 0x1e2547
      : 0xffffff
    const bgAlpha = this.night
      ? this.holding
        ? 0.92
        : this.hintActive
          ? 0.85
          : 0.72
      : this.holding
        ? 0.94
        : this.hintActive
          ? 0.85
          : 0.68
    const borderColor = this.night
      ? this.holding
        ? 0x818cf8
        : 0x47558a
      : this.holding
        ? 0x5468ff
        : 0x94a3b8
    const borderAlpha = this.night
      ? this.holding
        ? 0.9
        : 0.75
      : this.holding
        ? 0.85
        : 0.6

    this.bg.clear()
    this.bg.fillStyle(bgColor, bgAlpha)
    this.bg.fillRoundedRect(0, 0, w, h, radius)
    this.bg.lineStyle(1.5, borderColor, borderAlpha)
    this.bg.strokeRoundedRect(0, 0, w, h, radius)

    this.drawProgress()

    const textStr = this.holding ? 'Hold…' : this.hintActive ? 'Hold 3s' : 'Parents'
    const textColor = this.night
      ? this.holding || this.hintActive
        ? '#e8ecff'
        : '#9aa8d6'
      : this.holding || this.hintActive
        ? '#3b4cb8'
        : '#475569'
    const iconColor = this.night
      ? this.holding || this.hintActive
        ? 0xe8ecff
        : 0x9aa8d6
      : this.holding || this.hintActive
        ? 0x3b4cb8
        : 0x475569

    this.label.setText(textStr)
    this.label.setColor(textColor)

    const lockW = 10
    const gap = 5
    const totalW = lockW + gap + this.label.width
    const startX = (w - totalW) / 2
    const lockCx = startX + lockW / 2
    const lockCy = h / 2

    this.iconGfx.clear()
    this.iconGfx.lineStyle(1.75, iconColor, 1)
    this.iconGfx.beginPath()
    this.iconGfx.arc(lockCx, lockCy - 1.5, 3, Math.PI, 0, false)
    this.iconGfx.strokePath()
    this.iconGfx.lineBetween(lockCx - 3, lockCy - 1.5, lockCx - 3, lockCy + 0.5)
    this.iconGfx.lineBetween(lockCx + 3, lockCy - 1.5, lockCx + 3, lockCy + 0.5)
    this.iconGfx.fillStyle(iconColor, 1)
    this.iconGfx.fillRoundedRect(lockCx - 4.5, lockCy - 0.5, 9, 6.5, 2)

    this.label.setPosition(startX + lockW + gap, h / 2)
  }

  private drawProgress(): void {
    this.progressGfx.clear()
    if (!this.holding) return

    const progress = Math.min(1, Math.max(0, (performance.now() - this.holdStartMs) / CONFIG.parentEscape.holdMs))
    if (progress <= 0) return

    const { width: w, height: h } = this.rect
    const ix = 2
    const iy = 2
    const iw = w - 4
    const ih = h - 4
    const r = ih / 2
    const pw = Math.max(ih, iw * progress)

    const fillColor = this.night ? 0x818cf8 : 0x5468ff
    const fillAlpha = this.night ? 0.38 : 0.24
    const strokeColor = this.night ? 0xa5b4fc : 0x5468ff

    this.progressGfx.fillStyle(fillColor, fillAlpha)
    this.progressGfx.fillRoundedRect(ix, iy, pw, ih, r)
    this.progressGfx.lineStyle(2, strokeColor, 0.85)
    this.progressGfx.strokeRoundedRect(ix, iy, pw, ih, r)
  }
}
