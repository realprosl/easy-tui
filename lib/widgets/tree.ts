// Árbol plegable con guías. Se guarda aplanado (cada nodo con su
// profundidad, en orden de recorrido) para no necesitar tipos recursivos.
import { text } from "./text"
import { theme } from "../theme"
import { fitWidth, paintBg } from "../ansi"
import { scrollbar } from "./nav"
import { scrollInto } from "./list"
import { Key } from "../keys"

function find(xs: constRef<number[]>, v: number): number {
    for (let i = 0; i < xs.length; i++) {
        if (xs[i] == v) { return i }
    }
    return -1
}

export class TreeView {
    labels: string[] = []
    depths: number[] = []
    expanded: boolean[] = []
    /** Índice (en `labels`) del nodo seleccionado. */
    selected: number = 0
    offset: number = 0
    /** Nodo activado con enter sobre una hoja, o -1. */
    activated: number = -1
    lastHeight: number = 10

    /** Añade un nodo a continuación del último, con su profundidad (raíz = 0). */
    add(label: string, depth: number, expanded: boolean = false): number {
        this.labels.push(label)
        this.depths.push(depth)
        this.expanded.push(expanded)
        return this.labels.length - 1
    }

    hasChildren(i: number): boolean {
        return i + 1 < this.labels.length && this.depths[i + 1] > this.depths[i]
    }

    parentOf(i: number): number {
        for (let j = i - 1; j >= 0; j--) {
            if (this.depths[j] < this.depths[i]) { return j }
        }
        return -1
    }

    /** True si `i` es el último hijo de su padre. */
    isLast(i: number): boolean {
        for (let j = i + 1; j < this.labels.length; j++) {
            if (this.depths[j] < this.depths[i]) { return true }
            if (this.depths[j] == this.depths[i]) { return false }
        }
        return true
    }

    /** Índices de los nodos visibles (antepasados desplegados). */
    visible(): number[] {
        const out: number[] = []
        let hideBelow = -1
        for (let i = 0; i < this.labels.length; i++) {
            if (hideBelow >= 0) {
                if (this.depths[i] > hideBelow) { continue }
                hideBelow = -1
            }
            out.push(i)
            if (this.hasChildren(i) && !this.expanded[i]) { hideBelow = this.depths[i] }
        }
        return out
    }

    current(): string { return this.selected < this.labels.length ? this.labels[this.selected] : "" }

    /** Ruta del nodo seleccionado: ["src", "tui", "app.ts"]. */
    path(): string[] {
        const out: string[] = []
        let i = this.selected
        while (i >= 0) {
            out.push(this.labels[i])
            i = this.parentOf(i)
        }
        const rev: string[] = []
        for (let j = out.length - 1; j >= 0; j--) { rev.push(out[j]) }
        return rev
    }

    handleKey(k: Key): boolean {
        const vis = this.visible()
        let pos = find(vis, this.selected)
        if (pos < 0) { pos = 0 }
        if (k.name == "up" || (k.name == "char" && k.ch == "k")) { if (pos > 0) { this.selected = vis[pos - 1] } return true }
        if (k.name == "down" || (k.name == "char" && k.ch == "j")) { if (pos + 1 < vis.length) { this.selected = vis[pos + 1] } return true }
        if (k.name == "home") { this.selected = vis[0]; return true }
        if (k.name == "end") { this.selected = vis[vis.length - 1]; return true }
        if (k.name == "right" || (k.name == "char" && k.ch == "l")) {
            if (this.hasChildren(this.selected)) {
                if (!this.expanded[this.selected]) { this.expanded[this.selected] = true } else { this.selected = this.selected + 1 }
            }
            return true
        }
        if (k.name == "left" || (k.name == "char" && k.ch == "h")) {
            if (this.hasChildren(this.selected) && this.expanded[this.selected]) {
                this.expanded[this.selected] = false
            } else {
                const p = this.parentOf(this.selected)
                if (p >= 0) { this.selected = p }
            }
            return true
        }
        if (k.name == "enter" || k.name == "space") {
            if (this.hasChildren(this.selected)) {
                this.expanded[this.selected] = !this.expanded[this.selected]
            } else {
                this.activated = this.selected
            }
            return true
        }
        return false
    }

    private guides(i: number): string {
        // Para cada nivel antepasado: "│ " si aún quedan hermanos debajo, "  " si no.
        let prefix = ""
        let a = this.parentOf(i)
        while (a >= 0 && this.depths[a] > 0) {
            prefix = (this.isLast(a) ? "  " : "│ ") + prefix
            a = this.parentOf(a)
        }
        if (this.depths[i] == 0) { return "" }
        return prefix + (this.isLast(i) ? "└─" : "├─")
    }

    view(width: number, height: number, focused: boolean): string[] {
        const t = theme()
        this.lastHeight = height
        const vis = this.visible()
        let pos = find(vis, this.selected)
        if (pos < 0) { pos = 0 }
        this.offset = scrollInto(pos, this.offset, height)
        const needBar = vis.length > height
        const bar = scrollbar(vis.length, height, this.offset, height)
        const w = needBar ? width - 1 : width
        const out: string[] = []
        for (let r = 0; r < height; r++) {
            const p = this.offset + r
            let line = ""
            if (p < vis.length) {
                const i = vis[p]
                const sel = i == this.selected
                let icon = text("• ", { color: t.subtle })
                if (this.hasChildren(i)) {
                    icon = text(this.expanded[i] ? "▾ " : "▸ ", { color: t.accent })
                }
                const label = text(this.labels[i], { color: sel ? t.fg : (this.hasChildren(i) ? t.fg : t.muted), bold: sel && focused })
                line = fitWidth(text(" " + this.guides(i), { color: t.subtle }) + icon + label, w)
                if (sel) { line = paintBg(line, focused ? t.selection : t.surface) }
            }
            out.push(fitWidth(line, w) + (needBar ? bar[r] : ""))
        }
        return out
    }
}
