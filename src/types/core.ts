import { Color, BgColor } from "./colors"
import { StyleText } from "./styles"

export { Color, BgColor, StyleText }


export interface ConfigText {
    color?: Color;
    bgcolor?: BgColor;
    style?: StyleText;
    // Atajos para combinar estilos con `style` (p. ej. bold + underline).
    bold?: boolean;
    dim?: boolean;
    italic?: boolean;
    underline?: boolean;
    inverse?: boolean;
    strike?: boolean;
}
export interface _ConfigText {
    color: Color;
    bgcolor: BgColor;
    style: string;
}

export function DefaultConfigText(config: ConfigText): _ConfigText {
    let style: string = config.style ?? StyleText.NORMAL
    if (config.bold ?? false) { style = style + StyleText.BOLD }
    if (config.dim ?? false) { style = style + StyleText.DIM }
    if (config.italic ?? false) { style = style + StyleText.ITALIC }
    if (config.underline ?? false) { style = style + StyleText.UNDERLINE }
    if (config.inverse ?? false) { style = style + StyleText.INVERSE }
    if (config.strike ?? false) { style = style + StyleText.STRIKETHROUGH }
    return {
        color: config.color ?? Color.DEFAULT,
        style: style,
        bgcolor: config.bgcolor ?? BgColor.DEFAULT
    }
}
