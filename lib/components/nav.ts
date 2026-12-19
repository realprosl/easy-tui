// Cabeceras, barras de estado, rutas, pestañas y barra de desplazamiento.
import { visibleWidth } from "../ansi"
import { theme } from "../theme"
import { Key } from "../keys"
import { View } from "../core/view"
import { control, useFocus } from "../core/component"
import { Text } from "./text"
import { Row, Column, Fit, Spread, Surface } from "./layout"

export interface HeaderProps {
    title: string;
    width: number;
}

/** Barra superior: título a la izquierda e hijos a la derecha. */
export function Header(props: HeaderProps, ...right: View[]): View {
    const t = theme()
    return Surface(t.surface, Spread({ width: props.width },
        Row({ gap: 0 }, Text(" ◆ ", { color: t.primary, bold: true }), Text(props.title, { color: t.fg, bold: true })),
        Row({ gap: 0 }, Row({ gap: 1 }, ...right), Text(" "))))
}

// Los segmentos de una barra, separados con "│".
function segments(items: View[]): View {
    const subtle = theme().subtle
    return Row({ gap: 0 }, ...items.map((item: View, i: number): View =>
        i == 0 ? item : Row({ gap: 0 }, Text(" │ ", { color: subtle }), item)))
}

export interface StatusBarProps {
    width: number;
    /** Segmentos alineados a la derecha. */
    right?: View[];
}

/** Barra inferior: los hijos son los segmentos de la izquierda. */
export function StatusBar(props: StatusBarProps, ...left: View[]): View {
    const right: View[] = props.right ?? []
    return Surface(theme().surface, Spread({ width: props.width },
        Row({ gap: 0 }, Text(" "), segments(left)),
        Row({ gap: 0 }, segments(right), Text(" "))))
}

export interface BreadcrumbProps {
    items: string[];
    /** Se recorta a este ancho. */
    width?: number;
}

/** Ruta: inicio › ajustes › red (el último resaltado). */
export function Breadcrumb(props: BreadcrumbProps): View {
    const t = theme()
    const last = props.items.length - 1
    const parts = props.items.map((item: string, i: number): View => Row({ gap: 0 },
        Text(i > 0 ? " › " : "", { color: t.subtle }),
        Text(item, { color: i == last ? t.fg : t.muted, bold: i == last })))
    const row = Row({ gap: 0 }, ...parts)
    const width = props.width ?? 0
    return width > 0 ? Fit({ width: width }, row) : row
}

export interface KeyValueProps {
    /** Pares [clave, valor]. */
    pairs: string[][];
    width: number;
    keyWidth?: number;
}

/** Lista de clave y valor alineados. */
export function KeyValue(props: KeyValueProps): View {
    const t = theme()
    let keyWidth = props.keyWidth ?? 0
    if (keyWidth == 0) {
        for (let i = 0; i < props.pairs.length; i++) { keyWidth = Math.max(keyWidth, visibleWidth(props.pairs[i][0])) }
    }
    const kw = keyWidth
    const rows = props.pairs.map((pair: string[]): View => Row({ gap: 2 },
        Fit({ width: kw }, Text(pair[0], { color: t.muted })),
        Text(pair[1], { color: t.fg })))
    return Column({ width: props.width }, ...rows)
}

export interface TabsProps {
    labels: string[];
    active: number;
    width: number;
    /** Sin ella, las pestañas solo se dibujan: no entran en el foco. */
    onChange?: (index: number) => void;
}

function ignoreIndex(index: number): void {}

/** Pestañas: ←/→ o 1..9 cambian la activa. */
export function Tabs(props: TabsProps): View {
    const labels = props.labels
    const active = props.active
    const width = props.width
    const passive = props.onChange === undefined
    const onChange = props.onChange ?? ignoreIndex
    return control("Tabs", () => {
        const n = labels.length
        const focused = passive || useFocus((k: Key): boolean => {
            let next = -1
            if (k.name == "left") { next = (active + n - 1) % n }
            if (k.name == "right") { next = (active + 1) % n }
            if (k.name == "char" && !k.alt) { next = "123456789".indexOf(k.ch) }
            if (next < 0 || next >= n) { return false }
            if (next != active) { onChange(next) }
            return true
        })
        const t = theme()
        const on = focused ? t.primary : t.fg
        const tabs = labels.map((label: string, i: number): View => Column({},
            Text(" " + label + " ", { color: i == active ? on : t.muted, bold: i == active }),
            Text((i == active ? "━" : "─").repeat(visibleWidth(label) + 2), { color: i == active ? on : t.subtle })))
        let used = 0
        for (let i = 0; i < n; i++) { used = used + visibleWidth(labels[i]) + 3 }
        const rest = Text("\n" + "─".repeat(Math.max(0, width - used + 1)), { color: t.subtle })
        let cells: View[] = []
        for (let i = 0; i < n; i++) {
            cells.push(tabs[i])
            if (i < n - 1) { cells.push(Text(" \n─", { color: t.subtle })) }
        }
        return Fit({ width: width }, Row({ gap: 0 }, ...cells, rest))
    })
}

export interface ScrollbarProps {
    total: number;
    /** Elementos visibles a la vez; también es el alto. */
    visible: number;
    offset: number;
}

/** Barra de desplazamiento vertical. */
export function Scrollbar(props: ScrollbarProps): View {
    const t = theme()
    const height = props.visible
    const thumb = Math.max(1, Math.floor(height * height / props.total))
    const range = Math.max(1, props.total - height)
    const pos = Math.round((height - thumb) * props.offset / range)
    const track = (n: number): string => n <= 0 ? "" : "│\n".repeat(n - 1) + "│"
    const after = height - pos - thumb
    let parts: View[] = []
    if (pos > 0) { parts.push(Text(track(pos), { color: t.subtle })) }
    parts.push(Text("┃\n".repeat(thumb - 1) + "┃", { color: t.muted }))
    if (after > 0) { parts.push(Text(track(after), { color: t.subtle })) }
    return Column({}, ...parts)
}

export interface DotsProps {
    count: number;
    active: number;
}

/** Indicador de páginas: ● ○ ○ ○. */
export function Dots(props: DotsProps): View {
    const t = theme()
    let dots: View[] = []
    for (let i = 0; i < props.count; i++) {
        dots.push(Text(i == props.active ? "●" : "○", { color: i == props.active ? t.primary : t.subtle }))
    }
    return Row({ gap: 1 }, ...dots)
}
