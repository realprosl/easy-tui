// Gráficos en texto: sparkline, barras horizontales y columnas verticales.
import { Color } from "../../types/colors"
import { text } from "./text"
import { theme } from "../theme"
import { fitWidth, visibleWidth } from "../ansi"

const LEVELS = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"]
const VPARTS = [" ", "▁", "▂", "▃", "▄", "▅", "▆", "▇"]

function maxOf(values: constRef<number[]>): number {
    let m = 0
    for (let i = 0; i < values.length; i++) {
        if (values[i] > m) { m = values[i] }
    }
    return m
}

function minOf(values: constRef<number[]>): number {
    if (values.length == 0) { return 0 }
    let m = values[0]
    for (let i = 1; i < values.length; i++) {
        if (values[i] < m) { m = values[i] }
    }
    return m
}

function fmt(n: number): string {
    return numberToString(Math.round(n * 10) / 10)
}

/** Sparkline de una línea con los últimos `width` valores: ▁▂▄▆█▆▃. */
export function sparkline(values: constRef<number[]>, width: number, color?: Color): string {
    const start = Math.max(0, values.length - width)
    const vs = values.slice(start)
    const lo = minOf(vs)
    const hi = maxOf(vs)
    const range = hi - lo
    let out = ""
    for (let i = 0; i < vs.length; i++) {
        let idx = 0
        if (range > 0) { idx = Math.round((vs[i] - lo) / range * 7) }
        out = out + LEVELS[idx]
    }
    return fitWidth(text(out, { color: color ?? theme().accent }), width, "right")
}

export interface BarItem {
    label: string;
    value: number;
    color?: Color;
}

/** Barras horizontales con etiqueta y valor: "cpu  ███████▍   72". */
export function barChart(items: constRef<BarItem[]>, width: number): string[] {
    let labelW = 0
    let values: number[] = []
    for (let i = 0; i < items.length; i++) {
        if (visibleWidth(items[i].label) > labelW) { labelW = visibleWidth(items[i].label) }
        values.push(items[i].value)
    }
    const hi = maxOf(values)
    let valueW = 0
    for (let i = 0; i < items.length; i++) {
        const l = fmt(items[i].value).length
        if (l > valueW) { valueW = l }
    }
    const barW = Math.max(1, width - labelW - valueW - 2)
    const palette: Color[] = [theme().primary, theme().accent, theme().success, theme().warning, theme().info, theme().danger]
    const out: string[] = []
    for (let i = 0; i < items.length; i++) {
        const it = items[i]
        const exact = hi > 0 ? it.value / hi * barW : 0
        const full = Math.floor(exact)
        const part = Math.floor((exact - full) * 8)
        let bar = "█".repeat(full)
        if (part > 0 && full < barW) { bar = bar + ["", "▏", "▎", "▍", "▌", "▋", "▊", "▉"][part] }
        const color = it.color ?? palette[i % palette.length]
        out.push(
            text(fitWidth(it.label, labelW), { color: theme().muted }) + " " +
            fitWidth(text(bar, { color: color }), barW) + " " +
            text(fmt(it.value).padStart(valueW), { color: theme().fg, bold: true }))
    }
    return out
}

/** Columnas verticales de `height` líneas con precisión de 1/8. */
export function columnChart(values: constRef<number[]>, height: number, color?: Color, gap: number = 1): string[] {
    const hi = maxOf(values)
    const c = color ?? theme().primary
    const out: string[] = []
    for (let row = height - 1; row >= 0; row--) {
        let line = ""
        for (let i = 0; i < values.length; i++) {
            if (i > 0) { line = line + " ".repeat(gap) }
            const exact = hi > 0 ? values[i] / hi * height : 0
            let cell = " "
            if (exact >= row + 1) {
                cell = "█"
            } else if (exact > row) {
                cell = VPARTS[Math.floor((exact - row) * 8)]
            }
            line = line + cell
        }
        out.push(text(line, { color: c }))
    }
    return out
}
