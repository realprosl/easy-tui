// Campo de texto de una línea con cursor, scroll horizontal y máscara.
import { text } from "./text"
import { box } from "./box"
import { theme } from "../theme"
import { visibleWidth, sliceVisible, fitWidth } from "../ansi"
import { Key } from "../keys"

function isCont(s: string, i: number): boolean {
    const c = s.charCodeAt(i)
    return c >= 0x80 && c < 0xC0
}

/** Inicio (en bytes) del carácter anterior a `i`. */
export function prevChar(s: string, i: number): number {
    let j = i - 1
    while (j > 0 && isCont(s, j)) { j-- }
    return Math.max(0, j)
}

/** Inicio (en bytes) del carácter siguiente a `i`. */
export function nextChar(s: string, i: number): number {
    let j = i + 1
    while (j < s.length && isCont(s, j)) { j++ }
    return Math.min(s.length, j)
}

function charCount(s: string): number {
    let n = 0
    for (let i = 0; i < s.length; i++) {
        if (!isCont(s, i)) { n++ }
    }
    return n
}

export class TextInput {
    value: string
    /** Posición del cursor en bytes (siempre al inicio de un carácter). */
    cursor: number
    placeholder: string
    /** Carácter de máscara para contraseñas ("•"); vacío = sin máscara. */
    mask: string = ""
    /** Máximo de caracteres; 0 = sin límite. */
    maxLength: number = 0
    /** Se pone a true al pulsar enter. Léelo y ponlo a false. */
    submitted: boolean = false

    constructor(placeholder: string = "", value: string = "") {
        this.placeholder = placeholder
        this.value = value
        this.cursor = value.length
    }

    setValue(v: string): void {
        this.value = v
        this.cursor = v.length
    }

    clear(): void { this.setValue("") }

    insert(s: string): void {
        if (this.maxLength > 0 && charCount(this.value) + charCount(s) > this.maxLength) { return }
        this.value = this.value.slice(0, this.cursor) + s + this.value.slice(this.cursor)
        this.cursor = this.cursor + s.length
    }

    /** Borra la palabra anterior al cursor (ctrl+w). */
    deleteWord(): void {
        let j = this.cursor
        while (j > 0 && this.value.charAt(j - 1) == " ") { j-- }
        while (j > 0 && this.value.charAt(j - 1) != " ") { j-- }
        this.value = this.value.slice(0, j) + this.value.slice(this.cursor)
        this.cursor = j
    }

    /** Procesa la tecla. Devuelve true si la consumió. */
    handleKey(k: Key): boolean {
        if (k.ctrl) {
            if (k.name == "a") { this.cursor = 0; return true }
            if (k.name == "e") { this.cursor = this.value.length; return true }
            if (k.name == "u") { this.value = this.value.slice(this.cursor); this.cursor = 0; return true }
            if (k.name == "k") { this.value = this.value.slice(0, this.cursor); return true }
            if (k.name == "w") { this.deleteWord(); return true }
            if (k.name == "left") {
                while (this.cursor > 0 && this.value.charAt(this.cursor - 1) == " ") { this.cursor-- }
                while (this.cursor > 0 && this.value.charAt(this.cursor - 1) != " ") { this.cursor-- }
                return true
            }
            if (k.name == "right") {
                while (this.cursor < this.value.length && this.value.charAt(this.cursor) == " ") { this.cursor++ }
                while (this.cursor < this.value.length && this.value.charAt(this.cursor) != " ") { this.cursor++ }
                return true
            }
            return false
        }
        if (k.name == "char" && !k.alt) { this.insert(k.ch); return true }
        if (k.name == "space") { this.insert(" "); return true }
        if (k.name == "backspace") {
            if (this.cursor > 0) {
                const p = prevChar(this.value, this.cursor)
                this.value = this.value.slice(0, p) + this.value.slice(this.cursor)
                this.cursor = p
            }
            return true
        }
        if (k.name == "delete") {
            if (this.cursor < this.value.length) {
                const n = nextChar(this.value, this.cursor)
                this.value = this.value.slice(0, this.cursor) + this.value.slice(n)
            }
            return true
        }
        if (k.name == "left") { this.cursor = prevChar(this.value, this.cursor); return true }
        if (k.name == "right") { if (this.cursor < this.value.length) { this.cursor = nextChar(this.value, this.cursor) } return true }
        if (k.name == "home") { this.cursor = 0; return true }
        if (k.name == "end") { this.cursor = this.value.length; return true }
        if (k.name == "enter") { this.submitted = true; return true }
        return false
    }

    private display(s: string): string {
        if (this.mask == "") { return s }
        return this.mask.repeat(charCount(s))
    }

    /** Una línea de exactamente `width` columnas. */
    view(width: number, focused: boolean): string {
        const t = theme()
        if (this.value == "" && !focused) {
            return fitWidth(text(this.placeholder, { color: t.subtle, italic: true }), width)
        }
        if (this.value == "") {
            const cur = text(" ", { inverse: true })
            return fitWidth(cur + text(this.placeholder, { color: t.subtle, italic: true }), width)
        }
        const before = this.display(this.value.slice(0, this.cursor))
        let at = " "
        let after = ""
        if (this.cursor < this.value.length) {
            const n = nextChar(this.value, this.cursor)
            at = this.display(this.value.slice(this.cursor, n))
            after = this.display(this.value.slice(n))
        }
        const full = before + at + after
        const cursorCol = visibleWidth(before)
        const atW = visibleWidth(at)
        let start = 0
        if (cursorCol + atW > width) { start = cursorCol + atW - width }
        const shownBefore = sliceVisible(before, start, cursorCol)
        const cursorPart = focused ? text(at, { inverse: true, color: t.fg }) : text(at, { color: t.fg })
        const rest = sliceVisible(full, cursorCol + atW, start + width)
        return fitWidth(text(shownBefore, { color: t.fg }) + cursorPart + text(rest, { color: t.fg }), width)
    }

    /** Campo con borde y etiqueta, de 3 líneas y `width` columnas. */
    viewBox(width: number, focused: boolean, label: string = ""): string[] {
        return box([this.view(width - 4, focused)], { width: width, title: label, focused: focused })
    }
}
