// Botones de una línea y fila de botones con foco.
import { text } from "./text"
import { theme, Variant, variantBg, variantColor } from "../theme"
import { fitWidth, visibleWidth } from "../ansi"
import { Key } from "../keys"

export interface ButtonConfig {
    variant?: Variant;
    focused?: boolean;
    disabled?: boolean;
    /** Ancho fijo; por defecto el de la etiqueta más 4. */
    width?: number;
    /** Sin fondo cuando no tiene el foco (botón secundario). */
    ghost?: boolean;
}

/** Botón: con foco se rellena con el color de su variante. */
export function button(label: string, config: ButtonConfig = {}): string {
    const t = theme()
    const variant = config.variant ?? "primary"
    const width = config.width ?? (visibleWidth(label) + 4)
    const content = fitWidth(label, Math.max(0, width - 2), "center")
    if (config.disabled ?? false) {
        return text(" " + content + " ", { color: t.subtle, bgcolor: t.trackBg })
    }
    if (config.focused ?? false) {
        return (text("▐", { color: variantColor(variant) }) +
            text(content, { color: t.onAccent, bgcolor: variantBg(variant), bold: true }) +
            text("▌", { color: variantColor(variant) }))
    }
    if (config.ghost ?? false) {
        return text(" " + content + " ", { color: variantColor(variant) })
    }
    return text(" " + content + " ", { color: t.fg, bgcolor: t.selection })
}

/** Grupo de botones navegable con ←/→ (o tab). */
export class ButtonGroup {
    labels: string[]
    variants: Variant[]
    selected: number = 0
    /** Índice del botón pulsado con enter/espacio, o -1. Léelo y ponlo a -1. */
    pressed: number = -1

    constructor(labels: string[], variants: Variant[] = []) {
        this.labels = labels
        this.variants = variants
    }

    reset():void{
        this.pressed = -1
    }

    handleKey(k: Key): boolean {
        if (k.name == "left" || (k.name == "tab" && k.shift)) {
            this.selected = (this.selected + this.labels.length - 1) % this.labels.length
            return true
        }
        if (k.name == "right" || (k.name == "tab" && !k.shift)) {
            this.selected = (this.selected + 1) % this.labels.length
            return true
        }
        if (k.name == "enter" || k.name == "space") {
            this.pressed = this.selected
            return true
        }
        return false
    }

    view(focused: boolean): string {
        let out = ""
        for (let i = 0; i < this.labels.length; i++) {
            if (i > 0) { out = out + "  " }
            const v: Variant = i < this.variants.length ? this.variants[i] : "primary"
            out = out + button(this.labels[i], { variant: v, focused: focused && i == this.selected })
        }
        return out
    }
}
