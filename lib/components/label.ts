// Etiquetas pequeñas.
import { theme, Variant, variantColor, variantBg } from "../theme"
import { View } from "../core/view"
import { Text } from "./text"
import { Row, Fit, Surface, Tint } from "./layout"

export interface LabelProps {
    variant?: Variant;
}

/** Etiqueta con fondo de color: " NUEVO ". */
export function Badge(props: LabelProps, ...children: View[]): View {
    return Surface(variantBg(props.variant ?? "primary"),
        Tint("\x1b[1m" + theme().onAccent, Row({ gap: 1 }, Text(""), Row({ gap: 0 }, ...children), Text(""))))
}

/** Etiqueta con un punto de color: "● en línea". */
export function Tag(props: LabelProps, ...children: View[]): View {
    return Row({ gap: 1 },
        Text("●", { color: variantColor(props.variant ?? "primary") }),
        Tint(theme().fg, Row({ gap: 0 }, ...children)))
}

/** Píldora, con los bordes simulados con medios bloques. */
export function Pill(props: LabelProps, ...children: View[]): View {
    const v = props.variant ?? "primary"
    return Row({ gap: 0 },
        Text("▐", { color: variantColor(v) }),
        Surface(variantBg(v), Tint(theme().onAccent, Row({ gap: 0 }, ...children))),
        Text("▌", { color: variantColor(v) }))
}

/** Tecla dibujada como en un teclado: Kbd("ctrl+p"). */
export function Kbd(key: string): View {
    return Text(" " + key + " ", { color: theme().fg, bgcolor: theme().selection, bold: true })
}

export interface AvatarProps {
    name: string;
    variant?: Variant;
}

/** Iniciales en un cuadro de color: " AR ". */
export function Avatar(props: AvatarProps): View {
    const parts = props.name.trim().split(" ")
    let initials = ""
    for (let i = 0; i < parts.length && initials.length < 2; i++) {
        if (parts[i].length > 0) { initials = initials + parts[i].charAt(0).toUpperCase() }
    }
    return Badge({ variant: props.variant ?? "primary" }, Text(initials))
}

export interface KeyHintsProps {
    /** Pares [tecla, descripción]. */
    hints: string[][];
    /** Se recorta a este ancho. */
    width?: number;
}

/** Fila de atajos: "↑↓ mover · ⏎ abrir · q salir". */
export function KeyHints(props: KeyHintsProps): View {
    const t = theme()
    const hints = props.hints.map((hint: string[], i: number): View => Row({ gap: 0 },
        Text(i > 0 ? " · " : "", { color: t.subtle }),
        Text(hint[0], { color: t.accent, bold: true }),
        Text(" " + hint[1], { color: t.muted })))
    const row = Row({ gap: 0 }, ...hints)
    const width = props.width ?? 0
    return width > 0 ? Fit({ width: width }, row) : row
}
