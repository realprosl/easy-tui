// Árbol plegable con guías. Los nodos van aplanados, cada uno con su
// profundidad y en orden de recorrido.
import { theme } from "../theme"
import { Key } from "../keys"
import { View } from "../core/view"
import { control, useFocus, useSignal, useRef, share, Shared } from "../core/component"
import { Text } from "./text"
import { Row, Fit, Surface } from "./layout"
import { ScrollView, navigate, scrollInto } from "./list"

export interface TreeNode {
    label: string;
    /** Profundidad: 0 = raíz. */
    depth: number;
    /** Empieza desplegado. */
    expanded?: boolean;
}

export interface TreeProps {
    nodes: TreeNode[];
    width: number;
    height: number;
    /** Enter sobre una hoja: recibe la ruta de etiquetas desde la raíz. */
    onActivate?: (path: string[]) => void;
}

function hasChildren(nodes: constRef<TreeNode[]>, i: number): boolean {
    return i + 1 < nodes.length && nodes[i + 1].depth > nodes[i].depth
}

function parentOf(nodes: constRef<TreeNode[]>, i: number): number {
    for (let j = i - 1; j >= 0; j--) {
        if (nodes[j].depth < nodes[i].depth) { return j }
    }
    return -1
}

/** No le quedan hermanos debajo. */
function isLast(nodes: constRef<TreeNode[]>, i: number): boolean {
    for (let j = i + 1; j < nodes.length; j++) {
        if (nodes[j].depth < nodes[i].depth) { return true }
        if (nodes[j].depth == nodes[i].depth) { return false }
    }
    return true
}

function pathTo(nodes: constRef<TreeNode[]>, i: number): string[] {
    let out: string[] = []
    let j = i
    while (j >= 0) {
        out = [nodes[j].label, ...out]
        j = parentOf(nodes, j)
    }
    return out
}

function guides(nodes: constRef<TreeNode[]>, i: number): string {
    if (nodes[i].depth == 0) { return "" }
    let out = isLast(nodes, i) ? "└─" : "├─"
    let a = parentOf(nodes, i)
    while (a >= 0 && nodes[a].depth > 0) {
        out = (isLast(nodes, a) ? "  " : "│ ") + out
        a = parentOf(nodes, a)
    }
    return out
}

function expandedAt(nodes: constRef<TreeNode[]>, changed: constRef<number[]>, i: number): boolean {
    let open = nodes[i].expanded ?? false
    for (let j = 0; j < changed.length; j++) {
        if (changed[j] == i) { open = !open }
    }
    return open
}

/** Nodos a la vista: los que no están dentro de uno plegado. */
function visibleNodes(nodes: constRef<TreeNode[]>, changed: constRef<number[]>): number[] {
    let out: number[] = []
    let closed = -1
    for (let i = 0; i < nodes.length; i++) {
        if (closed >= 0 && nodes[i].depth > closed) { continue }
        closed = -1
        out.push(i)
        if (hasChildren(nodes, i) && !expandedAt(nodes, changed, i)) { closed = nodes[i].depth }
    }
    return out
}

function ignorePath(path: string[]): void {}

/** Árbol: ↑/↓ mueve, →/← despliega y pliega, enter abre. */
export function Tree(props: TreeProps): View {
    const shared = share<TreeProps>(props)
    return control("Tree", () => {
        const p: constRef<TreeProps> = shared.value
        const height = p.height
        const selected = useSignal<number>(0)
        const none: number[] = []
        // Nodos que no están como decía `expanded`.
        const toggled = useSignal<number[]>(none)
        const changed = toggled.get()
        const visible = visibleNodes(p.nodes, changed)
        let pos = 0
        for (let i = 0; i < visible.length; i++) {
            if (visible[i] == selected.get()) { pos = i }
        }
        const at = pos
        const count = visible.length
        let scroll: rc<Shared<number>> = useRef<Shared<number>>(share<number>(0))
        const offset = scrollInto(at, scroll.value, height)
        scroll.value = offset

        const toggle = (i: number) => {
            let kept = changed.filter((n: number): boolean => n != i)
            if (kept.length == changed.length) { kept.push(i) }
            toggled.set(kept)
        }
        const focused = useFocus((k: Key): boolean => {
            if (count == 0) { return false }
            const nodes: constRef<TreeNode[]> = shared.value.nodes
            const next = navigate(k, at, count, height)
            if (next >= 0) { selected.set(visible[next]); return true }
            const i = visible[at]
            const branch = hasChildren(nodes, i)
            const open = branch && expandedAt(nodes, changed, i)
            if (k.name == "right" || (k.name == "char" && k.ch == "l")) {
                if (open) { selected.set(i + 1) } else if (branch) { toggle(i) }
                return true
            }
            if (k.name == "left" || (k.name == "char" && k.ch == "h")) {
                const up = parentOf(nodes, i)
                if (open) { toggle(i) } else if (up >= 0) { selected.set(up) }
                return true
            }
            if (k.name == "enter" || k.name == "space") {
                const onActivate = shared.value.onActivate ?? ignorePath
                if (branch) { toggle(i) } else { onActivate(pathTo(nodes, i)) }
                return true
            }
            return false
        })

        const t = theme()
        const width = count > height ? p.width - 1 : p.width
        let rows: View[] = []
        for (let r = offset; r < Math.min(count, offset + height); r++) {
            const i = visible[r]
            const sel = r == at
            const branch = hasChildren(p.nodes, i)
            const icon = branch ? (expandedAt(p.nodes, changed, i) ? "▾ " : "▸ ") : "• "
            const line = Fit({ width: width }, Row({ gap: 0 },
                Text(" " + guides(p.nodes, i), { color: t.subtle }),
                Text(icon, { color: branch ? t.accent : t.subtle }),
                Text(p.nodes[i].label, { color: sel || branch ? t.fg : t.muted, bold: sel && focused })))
            rows.push(sel ? Surface(focused ? t.selection : t.surface, line) : line)
        }
        return ScrollView({ width: p.width, height: height, total: count, offset: offset }, ...rows)
    })
}
