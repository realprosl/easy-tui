// Controles de formulario: Checkbox, Switch, RadioGroup, Slider, Select.
import { text } from "./text"
import { box } from "./box"
import { theme } from "../theme"
import { fitWidth, paintBg, visibleWidth } from "../ansi"
import { Key } from "../keys"

function toggleKey(k: Key): boolean {
    return k.name == "space" || k.name == "enter"
}

/** Casilla: ☐ etiqueta / ☑ etiqueta. Espacio o enter la alterna. */
export class Checkbox {
    label: string
    checked: boolean

    constructor(label: string, checked: boolean = false) {
        this.label = label
        this.checked = checked
    }

    handleKey(k: Key): boolean {
        if (toggleKey(k)) { this.checked = !this.checked; return true }
        return false
    }

    view(focused: boolean): string {
        const t = theme()
        const mark = this.checked ? text("▣", { color: t.success }) : text("□", { color: focused ? t.primary : t.subtle })
        const label = text(this.label, { color: focused ? t.fg : t.muted, bold: focused })
        return (focused ? text("› ", { color: t.primary }) : "  ") + mark + " " + label
    }
}

/** Interruptor on/off estilo móvil. */
export class Switch {
    label: string
    on: boolean

    constructor(label: string, on: boolean = false) {
        this.label = label
        this.on = on
    }

    handleKey(k: Key): boolean {
        if (toggleKey(k) || k.name == "left" || k.name == "right") {
            if (k.name == "left") { this.on = false } else if (k.name == "right") { this.on = true } else { this.on = !this.on }
            return true
        }
        return false
    }

    view(focused: boolean): string {
        const t = theme()
        const track = (this.on
            ? text(" ", { bgcolor: t.successBg }) + text("●", { color: t.onAccent, bgcolor: t.successBg, bold: true })
            : text("●", { color: t.muted, bgcolor: t.trackBg }) + text(" ", { bgcolor: t.trackBg }))
        const state = this.on ? text(" on ", { color: t.success }) : text(" off", { color: t.subtle })
        const label = text(this.label, { color: focused ? t.fg : t.muted, bold: focused })
        return (focused ? text("› ", { color: t.primary }) : "  ") + track + state + " " + label
    }
}

/** Grupo de opciones excluyentes. ↑/↓ mueve, espacio/enter elige. */
export class RadioGroup {
    options: string[]
    selected: number
    cursor: number

    constructor(options: string[], selected: number = 0) {
        this.options = options
        this.selected = selected
        this.cursor = selected
    }

    current(): string { return this.options[this.selected] }

    handleKey(k: Key): boolean {
        const n = this.options.length
        if (k.name == "up") { this.cursor = (this.cursor + n - 1) % n; return true }
        if (k.name == "down") { this.cursor = (this.cursor + 1) % n; return true }
        if (toggleKey(k)) { this.selected = this.cursor; return true }
        return false
    }

    view(focused: boolean): string[] {
        const t = theme()
        const out: string[] = []
        for (let i = 0; i < this.options.length; i++) {
            const on = i == this.selected
            const here = focused && i == this.cursor
            const dot = on ? text("◉", { color: t.primary }) : text("○", { color: here ? t.fg : t.subtle })
            const label = text(this.options[i], { color: here ? t.fg : t.muted, bold: here })
            out.push((here ? text("› ", { color: t.primary }) : "  ") + dot + " " + label)
        }
        return out
    }
}

/** Deslizador numérico. ←/→ cambia en `step`, shift o pgup/pgdn en 10 pasos. */
export class Slider {
    label: string
    value: number
    min: number
    max: number
    step: number

    constructor(label: string, value: number, min: number = 0, max: number = 100, step: number = 1) {
        this.label = label
        this.value = value
        this.min = min
        this.max = max
        this.step = step
    }

    set(v: number): void {
        this.value = Math.max(this.min, Math.min(this.max, v))
    }

