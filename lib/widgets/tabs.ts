// Pestañas con subrayado del activo.
import { text } from "./text"
import { theme } from "../theme"
import { fitWidth, visibleWidth } from "../ansi"
import { Key } from "../keys"

export class Tabs {
    labels: string[]
    active: number = 0

    constructor(labels: string[]) {
        this.labels = labels
    }

    current(): string { return this.labels[this.active] }

    /** ←/→ y los números 1..9 cambian de pestaña. */
    handleKey(k: Key): boolean {
        const n = this.labels.length
        if (k.name == "left") { this.active = (this.active + n - 1) % n; return true }
        if (k.name == "right") { this.active = (this.active + 1) % n; return true }
        if (k.name == "char" && !k.alt) {
            const digits = "123456789"
            const d = digits.indexOf(k.ch)
            if (d >= 0 && d < n) { this.active = d; return true }
        }
        return false
    }

    /** Dos líneas: etiquetas y una regla con el activo resaltado. */
    view(width: number, focused: boolean = true): string[] {
        const t = theme()
        let top = ""
        let rule = ""
        for (let i = 0; i < this.labels.length; i++) {
            const label = " " + this.labels[i] + " "
            const w = visibleWidth(label)
            const on = i == this.active
            top = top + text(label, { color: on ? (focused ? t.primary : t.fg) : t.muted, bold: on }) + " "
            rule = rule + text((on ? "━" : "─").repeat(w), { color: on ? (focused ? t.primary : t.fg) : t.subtle }) + text("─", { color: t.subtle })
        }
        const used = visibleWidth(rule)
        if (used < width) { rule = rule + text("─".repeat(width - used), { color: t.subtle }) }
        return [fitWidth(top, width), fitWidth(rule, width)]
    }
}
