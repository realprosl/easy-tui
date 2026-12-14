// Cabeceras, barras de estado, breadcrumbs, pares clave-valor y scrollbar.
import { text } from "./text"
import { theme } from "../theme"
import { fitWidth, visibleWidth, truncate, paintBg } from "../ansi"

/** Cabecera de aplicación: título a la izquierda, contenido a la derecha. */
export function header(title: string, right: string, width: number): string {
    const t = theme()
    const left = text(" ◆ ", { color: t.primary, bold: true }) + text(title, { color: t.fg, bold: true })
    const rw = visibleWidth(right)
    const lw = Math.max(0, width - rw - 1)
    return paintBg(fitWidth(left, lw) + right + " ", t.surface)
}

/**
 * Barra de estado con segmentos. Cada segmento es texto ya coloreado;
 * los de la izquierda se separan con "│" y los de la derecha se alinean al final.
 */
export function statusBar(left: constRef<string[]>, right: constRef<string[]>, width: number): string {
    const t = theme()
    const sep = text(" │ ", { color: t.subtle })
    const l = " " + left.join(sep)
    const r = right.join(sep) + " "
    const rw = visibleWidth(r)
    const lw = Math.max(0, width - rw)
    return paintBg(fitWidth(l, lw) + (rw <= width ? r : ""), t.surface)
}

/** Modo tipo vim en la barra de estado: " NORMAL ". */
export function modeTag(label: string): string {
    return text(" " + label + " ", { color: theme().onAccent, bgcolor: theme().primaryBg, bold: true })
}

/** Ruta de navegación: inicio › ajustes › red (el último resaltado). */
export function breadcrumb(items: constRef<string[]>, width: number = 0): string {
    const t = theme()
    let out = ""
    for (let i = 0; i < items.length; i++) {
        if (i > 0) { out = out + text(" › ", { color: t.subtle }) }
        const last = i == items.length - 1
        out = out + text(items[i], { color: last ? t.fg : t.muted, bold: last })
    }
    return width > 0 ? truncate(out, width) : out
}

/** Lista de pares clave-valor alineados: "Versión   1.2.0". */
export function keyValue(pairs: constRef<string[][]>, width: number, keyWidth: number = 0): string[] {
    const t = theme()
    let kw = keyWidth
    if (kw == 0) {
        for (let i = 0; i < pairs.length; i++) {
            const w = visibleWidth(pairs[i][0])
            if (w > kw) { kw = w }
        }
    }
    const out: string[] = []
    for (let i = 0; i < pairs.length; i++) {
        const k = text(fitWidth(pairs[i][0], kw), { color: t.muted })
        out.push(fitWidth(k + "  " + text(pairs[i][1], { color: t.fg }), width))
    }
    return out
}

/**
 * Barra de desplazamiento vertical de `height` celdas para una vista de
 * `visible` elementos sobre `total` empezando en `offset`.
 */
export function scrollbar(total: number, visible: number, offset: number, height: number): string[] {
    const t = theme()
    const out: string[] = []
    if (total <= visible || height <= 0) {
        for (let i = 0; i < height; i++) { out.push(" ") }
        return out
    }
    const thumb = Math.max(1, Math.floor(height * visible / total))
    const maxOff = total - visible
    const pos = Math.round((height - thumb) * offset / maxOff)
    for (let i = 0; i < height; i++) {
        if (i >= pos && i < pos + thumb) {
            out.push(text("┃", { color: t.muted }))
        } else {
            out.push(text("│", { color: t.subtle }))
        }
    }
    return out
}

/** Indicador de paginación: ● ○ ○ ○. */
export function dots(count: number, active: number): string {
    let out = ""
    for (let i = 0; i < count; i++) {
        if (i > 0) { out = out + " " }
        out = out + (i == active ? text("●", { color: theme().primary }) : text("○", { color: theme().subtle }))
    }
    return out
}
