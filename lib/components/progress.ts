// Progreso: barra con precisión de 1/8 de celda, medidor, gauge y spinner.
import { Color } from "../colors"
import { theme, Variant, variantColor } from "../theme"
import { View } from "../core/view"
import { control, useAnimation } from "../core/component"
import { Text } from "./text"
import { Row, Column, Spread } from "./layout"

const PARTIALS = ["", "▏", "▎", "▍", "▌", "▋", "▊", "▉"]

function clamp01(v: number): number { return Math.max(0, Math.min(1, v)) }

function percent(value: number): string {
    return numberToString(Math.round(clamp01(value) * 100)) + "%"
}

export interface ProgressBarProps {
    /** 0..1 */
    value: number;
    width: number;
    variant?: Variant;
    color?: Color;
    showPercent?: boolean;
}

/** Barra de progreso suave: ██████▌░░░ 65%. */
export function ProgressBar(props: ProgressBarProps): View {
    const t = theme()
    const v = clamp01(props.value)
    const label = (props.showPercent ?? true) ? " " + percent(v).padStart(4) : ""
    const width = Math.max(1, props.width - label.length)
    const exact = v * width
    const full = Math.floor(exact)
    const part = Math.floor((exact - full) * 8)
    const partial = full < width && part > 0
    const filled = "█".repeat(full) + (partial ? PARTIALS[part] : "")
    return Row({ gap: 0 },
        Text(filled + " ".repeat(width - full - (partial ? 1 : 0)), { color: props.color ?? variantColor(props.variant ?? "primary"), bgcolor: t.trackBg }),
        Text(label, { color: t.muted }))
}

export interface MeterProps {
    /** 0..1 */
    value: number;
    segments?: number;
    variant?: Variant;
}

/** Medidor segmentado: ▰▰▰▰▱▱▱▱. */
export function Meter(props: MeterProps): View {
    const segments = props.segments ?? 10
    const on = Math.round(clamp01(props.value) * segments)
    return Row({ gap: 0 },
        Text("▰".repeat(on), { color: variantColor(props.variant ?? "primary") }),
        Text("▱".repeat(segments - on), { color: theme().subtle }))
}

export interface GaugeProps {
    label: string;
    /** 0..1 */
    value: number;
    width: number;
    warnAt?: number;
    dangerAt?: number;
}

/** Etiqueta y valor arriba, y barra que cambia de color según umbrales. */
export function Gauge(props: GaugeProps): View {
    const v = clamp01(props.value)
    let variant: Variant = "success"
    if (v >= (props.warnAt ?? 0.7)) { variant = "warning" }
    if (v >= (props.dangerAt ?? 0.9)) { variant = "danger" }
    return Column({},
        Spread({ width: props.width },
            Text(props.label, { color: theme().fg }),
            Text(percent(v), { color: variantColor(variant), bold: true })),
        ProgressBar({ value: v, width: props.width, variant: variant, showPercent: false }))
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

export interface SpinnerProps {
    label?: string;
    kind?: SpinnerKind;
    variant?: Variant;
    intervalMs?: number;
}

/** Spinner: mientras se muestre se anima solo, sin repetir nada más. */
export function Spinner(props: SpinnerProps): View {
    const frames = spinnerFrames(props.kind ?? "dots")
    const interval = props.intervalMs ?? 80
    const variant = props.variant ?? "primary"
    const label = props.label ?? ""
    return control("Spinner", () => Row({ gap: 0 },
        Text(frames[Math.floor(useAnimation() / interval) % frames.length], { color: variantColor(variant) }),
        Text(label == "" ? "" : " " + label, { color: theme().fg })))
}
