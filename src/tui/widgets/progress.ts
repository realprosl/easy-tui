// Progreso: barra con precisión de 1/8 de celda, medidor segmentado,
// gauge con etiqueta y spinners animados.
import { Color } from "../../types/colors"
import { text } from "./text"
import { theme, Variant, variantColor } from "../theme"
import { fitWidth } from "../ansi"

const PARTIALS = ["", "▏", "▎", "▍", "▌", "▋", "▊", "▉"]

function clamp01(v: number): number {
    if (v < 0) { return 0 }
    if (v > 1) { return 1 }
    return v
}

export function percent(value: number): string {
    return numberToString(Math.round(clamp01(value) * 100)) + "%"
}

export interface ProgressConfig {
    width: number;
    variant?: Variant;
    color?: Color;
    showPercent?: boolean;
}

/** Barra de progreso suave: ██████▌░░░ 65%. `value` entre 0 y 1. */
export function progressBar(value: number, config: ProgressConfig): string {
    const t = theme()
    const v = clamp01(value)
    const showPct = config.showPercent ?? true
    const pct = showPct ? " " + percent(v).padStart(4) : ""
    const barW = Math.max(1, config.width - pct.length)
    const exact = v * barW
    const full = Math.floor(exact)
    const part = Math.floor((exact - full) * 8)
    let filled = "█".repeat(full)
    let used = full
    if (full < barW && part > 0) {
        filled = filled + PARTIALS[part]
        used++
    }
    const color = config.color ?? variantColor(config.variant ?? "primary")
    return (text(filled, { color: color, bgcolor: t.trackBg }) +
        text(" ".repeat(barW - used), { bgcolor: t.trackBg }) +
        text(pct, { color: t.muted }))
}

/** Medidor segmentado: ▰▰▰▰▱▱▱▱. */
export function meter(value: number, segments: number = 10, variant: Variant = "primary"): string {
    const on = Math.round(clamp01(value) * segments)
    return text("▰".repeat(on), { color: variantColor(variant) }) + text("▱".repeat(segments - on), { color: theme().subtle })
}

/**
 * Gauge de dos líneas: etiqueta y valor arriba, barra debajo.
 * El color pasa a warning/danger según los umbrales.
 */
export function gauge(label: string, value: number, width: number, warnAt: number = 0.7, dangerAt: number = 0.9): string[] {
    const v = clamp01(value)
    let variant: Variant = "success"
    if (v >= warnAt) { variant = "warning" }
    if (v >= dangerAt) { variant = "danger" }
    const pct = percent(v)
    const head = fitWidth(text(label, { color: theme().fg }), width - pct.length) + text(pct, { color: variantColor(variant), bold: true })
    return [head, progressBar(v, { width: width, variant: variant, showPercent: false })]
}

export type SpinnerKind = "dots" | "line" | "arc" | "bounce" | "pulse" | "moon"

function spinnerFrames(kind: SpinnerKind): string[] {
    if (kind == "line") { return ["-", "\\", "|", "/"] }
    if (kind == "arc") { return ["◜", "◠", "◝", "◞", "◡", "◟"] }
    if (kind == "bounce") { return ["⠁", "⠂", "⠄", "⡀", "⢀", "⠠", "⠐", "⠈"] }
    if (kind == "pulse") { return ["█", "▓", "▒", "░", "▒", "▓"] }
    if (kind == "moon") { return ["◐", "◓", "◑", "◒"] }
    return ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]
}

/** Spinner animado. Llama a `tick(now)` desde el tick de la app. */
export class Spinner {
    frames: string[]
    frame: number = 0
    intervalMs: number
    last: number = 0
    active: boolean = true

    constructor(kind: SpinnerKind = "dots", intervalMs: number = 80) {
        this.frames = spinnerFrames(kind)
        this.intervalMs = intervalMs
    }

    /** Avanza si ha pasado el intervalo. Devuelve true si cambió el frame. */
    tick(now: number): boolean {
        if (!this.active || now - this.last < this.intervalMs) { return false }
        this.last = now
        this.frame = (this.frame + 1) % this.frames.length
        return true
    }

    view(label: string = "", variant: Variant = "primary"): string {
        const glyph = this.active ? this.frames[this.frame] : "✔"
        const color = this.active ? variantColor(variant) : theme().success
        const l = label == "" ? "" : " " + text(label, { color: theme().fg })
        return text(glyph, { color: color }) + l
    }
}