    handleKey(k: Key): boolean {
        const big = this.step * 10
        if (k.name == "left") { this.set(this.value - (k.shift ? big : this.step)); return true }
        if (k.name == "right") { this.set(this.value + (k.shift ? big : this.step)); return true }
        if (k.name == "pagedown") { this.set(this.value - big); return true }
        if (k.name == "pageup") { this.set(this.value + big); return true }
        if (k.name == "home") { this.set(this.min); return true }
        if (k.name == "end") { this.set(this.max); return true }
        return false
    }

    view(width: number, focused: boolean): string {
        const t = theme()
        const label = text(this.label, { color: focused ? t.fg : t.muted, bold: focused })
        const valueStr = numberToString(this.value)
        const trackW = Math.max(3, width - visibleWidth(this.label) - valueStr.length - 6)
        const ratio = this.max > this.min ? (this.value - this.min) / (this.max - this.min) : 0
        const pos = Math.round(ratio * (trackW - 1))
        const track = (text("━".repeat(pos), { color: focused ? t.primary : t.muted }) +
            text("●", { color: focused ? t.primary : t.fg, bold: true }) +
            text("─".repeat(trackW - pos - 1), { color: t.subtle }))
        return fitWidth((focused ? text("› ", { color: t.primary }) : "  ") + label + "  " + track + " " + text(valueStr, { color: t.fg, bold: true }), width)
    }
}

/** Desplegable: enter abre/cierra, ↑/↓ navega, enter confirma, esc cancela. */
export class Select {
    label: string
    options: string[]
    selected: number
    highlight: number
    open: boolean = false
    /** Opciones visibles a la vez cuando está abierto. */
    maxVisible: number = 6

    constructor(label: string, options: string[], selected: number = 0) {
        this.label = label
        this.options = options
        this.selected = selected
        this.highlight = selected
    }

    current(): string { return this.options[this.selected] }

    handleKey(k: Key): boolean {
        const n = this.options.length
        if (!this.open) {
            if (toggleKey(k) || k.name == "down") { this.open = true; this.highlight = this.selected; return true }
            return false
        }
        if (k.name == "up") { this.highlight = (this.highlight + n - 1) % n; return true }
        if (k.name == "down") { this.highlight = (this.highlight + 1) % n; return true }
        if (toggleKey(k)) { this.selected = this.highlight; this.open = false; return true }
        if (k.name == "escape") { this.open = false; return true }
        return true   // abierto: captura las teclas
    }

    /** Cerrado: 1 línea. Abierto: la línea más la lista en una caja. */
    view(width: number, focused: boolean): string[] {
        const t = theme()
        const label = text(this.label + " ", { color: focused ? t.fg : t.muted, bold: focused })
        const lw = visibleWidth(this.label) + 1
        const fieldW = Math.max(6, width - lw - 2)
        const arrow = this.open ? "▴" : "▾"
        const field = paintBg(fitWidth(" " + text(this.current(), { color: t.fg }), fieldW - 2) + text(arrow + " ", { color: focused ? t.primary : t.muted }), t.selection)
        const out: string[] = [(focused ? text("› ", { color: t.primary }) : "  ") + label + field]
        if (this.open) {
            const items: string[] = []
            const vis = Math.min(this.maxVisible, this.options.length)
            let start = 0
            if (this.highlight >= vis) { start = this.highlight - vis + 1 }
            for (let i = start; i < start + vis; i++) {
                const on = i == this.highlight
                const mark = i == this.selected ? text("✔ ", { color: t.success }) : "  "
                let line = fitWidth(mark + text(this.options[i], { color: on ? t.fg : t.muted, bold: on }), fieldW - 2)
                if (on) { line = paintBg(line, t.selection) }
                items.push(line)
            }
            const b = box(items, { width: fieldW, focused: true, paddingX: 0, bg: t.surface })
            const indent = " ".repeat(2 + lw)
            for (let i = 0; i < b.length; i++) { out.push(indent + b[i]) }
        }
        return out
    }
}
