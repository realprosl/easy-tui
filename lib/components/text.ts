// Texto: la pieza de la que sale todo lo que se ve.
import { Color, BgColor } from "../colors"
import { fitWidth, wrapText, Align } from "../ansi"
import { theme } from "../theme"
import { View, textView, host } from "../core/view"
import { control } from "../core/component"

export interface TextStyle {
    /** Sin color se usa el del contenedor (p. ej. el de un botón con foco). */
    color?: Color;
    bgcolor?: BgColor;
    bold?: boolean;
    dim?: boolean;
    italic?: boolean;
    underline?: boolean;
    inverse?: boolean;
    strike?: boolean;
}

/** Las secuencias ANSI de un estilo. */
export function styleCodes(style: constRef<TextStyle>): string {
    let out = ""
    if (style.bold ?? false) { out += "\x1b[1m" }
    if (style.dim ?? false) { out += "\x1b[2m" }
    if (style.italic ?? false) { out += "\x1b[3m" }
    if (style.underline ?? false) { out += "\x1b[4m" }
    if (style.inverse ?? false) { out += "\x1b[7m" }
    if (style.strike ?? false) { out += "\x1b[9m" }
    const color = style.color ?? Color.DEFAULT
    if (color != Color.DEFAULT) { out += color }
    const bg = style.bgcolor ?? BgColor.DEFAULT
    if (bg != BgColor.DEFAULT) { out += bg }
    return out
}

/** Texto con estilo. Una línea, o varias si lleva "\n". */
export function Text(value: string, style: TextStyle = {}): View {
    return textView(value, styleCodes(style), (style.color ?? Color.DEFAULT) == Color.DEFAULT)
}

/**
 * Texto reactivo: se suscribe a las señales que lea `value` y se actualiza solo,
 * sin volver a ejecutar el componente que lo contiene:
 *
 *   Text(() => "Total: " + numberToString(total.get()))
 */
export function Text(value: () => string, style: TextStyle = {}): View {
    return control("Text", () => textView(value(), styleCodes(style), (style.color ?? Color.DEFAULT) == Color.DEFAULT))
}

/** Título en negrita con el color principal del tema. */
export function Heading(value: string): View {
    return Text(value, { color: theme().primary, bold: true })
}

/** Texto secundario, atenuado. */
export function Muted(value: string): View {
    return Text(value, { color: theme().muted })
}

export interface ParagraphProps {
    width: number;
    align?: Align;
    color?: Color;
    bold?: boolean;
    italic?: boolean;
}

/** Texto con ajuste de línea a `width` columnas. */
export function Paragraph(props: ParagraphProps, value: string): View {
    const lines = wrapText(value, props.width)
    let out: string[] = []
    for (let i = 0; i < lines.length; i++) { out.push(fitWidth(lines[i], props.width, props.align ?? "left")) }
    return Text(out.join("\n"), { color: props.color, bold: props.bold, italic: props.italic })
}

/** No ocupa nada: para los componentes que a veces no muestran nada. */
export function Empty(): View {
    const none: View[] = []
    return host(none, (self: View) => {
        let v: View = self
        v.lines = []
        v.width = 0
    })
}
