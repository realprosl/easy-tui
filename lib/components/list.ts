// Listas y texto con scroll.
import { visibleWidth } from "../ansi"
import { theme } from "../theme"
import { Key } from "../keys"
import { View } from "../core/view"
import { control, useFocus, useSignal, useRef, share, Shared } from "../core/component"
import { Text } from "./text"
import { Row, Column, Fit, Surface } from "./layout"
import { Scrollbar } from "./nav"

/** Mueve `offset` lo justo para que `selected` quede visible. */
export function scrollInto(selected: number, offset: number, height: number): number {
    if (height <= 0 || selected < offset) { return Math.max(0, selected) }
    if (selected >= offset + height) { return selected - height + 1 }
    return offset
}

/** Posición a la que lleva una tecla de navegación, o -1 si no lo es. */
export function navigate(k: Key, at: number, count: number, page: number): number {
    const last = Math.max(0, count - 1)
    const step = Math.max(1, page - 1)
    if (k.name == "up" || (k.name == "char" && k.ch == "k")) { return Math.max(0, at - 1) }
    if (k.name == "down" || (k.name == "char" && k.ch == "j")) { return Math.min(last, at + 1) }
    if (k.name == "pageup") { return Math.max(0, at - step) }
    if (k.name == "pagedown") { return Math.min(last, at + step) }
    if (k.name == "home" || (k.name == "char" && k.ch == "g")) { return 0 }
    if (k.name == "end" || (k.name == "char" && k.ch == "G")) { return last }
    return -1
}

/**
 * Las filas ya creadas, para no rehacer las que no cambian: al mover la
 * selección solo cambian dos. `from` identifica los datos de los que salieron.
 */
export class RowCache<P> {
    from: rc<Shared<P>>
    index: number[] = []
    look: number[] = []
    views: View[] = []

    constructor(from: rc<Shared<P>>) {
        this.from = from
    }
}

/** Posición en `cache` de la fila `i` con ese aspecto, o -1. */
export function findRow<P>(cache: constRef<RowCache<P>>, i: number, look: number): number {
    // Las filas guardadas son consecutivas.
    if (cache.index.length == 0) { return -1 }
    const at = i - cache.index[0]
    return at >= 0 && at < cache.index.length && cache.look[at] == look ? at : -1
}

/** Aspecto de una fila: 0 normal, 1 elegida, 2 elegida y con foco. */
export function rowLook(selected: boolean, focused: boolean): number {
    if (!selected) { return 0 }
    return focused ? 2 : 1
}

export interface ScrollViewProps {
    width: number;
    height: number;
    /** Filas en total, se vean o no. */
    total: number;
    offset: number;
}

/** Las filas visibles con su barra de desplazamiento, si hace falta. */
export function ScrollView(props: ScrollViewProps, ...rows: View[]): View {
    if (props.total <= props.height) { return Fit({ width: props.width, height: props.height }, ...rows) }
    return Row({ gap: 0 },
        Fit({ width: props.width - 1, height: props.height }, ...rows),
        Scrollbar({ total: props.total, visible: props.height, offset: props.offset }))
}

function ignoreIndex(index: number): void {}

export interface ListProps {
    items: string[];
    width: number;
    height: number;
    /** Texto atenuado a la derecha de cada elemento. */
    details?: string[];
    /** Casillas: cuáles están marcadas. Espacio llama a `onToggle`. */
    checked?: boolean[];
    onToggle?: (index: number) => void;
    /** Cambia el elemento resaltado (↑/↓, j/k, pgup/pgdn…). */
    onSelect?: (index: number) => void;
    /** Enter sobre un elemento. */
    onActivate?: (index: number) => void;
}

interface ListItemProps {
    label: string;
    detail: string;
    /** "", "◉ " o "○ ". */
    check: string;
    width: number;
    selected: boolean;
    focused: boolean;
}

