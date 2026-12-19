// Gráficos en texto.
import { Color } from "../colors"
import { theme } from "../theme"
import { visibleWidth } from "../ansi"
import { View } from "../core/view"
import { Text } from "./text"
import { Row, Column, Fit } from "./layout"

const LEVELS = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"]
const VPARTS = [" ", "▁", "▂", "▃", "▄", "▅", "▆", "▇"]
const HPARTS = ["", "▏", "▎", "▍", "▌", "▋", "▊", "▉"]

function maxOf(values: constRef<number[]>): number {
    let m = 0
    for (let i = 0; i < values.length; i++) { m = Math.max(m, values[i]) }
    return m
}

function minOf(values: constRef<number[]>): number {
    let m = values.length == 0 ? 0 : values[0]
    for (let i = 1; i < values.length; i++) { m = Math.min(m, values[i]) }
    return m
}

function format(n: number): string { return numberToString(Math.round(n * 10) / 10) }

export interface SparklineProps {
    values: number[];
    width: number;
    color?: Color;
}

/** Los últimos `width` valores en una línea: ▁▂▄▆█▆▃. */
export function Sparkline(props: SparklineProps): View {
    const values = props.values.slice(Math.max(0, props.values.length - props.width))
    const low = minOf(values)
    const range = maxOf(values) - low
    let out = ""
    for (let i = 0; i < values.length; i++) {
        out += LEVELS[range > 0 ? Math.round((values[i] - low) / range * 7) : 0]
    }
    return Fit({ width: props.width, align: "right" }, Text(out, { color: props.color ?? theme().accent }))
}

export interface BarItem {
    label: string;
    value: number;
    color?: Color;
}

export interface BarChartProps {
    items: BarItem[];
    width: number;
}

/** Barras horizontales con etiqueta y valor: "cpu  ███████▍   72". */
export function BarChart(props: BarChartProps): View {
    const t = theme()
    const items = props.items
    let labelW = 0
    let valueW = 0
    let top = 0
    for (let i = 0; i < items.length; i++) {
        labelW = Math.max(labelW, visibleWidth(items[i].label))
        valueW = Math.max(valueW, format(items[i].value).length)
        top = Math.max(top, items[i].value)
    }
    const barW = Math.max(1, props.width - labelW - valueW - 2)
    const palette: Color[] = [t.primary, t.accent, t.success, t.warning, t.info, t.danger]
    let rows: View[] = []
    for (let i = 0; i < items.length; i++) {
        const exact = top > 0 ? Math.max(0, items[i].value) / top * barW : 0
        const full = Math.floor(exact)
        const bar = "█".repeat(full) + (full < barW ? HPARTS[Math.floor((exact - full) * 8)] : "")
        rows.push(Row({ gap: 1 },
            Fit({ width: labelW }, Text(items[i].label, { color: t.muted })),
            Fit({ width: barW }, Text(bar, { color: items[i].color ?? palette[i % palette.length] })),
            Text(format(items[i].value).padStart(valueW), { color: t.fg, bold: true })))
    }
    return Column({}, ...rows)
}

export interface ColumnChartProps {
    values: number[];
    height: number;
    color?: Color;
    /** Columnas vacías entre barras (1). */
    gap?: number;
}

/** Barras verticales con precisión de 1/8. */
export function ColumnChart(props: ColumnChartProps): View {
    const top = maxOf(props.values)
    const height = props.height
    const color = props.color ?? theme().primary
    const bars = props.values.map((value: number): View => {
        const exact = top > 0 ? value / top * height : 0
        let cells: string[] = []
        for (let r = height - 1; r >= 0; r--) {
            if (exact >= r + 1) { cells.push("█") } else if (exact > r) { cells.push(VPARTS[Math.floor((exact - r) * 8)]) } else { cells.push(" ") }
        }
        return Text(cells.join("\n"), { color: color })
    })
    return Row({ gap: props.gap ?? 1 }, ...bars)
}
