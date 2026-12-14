// Etiquetas pequeñas: badge, tag, kbd, keyHints, avatar.
import { text } from "./text"
import { theme, Variant, variantColor, variantBg } from "../theme"
import { truncate } from "../ansi"

/** Etiqueta sólida con fondo de color: " NEW ". */
export function badge(label: string, variant: Variant = "primary"): string {
    return text(" " + label + " ", { color: theme().onAccent, bgcolor: variantBg(variant), bold: true })
}

/** Etiqueta con punto de color: "● online". */
export function tag(label: string, variant: Variant = "primary"): string {
    return text("●", { color: variantColor(variant) }) + text(" " + label, { color: theme().fg })
}

/** Píldora: etiqueta con bordes redondeados simulados con medios bloques. */
export function pill(label: string, variant: Variant = "primary"): string {
    const c = variantColor(variant)
    return text("▐", { color: c }) + text(label, { color: theme().onAccent, bgcolor: variantBg(variant) }) + text("▌", { color: c })
}

/** Tecla de teclado: "ctrl+s" con fondo. */
export function kbd(key: string): string {
    return text(" " + key + " ", { color: theme().fg, bgcolor: theme().selection, bold: true })
}

/**
 * Barra de atajos: pares [tecla, descripción] → "↑↓ mover · ⏎ abrir · q salir".
 * Se recorta a `width` si se indica.
 */
export function keyHints(hints: constRef<string[][]>, width: number = 0): string {
    let out = ""
    for (let i = 0; i < hints.length; i++) {
        if (i > 0) { out = out + text(" · ", { color: theme().subtle }) }
        out = out + text(hints[i][0], { color: theme().accent, bold: true }) + text(" " + hints[i][1], { color: theme().muted })
    }
    return width > 0 ? truncate(out, width) : out
}

/** Iniciales en un cuadro de color: " AR ". */
export function avatar(name: string, variant: Variant = "primary"): string {
    const parts = name.trim().split(" ")
    let initials = ""
    for (let i = 0; i < parts.length && initials.length < 2; i++) {
        if (parts[i].length > 0) { initials = initials + parts[i].charAt(0).toUpperCase() }
    }
    return text(" " + initials + " ", { color: theme().onAccent, bgcolor: variantBg(variant), bold: true })
}
