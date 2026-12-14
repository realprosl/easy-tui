// Widget básico: todos los demás widgets pintan su contenido con `text()`.
import * as core from "../../types/core"
import { Color, BgColor } from "../../types/colors"
import { StyleText } from "../../types/styles"
import { wrapText, fitWidth, Align } from "../ansi"
import { theme } from "../theme"

/**
 * Texto con color, fondo y estilo. Termina siempre con RESET.
 * Sin `bgcolor` no emite fondo, así hereda el del contenedor (panel, fila
 * seleccionada...).
 */
export function text(value: string, config: core.ConfigText = {}): string {
    // Equivale a DefaultConfigText(config) + concatenar, pero sin crear la
    // estructura intermedia: text() se llama miles de veces por frame.
    let out: string = config.style ?? StyleText.NORMAL
    if (config.bold ?? false) { out += StyleText.BOLD }
    if (config.dim ?? false) { out += StyleText.DIM }
    if (config.italic ?? false) { out += StyleText.ITALIC }
    if (config.underline ?? false) { out += StyleText.UNDERLINE }
    if (config.inverse ?? false) { out += StyleText.INVERSE }
    if (config.strike ?? false) { out += StyleText.STRIKETHROUGH }
    out += config.color ?? Color.DEFAULT
    const bg = config.bgcolor ?? BgColor.DEFAULT
    if (bg != BgColor.DEFAULT) { out += bg }
    out += value
    out += "\x1b[0m"
    return out
}

/** Concatena fragmentos ya coloreados (azúcar para construir líneas). */
export function line(parts: constRef<string[]>): string {
    return parts.join("")
}

/** Encabezado en negrita con el color principal del tema. */
export function heading(value: string): string {
    return text(value, { color: theme().primary, bold: true })
}

/** Texto secundario (atenuado). */
export function muted(value: string): string {
    return text(value, { color: theme().muted })
}

/** Texto con color semántico. */
export function success(value: string): string { return text(value, { color: theme().success }) }
export function warning(value: string): string { return text(value, { color: theme().warning }) }
export function danger(value: string): string { return text(value, { color: theme().danger }) }
export function info(value: string): string { return text(value, { color: theme().info }) }

export interface ParagraphConfig {
    width: number;
    align?: Align;
    color?: Color;
    italic?: boolean;
}

/** Párrafo con ajuste de línea; cada línea mide exactamente `width`. */
export function paragraph(value: string, config: ParagraphConfig): string[] {
    const out: string[] = []
    const lines = wrapText(value, config.width)
    const align = config.align ?? "left"
    for (let i = 0; i < lines.length; i++) {
        const styled = text(lines[i], { color: config.color ?? theme().fg, italic: config.italic ?? false })
        out.push(fitWidth(styled, config.width, align))
    }
    return out
}
