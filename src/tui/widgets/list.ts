// Listas navegables: ListView (selección simple o múltiple) y LogView
// (texto que crece y sigue el final, como un `tail -f`).
import { text } from "./text"
import { theme } from "../theme"
import { fitWidth, paintBg, visibleWidth } from "../ansi"
import { scrollbar } from "./nav"
import { Key } from "../keys"

/** Mueve el `offset` lo justo para que `selected` quede visible. */
export function scrollInto(selected: number, offset: number, height: number): number {
    if (height <= 0) { return 0 }
    if (selected < offset) { return selected }
    if (selected >= offset + height) { return selected - height + 1 }
    return offset
}

export class ListView {
    items: string[]
    /** Texto atenuado alineado a la derecha de cada elemento (opcional). */
    details: string[] = []
    selected: number = 0
    offset: number = 0
    /** Selección múltiple con espacio. */
    multi: boolean = false
    checked: boolean[] = []
    /** Índice activado con enter, o -1. Léelo y ponlo a -1. */
    activated: number = -1
    lastHeight: number = 10

    constructor(items: string[], multi: boolean = false) {
        this.items = items
        this.multi = multi
        for (let i = 0; i < items.length; i++) { this.checked.push(false) }
    }

    setItems(items: string[]): void {
        this.items = items
        this.checked = []
        for (let i = 0; i < items.length; i++) { this.checked.push(false) }
        if (this.selected >= items.length) { this.selected = Math.max(0, items.length - 1) }
    }

    current(): string {
        return this.selected < this.items.length ? this.items[this.selected] : ""
    }

    move(delta: number): void {
        const n = this.items.length
        if (n == 0) { return }
        let s = this.selected + delta
        if (s < 0) { s = 0 }
        if (s >= n) { s = n - 1 }
        this.selected = s
    }

    handleKey(k: Key): boolean {
        const page = Math.max(1, this.lastHeight - 1)
        if (k.name == "up" || (k.name == "char" && k.ch == "k")) { this.move(-1); return true }
        if (k.name == "down" || (k.name == "char" && k.ch == "j")) { this.move(1); return true }
        if (k.name == "pageup") { this.move(-page); return true }
        if (k.name == "pagedown") { this.move(page); return true }
        if (k.name == "home" || (k.name == "char" && k.ch == "g")) { this.selected = 0; return true }
        if (k.name == "end" || (k.name == "char" && k.ch == "G")) { this.move(this.items.length); return true }
        if (k.name == "space" && this.multi && this.selected < this.checked.length) {
            this.checked[this.selected] = !this.checked[this.selected]
            return true
        }
        if (k.name == "enter") { this.activated = this.selected; return true }
        return false
    }

    /** Bloque de `width` x `height` con marcador, selección y scrollbar. */
    view(width: number, height: number, focused: boolean): string[] {
        const t = theme()
        this.lastHeight = height
        this.offset = scrollInto(this.selected, this.offset, height)
        const needBar = this.items.length > height
        const bar = scrollbar(this.items.length, height, this.offset, height)
        const w = needBar ? width - 1 : width
        const out: string[] = []
        for (let r = 0; r < height; r++) {
            const i = this.offset + r
            let line = ""
            if (i < this.items.length) {
                const sel = i == this.selected
                const marker = sel ? text("▌", { color: focused ? t.primary : t.muted }) : " "
                let check = ""
                if (this.multi) {
                    check = this.checked[i] ? text("◉ ", { color: t.success }) : text("○ ", { color: t.subtle })
                }
                const detail = i < this.details.length ? this.details[i] : ""
                const dw = detail == "" ? 0 : visibleWidth(detail) + 1
                const label = text(this.items[i], { color: sel ? t.fg : t.muted, bold: sel && focused })
                const left = fitWidth(marker + " " + check + label, w - dw)
                const right = detail == "" ? "" : " " + text(detail, { color: t.subtle })
                line = left + right
                if (sel) { line = paintBg(fitWidth(line, w), t.selection) }
            }
            out.push(fitWidth(line, w) + (needBar ? bar[r] : ""))
        }
        return out
    }
}

/** Visor de texto con scroll que sigue el final mientras no te muevas. */
export class LogView {
    lines: string[] = []
    offset: number = 0
    follow: boolean = true
    maxLines: number
    lastHeight: number = 10

    constructor(maxLines: number = 1000) {
        this.maxLines = maxLines
    }

    append(line: string): void {
        this.lines.push(line)
        if (this.lines.length > this.maxLines) {
            this.lines = this.lines.slice(this.lines.length - this.maxLines)
        }
    }

    handleKey(k: Key): boolean {
        const maxOff = Math.max(0, this.lines.length - this.lastHeight)
        if (k.name == "up") { this.offset = Math.max(0, this.offset - 1); this.follow = false; return true }
        if (k.name == "down") { this.offset = Math.min(maxOff, this.offset + 1); this.follow = this.offset == maxOff; return true }
        if (k.name == "pageup") { this.offset = Math.max(0, this.offset - this.lastHeight); this.follow = false; return true }
        if (k.name == "pagedown") { this.offset = Math.min(maxOff, this.offset + this.lastHeight); this.follow = this.offset == maxOff; return true }
        if (k.name == "home") { this.offset = 0; this.follow = false; return true }
        if (k.name == "end") { this.follow = true; return true }
        return false
    }

    view(width: number, height: number): string[] {
        this.lastHeight = height
        const maxOff = Math.max(0, this.lines.length - height)
        if (this.follow || this.offset > maxOff) { this.offset = maxOff }
        const needBar = this.lines.length > height
        const bar = scrollbar(this.lines.length, height, this.offset, height)
        const w = needBar ? width - 1 : width
        const out: string[] = []
        for (let r = 0; r < height; r++) {
            const i = this.offset + r
            const line = i < this.lines.length ? this.lines[i] : ""
            out.push(fitWidth(line, w) + (needBar ? bar[r] : ""))
        }
        return out
    }
}