function ListItem(props: ListItemProps): View {
    const t = theme()
    const sel = props.selected
    const detailW = props.detail == "" ? 0 : visibleWidth(props.detail) + 1
    const line = Row({ gap: 0 },
        Fit({ width: props.width - detailW }, Row({ gap: 0 },
            Text(sel ? "▌ " : "  ", { color: props.focused ? t.primary : t.muted }),
            Text(props.check, { color: props.check == "◉ " ? t.success : t.subtle }),
            Text(props.label, { color: sel ? t.fg : t.muted, bold: sel && props.focused }))),
        Text(props.detail == "" ? "" : " " + props.detail, { color: t.subtle }))
    return sel ? Surface(t.selection, line) : line
}

/** Lista con selección y scroll. */
export function List(props: ListProps): View {
    const shared = share<ListProps>(props)
    return control("List", () => {
        const p: constRef<ListProps> = shared.value
        const count = p.items.length
        const height = p.height
        const selected = useSignal<number>(0)
        const at = Math.max(0, Math.min(selected.get(), count - 1))
        let scroll: rc<Shared<number>> = useRef<Shared<number>>(share<number>(0))
        const offset = scrollInto(at, scroll.value, height)
        scroll.value = offset

        const focused = useFocus((k: Key): boolean => {
            const h: constRef<ListProps> = shared.value
            const next = navigate(k, at, count, height)
            if (next >= 0) {
                if (next != at) {
                    selected.set(next)
                    const onSelect = h.onSelect ?? ignoreIndex
                    onSelect(next)
                }
                return true
            }
            if (k.name == "enter" && count > 0) {
                const onActivate = h.onActivate ?? ignoreIndex
                onActivate(at)
                return true
            }
            if (k.name == "space" && h.onToggle !== undefined && count > 0) {
                const onToggle = h.onToggle
                onToggle(at)
                return true
            }
            return false
        })

        const width = count > height ? p.width - 1 : p.width
        const details: string[] = p.details ?? []
        const checked: boolean[] = p.checked ?? []
        const boxes = p.checked !== undefined
        const empty: rc<RowCache<ListProps>> = new RowCache<ListProps>(shared)
        let cache: rc<RowCache<ListProps>> = useRef<RowCache<ListProps>>(empty)
        if (cache.from != shared) { cache.index = []; cache.from = shared }
        let rows: View[] = []
        let index: number[] = []
        let looks: number[] = []
        for (let i = offset; i < Math.min(count, offset + height); i++) {
            const look = rowLook(i == at, focused)
            const old = findRow<ListProps>(cache, i, look)
            rows.push(old >= 0 ? cache.views[old] : ListItem({
                label: p.items[i], detail: i < details.length ? details[i] : "",
                check: boxes ? (i < checked.length && checked[i] ? "◉ " : "○ ") : "",
                width: width, selected: i == at, focused: focused
            }))
            index.push(i)
            looks.push(look)
        }
        cache.index = index
        cache.look = looks
        cache.views = rows
        return ScrollView({ width: p.width, height: height, total: count, offset: offset }, ...rows)
    })
}

export interface LogViewProps {
    lines: string[];
    width: number;
    height: number;
}

/** Texto que crece y sigue el final, como `tail -f`, mientras no te muevas. */
export function LogView(props: LogViewProps): View {
    const shared = share<LogViewProps>(props)
    return control("LogView", () => {
        const p: constRef<LogViewProps> = shared.value
        const height = p.height
        const last = Math.max(0, p.lines.length - height)
        // -1 = sigue el final.
        const at = useSignal<number>(-1)
        const offset = at.get() < 0 ? last : Math.min(at.get(), last)
        useFocus((k: Key): boolean => {
            let next = navigate(k, offset, last + 1, height)
            if (next < 0) { return false }
            at.set(next >= last ? -1 : next)
            return true
        })
        const rows = p.lines.slice(offset, offset + height).map((line: string): View => Text(line))
        return ScrollView({ width: p.width, height: height, total: p.lines.length, offset: offset }, ...rows)
    })
}
