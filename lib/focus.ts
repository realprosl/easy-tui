// Gestión del foco entre widgets.
//
// Los widgets son de clases distintas, así que el anillo solo guarda el
// índice activo; la app decide a qué widget enviar la tecla:
//
//   if (this.focus.handleKey(k)) { return true }
//   if (this.focus.is(0)) { this.name.handleKey(k) }
//   if (this.focus.is(1)) { this.list.handleKey(k) }
import { Key } from "./keys"

export class FocusRing {
    count: number
    index: number = 0

    constructor(count: number) {
        this.count = count
    }

    is(i: number): boolean { return this.index == i }

    focus(i: number): void {
        if (i >= 0 && i < this.count) { this.index = i }
    }

    next(): void { this.index = (this.index + 1) % this.count }

    prev(): void { this.index = (this.index + this.count - 1) % this.count }

    /** tab / shift+tab mueven el foco. Devuelve true si consumió la tecla. */
    handleKey(k: Key): boolean {
        if (k.name == "tab" && !k.shift) { this.next(); return true }
        if (k.name == "tab" && k.shift) { this.prev(); return true }
        return false
    }
}
