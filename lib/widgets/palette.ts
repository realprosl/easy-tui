// Paleta de comandos con búsqueda difusa (estilo ctrl+p / ctrl+k).
import { text } from "./text"
import { box } from "./box"
import { TextInput } from "./input"
import { theme } from "../theme"
import { fitWidth, paintBg, visibleWidth } from "../ansi"
import { Key } from "../keys"

/**
 * Puntuación difusa: -1 si `query` no es subsecuencia de `item`.
 * Premia coincidencias consecutivas y al inicio de palabra.
 */
export function fuzzyScore(item: string, query: string): number {
    if (query == "") { return 0 }
    const a = item.toLowerCase()
    const q = query.toLowerCase()
    let score = 0
    let qi = 0
    let prev = -2
    for (let i = 0; i < a.length && qi < q.length; i++) {
        if (a.charAt(i) == q.charAt(qi)) {
            score = score + 1
            if (prev == i - 1) { score = score + 3 }
            if (i == 0 || a.charAt(i - 1) == " " || a.charAt(i - 1) == ":" || a.charAt(i - 1) == "/") { score = score + 2 }
            prev = i
            qi++
        }
    }
    return qi == q.length ? score : -1
}

/** Resalta en `item` los caracteres de `query` (subsecuencia). */
export function highlightMatch(item: string, query: string, base: string, hl: string): string {
    if (query == "") { return base }
    const lower = item.toLowerCase()
    const q = query.toLowerCase()
    let out = ""
    let qi = 0
    let i = 0
    while (i < item.length) {
        const c = item.charCodeAt(i)
        let n = 1
        if (c >= 0xF0) { n = 4 } else if (c >= 0xE0) { n = 3 } else if (c >= 0xC0) { n = 2 }
        const ch = item.slice(i, i + n)
        if (qi < q.length && lower.charAt(i) == q.charAt(qi)) {
            out = out + hl.replace("%s", ch)
            qi++
        } else {
            out = out + base.replace("%s", ch)
        }
        i = i + n
    }
    return out
}

export class CommandPalette {
    commands: string[]
    hints: string[]
    input: TextInput
    open: boolean = false
    matches: number[] = []
    cursor: number = 0
    /** Índice (en `commands`) elegido con enter, o -1. Léelo y ponlo a -1. */
    chosen: number = -1
    maxVisible: number = 8

    /** `hints`: atajo o descripción opcional a la derecha de cada comando. */
    constructor(commands: string[], hints: string[] = []) {
        this.commands = commands
        this.hints = hints
        this.input = new TextInput("Escribe un comando…")
        this.refresh()
    }

    show(): void {
        this.open = true
        this.input.clear()
        this.refresh()
    }

    hide(): void { this.open = false }

    refresh(): void {
        const q = this.input.value
        const idx: number[] = []
        const scores: number[] = []
        for (let i = 0; i < this.commands.length; i++) {
            const s = fuzzyScore(this.commands[i], q)
            if (s >= 0) {
                // Inserción ordenada por puntuación descendente.
                let p = idx.length
                while (p > 0 && scores[p - 1] < s) { p-- }
                idx.push(0)
                scores.push(0)
                for (let j = idx.length - 1; j > p; j--) {
                    idx[j] = idx[j - 1]
                    scores[j] = scores[j - 1]
                }
                idx[p] = i
                scores[p] = s
            }
        }
        this.matches = idx
        this.cursor = 0
    }

    handleKey(k: Key): boolean {
        if (!this.open) { return false }
        if (k.name == "escape") { this.hide(); return true }
        if (k.name == "up" || (k.ctrl && k.name == "p")) { if (this.cursor > 0) { this.cursor-- } return true }
        if (k.name == "down" || (k.ctrl && k.name == "n")) { if (this.cursor + 1 < this.matches.length) { this.cursor++ } return true }
        if (k.name == "enter") {
            if (this.matches.length > 0) { this.chosen = this.matches[this.cursor] }
            this.hide()
            return true
        }
        const before = this.input.value
        this.input.handleKey(k)
        if (this.input.value != before) { this.refresh() }
        return true
    }

    /** Bloque listo para `showModal` o `overlay`. */
    view(width: number): string[] {
        const t = theme()
        const inner = width - 4
        const lines: string[] = []
        lines.push(text("❯ ", { color: t.primary, bold: true }) + this.input.view(inner - 2, true))
        lines.push(text("─".repeat(inner), { color: t.subtle }))
        if (this.matches.length == 0) {
            lines.push(text("Sin resultados", { color: t.muted, italic: true }))
        }
        let start = 0
        if (this.cursor >= this.maxVisible) { start = this.cursor - this.maxVisible + 1 }
        const end = Math.min(this.matches.length, start + this.maxVisible)
        const hlBase = text("%s", { color: t.fg })
        const hlOn = text("%s", { color: t.primary, bold: true, underline: true })
        for (let p = start; p < end; p++) {
            const i = this.matches[p]
            const sel = p == this.cursor
            const label = highlightMatch(this.commands[i], this.input.value, hlBase, hlOn)
            const hint = i < this.hints.length ? this.hints[i] : ""
            const hw = visibleWidth(hint)
            let line = fitWidth((sel ? text("▌ ", { color: t.primary }) : "  ") + label, inner - hw) + text(hint, { color: t.subtle })
            if (sel) { line = paintBg(line, t.selection) }
            lines.push(line)
        }
        const count = numberToString(this.matches.length) + "/" + numberToString(this.commands.length)
        return box(lines, { width: width, title: "Comandos", footer: count, focused: true, bg: t.surface })
    }
}
