// Contenedores con borde: box, panel (box con fondo) y divider.
import { Color, BgColor } from "../../types/colors"
import { text } from "./text"
import { theme } from "../theme"
import { fitWidth, visibleWidth, truncate, paintBg, Align } from "../ansi"
import { blockWidth, fitHeight } from "../layout"

export type BorderStyle = "rounded" | "single" | "double" | "heavy" | "ascii" | "none"

export interface BorderChars {
    tl: string; tr: string; bl: string; br: string;
    h: string; v: string;
    lt: string; rt: string;   // ├ ┤ para separadores interiores
}

export function borderChars(style: BorderStyle): BorderChars {
    if (style == "single") { return { tl: "┌", tr: "┐", bl: "└", br: "┘", h: "─", v: "│", lt: "├", rt: "┤" } }
    if (style == "double") { return { tl: "╔", tr: "╗", bl: "╚", br: "╝", h: "═", v: "║", lt: "╠", rt: "╣" } }
    if (style == "heavy") { return { tl: "┏", tr: "┓", bl: "┗", br: "┛", h: "━", v: "┃", lt: "┣", rt: "┫" } }
    if (style == "ascii") { return { tl: "+", tr: "+", bl: "+", br: "+", h: "-", v: "|", lt: "+", rt: "+" } }
    if (style == "none") { return { tl: " ", tr: " ", bl: " ", br: " ", h: " ", v: " ", lt: " ", rt: " " } }
    return { tl: "╭", tr: "╮", bl: "╰", br: "╯", h: "─", v: "│", lt: "├", rt: "┤" }
}

export interface BoxConfig {
    /** Ancho total incluido el borde. Por defecto, el del contenido. */
    width?: number;
    /** Alto total incluido el borde. Por defecto, el del contenido. */
    height?: number;
    title?: string;
    titleAlign?: Align;
    /** Texto en el borde inferior (atajos, estado...). */
    footer?: string;
    footerAlign?: Align;
    border?: BorderStyle;
    borderColor?: Color;
    /** Resalta el borde con el color principal del tema. */
    focused?: boolean;
    /** Espacio horizontal interior (por defecto 1). */
    paddingX?: number;
    /** Espacio vertical interior (por defecto 0). */
    paddingY?: number;
    /** Fondo del interior. */
    bg?: BgColor;
    align?: Align;
}

function borderLine(left: string, fill: string, right: string, width: number, label: string, align: Align, color: Color, labelColor: Color, bg: string): string {
    const inner = width - 2
    if (label == "" || inner < 4) {
        return paintBg(text(left + fill.repeat(Math.max(0, inner)) + right, { color: color }), bg)
    }
    const lbl = truncate(label, inner - 4)
    const lw = visibleWidth(lbl) + 2
    const free = inner - lw
    let before = 1
    if (align == "center") { before = Math.floor(free / 2) }
    if (align == "right") { before = free - 1 }
    const after = free - before
    return paintBg(
        text(left + fill.repeat(before), { color: color }) +
        text(" ", {}) + text(lbl, { color: labelColor, bold: true }) + text(" ", {}) +
        text(fill.repeat(after) + right, { color: color }), bg)
}

/** Caja con borde alrededor de un bloque. */
export function box(content: constRef<string[]>, config: BoxConfig = {}): string[] {
    const t = theme()
    const chars = borderChars(config.border ?? "rounded")
    const focused = config.focused ?? false
    const color = config.borderColor ?? (focused ? t.primary : t.subtle)
    const px = config.paddingX ?? 1
    const py = config.paddingY ?? 0
    const bg: string = config.bg ?? BgColor.DEFAULT
    const width = config.width ?? (blockWidth(content) + 2 + px * 2)
    const innerW = Math.max(0, width - 2 - px * 2)

    const align = config.align ?? "left"
    let body: string[] = []
    for (let i = 0; i < py; i++) { body.push(" ".repeat(innerW)) }
    for (let i = 0; i < content.length; i++) { body.push(fitWidth(content[i], innerW, align)) }
    for (let i = 0; i < py; i++) { body.push(" ".repeat(innerW)) }
    if (config.height != undefined) {
        body = fitHeight(body, Math.max(0, (config.height ?? 0) - 2))
    }

    const out: string[] = []
    out.push(borderLine(chars.tl, chars.h, chars.tr, width, config.title ?? "", config.titleAlign ?? "left", color, focused ? t.primary : t.fg, bg))
    const side = text(chars.v, { color: color })
    const padS = " ".repeat(px)
    for (let i = 0; i < body.length; i++) {
        const inner = padS + fitWidth(body[i], innerW) + padS
        out.push(paintBg(side + inner + side, bg))
    }
    out.push(borderLine(chars.bl, chars.h, chars.br, width, config.footer ?? "", config.footerAlign ?? "right", color, t.muted, bg))
    return out
}

/** Panel: caja con el fondo `surface` del tema. */
export function panel(content: constRef<string[]>, config: BoxConfig = {}): string[] {
    const c: BoxConfig = {
        width: config.width, height: config.height,
        title: config.title, titleAlign: config.titleAlign,
        footer: config.footer, footerAlign: config.footerAlign,
        border: config.border, borderColor: config.borderColor,
        focused: config.focused, paddingX: config.paddingX, paddingY: config.paddingY,
        bg: config.bg ?? theme().surface, align: config.align
    }
    return box(content, c)
}

export interface DividerConfig {
    label?: string;
    align?: Align;
    char?: string;
    color?: Color;
}

/** Línea horizontal, opcionalmente con etiqueta: ──── Sección ────. */
export function divider(width: number, config: DividerConfig = {}): string {
    const ch = config.char ?? "─"
    const color = config.color ?? theme().subtle
    const label = config.label ?? ""
    if (label == "") { return text(ch.repeat(Math.max(0, width)), { color: color }) }
    const lbl = " " + truncate(label, Math.max(0, width - 4)) + " "
    const free = Math.max(0, width - visibleWidth(lbl))
    let before = 2
    const align = config.align ?? "left"
    if (align == "center") { before = Math.floor(free / 2) }
    if (align == "right") { before = free - 2 }
    before = Math.max(0, Math.min(before, free))
    return (text(ch.repeat(before), { color: color }) +
        text(lbl, { color: theme().muted, bold: true }) +
        text(ch.repeat(free - before), { color: color }))
}

/** Divisor vertical de `height` líneas (para separar columnas en hstack). */
export function vdivider(height: number, color?: Color): string[] {
    const out: string[] = []
    for (let i = 0; i < height; i++) { out.push(text("│", { color: color ?? theme().subtle })) }
    return out
}
