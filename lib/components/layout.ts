// Contenedores: colocan a sus hijos. Las props van primero y los hijos después:
//
//   Column({ gap: 1 },
//       Text("Título"),
//       Row({ gap: 2 }, Button({ onPress: a }, Text("Sí")), Button({ onPress: b }, Text("No"))))
//
// Son las únicas piezas, con Text, que escriben líneas; el resto de componentes
// se compone con ellas. Sus hijos ya están pintados y todas las líneas de cada
// uno miden lo mismo, así que no hace falta volver a medirlas.
import { Color, BgColor } from "../colors"
import { fitWidth, visibleWidth, truncate, paintBg, sliceVisible, stripAnsi, Align, VAlign, RESET } from "../ansi"
import { theme } from "../theme"
import { View, host, painted } from "../core/view"
import { termWidth, termHeight } from "../core/screen"

/** Pone `line`, de `have` columnas, en `width`: rellena o recorta. */
function place(line: constRef<string>, have: number, width: number, align: Align): string {
    if (have == width) { return line }
    if (have > width) { return fitWidth(line, width, align) }
    const free = width - have
    if (align == "right") { return " ".repeat(free) + line }
    if (align == "center") {
        const left = Math.floor(free / 2)
        return " ".repeat(left) + line + " ".repeat(free - left)
    }
    return line + " ".repeat(free)
}

// Apila las líneas de los hijos; con `width` < 0, al ancho del mayor.
function stack(parent: View, gap: number, align: Align, width: number): void {
    let self: View = parent
    let w = width
    if (w < 0) {
        w = 0
        for (let i = 0; i < self.children.length; i++) { w = Math.max(w, painted(self.children[i]).width) }
    }
    const blank = " ".repeat(Math.max(0, w))
    let out: string[] = []
    let any = false
    for (let i = 0; i < self.children.length; i++) {
        const child = painted(self.children[i])
        if (child.lines.length == 0) { continue }
        if (any) {
            for (let g = 0; g < gap; g++) { out.push(blank) }
        }
        any = true
        for (let j = 0; j < child.lines.length; j++) { out.push(place(child.lines[j], child.width, w, align)) }
    }
    self.lines = out
    self.width = w
}

export interface ColumnProps {
    /** Líneas vacías entre hijos (0). */
    gap?: number;
    /** Alineación horizontal de los hijos ("left"). */
    align?: Align;
    /** Ancho fijo; por defecto el del hijo más ancho. */
    width?: number;
}

/** Apila los hijos en vertical. Los que no pintan nada no ocupan hueco. */
export function Column(props: ColumnProps, ...children: View[]): View {
    const gap = props.gap ?? 0
    const align = props.align ?? "left"
    const width = props.width ?? -1
    return host(children, (self: View) => { stack(self, gap, align, width) })
}

export interface RowProps {
    /** Columnas vacías entre hijos (1). */
    gap?: number;
    /** Alineación vertical de los hijos ("top"). */
    valign?: VAlign;
}

/** Coloca los hijos en horizontal. */
export function Row(props: RowProps, ...children: View[]): View {
    const gap = props.gap ?? 1
    const valign = props.valign ?? "top"
    return host(children, (me: View) => {
        let self: View = me
        let height = 0
        let width = 0
        let shown: View[] = []
        for (let i = 0; i < self.children.length; i++) {
            const child = painted(self.children[i])
            if (child.lines.length == 0) { continue }
            height = Math.max(height, child.lines.length)
            width = width + child.width + (shown.length > 0 ? gap : 0)
            shown.push(child)
        }
        const space = " ".repeat(gap)
        let out: string[] = []
        for (let r = 0; r < height; r++) {
            let line = ""
            for (let i = 0; i < shown.length; i++) {
                if (i > 0) { line += space }
                const free = height - shown[i].lines.length
                let at = r
                if (valign == "middle") { at = r - Math.floor(free / 2) }
                if (valign == "bottom") { at = r - free }
                if (at >= 0 && at < shown[i].lines.length) { line += shown[i].lines[at] } else { line += " ".repeat(shown[i].width) }
            }
            out.push(line)
        }
        self.lines = out
        self.width = width
    })
}

export interface FitProps {
    /** Ancho exacto; por defecto el del contenido. */
    width?: number;
    /** Alto exacto; por defecto el del contenido. */
    height?: number;
    align?: Align;
    valign?: VAlign;
}

/** Ajusta los hijos (apilados) a un tamaño exacto: rellena o recorta. */
export function Fit(props: FitProps, ...children: View[]): View {
    const width = props.width ?? -1
    const height = props.height ?? -1
    const align = props.align ?? "left"
    const valign = props.valign ?? "top"
    return host(children, (me: View) => {
        let self: View = me
        stack(self, 0, "left", -1)
        const w = width < 0 ? self.width : width
        const h = height < 0 ? self.lines.length : height
        const free = h - self.lines.length
        let top = 0
        if (free > 0 && valign == "middle") { top = Math.floor(free / 2) }
        if (free > 0 && valign == "bottom") { top = free }
        const blank = " ".repeat(Math.max(0, w))
        let out: string[] = []
        for (let r = 0; r < h; r++) {
            const at = r - top
            if (at >= 0 && at < self.lines.length) { out.push(place(self.lines[at], self.width, w, align)) } else { out.push(blank) }
        }
        self.lines = out
        self.width = w
    })
}

export interface CenterProps {
    /** Por defecto, el terminal entero. */
    width?: number;
    height?: number;
}

/** Centra los hijos en un área (por defecto, la pantalla). */
export function Center(props: CenterProps, ...children: View[]): View {
    return Fit({ width: props.width ?? termWidth(), height: props.height ?? termHeight(), align: "center", valign: "middle" }, ...children)
}

/** Ocupa la pantalla entera, con los hijos apilados arriba. */
export function Screen(...children: View[]): View {
    return Fit({ width: termWidth(), height: termHeight() }, ...children)
}

export interface SpreadProps {
    width: number;
}

/** Un hijo a la izquierda y otro a la derecha, con el hueco en medio. */
export function Spread(props: SpreadProps, left: View, right: View): View {
    const width = props.width
    const both: View[] = [left, right]
    return host(both, (me: View) => {
        let self: View = me
        const a = painted(self.children[0])
        const b = painted(self.children[1])
        const room = Math.max(0, width - b.width)
        let out: string[] = []
        const height = Math.max(a.lines.length, b.lines.length)
        for (let r = 0; r < height; r++) {
            const l = r < a.lines.length ? place(a.lines[r], a.width, room, "left") : " ".repeat(room)
            const end = r < b.lines.length ? b.lines[r] : " ".repeat(b.width)
            out.push(b.width > width ? fitWidth(end, width) : l + end)
        }
        self.lines = out
        self.width = width
    })
}

/** Pone un fondo detrás de los hijos (apilados). */
export function Surface(bg: BgColor, ...children: View[]): View {
    return host(children, (me: View) => {
        let self: View = me
        stack(self, 0, "left", -1)
        for (let i = 0; i < self.lines.length; i++) { self.lines[i] = paintBg(self.lines[i], bg) }
    })
}

/** Da color a los textos de dentro que no fijen el suyo. */
export function Tint(codes: string, ...children: View[]): View {
    let v = Column({}, ...children)
    v.gives = codes
    return v
}

/** Líneas ya hechas (con o sin ANSI), para dibujar algo a mano. */
export function Lines(lines: string[]): View {
    const none: View[] = []
    return host(none, (me: View) => {
        let self: View = me
        let w = 0
        for (let i = 0; i < lines.length; i++) { w = Math.max(w, visibleWidth(lines[i])) }
        let out: string[] = []
        for (let i = 0; i < lines.length; i++) { out.push(fitWidth(lines[i], w)) }
        self.lines = out
        self.width = w
    })
}

// ═══ Cajas ══════════════════════════════════════════════════════════════

export type BorderStyle = "rounded" | "single" | "double" | "heavy" | "ascii" | "none"

// Esquinas, horizontal y vertical: tl tr bl br h v.
function borderChars(style: BorderStyle): string[] {
    if (style == "single") { return ["┌", "┐", "└", "┘", "─", "│"] }
    if (style == "double") { return ["╔", "╗", "╚", "╝", "═", "║"] }
    if (style == "heavy") { return ["┏", "┓", "┗", "┛", "━", "┃"] }
    if (style == "ascii") { return ["+", "+", "+", "+", "-", "|"] }
    if (style == "none") { return [" ", " ", " ", " ", " ", " "] }
    return ["╭", "╮", "╰", "╯", "─", "│"]
}

export interface BoxProps {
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
    /** Espacio horizontal interior (1). */
    paddingX?: number;
    /** Espacio vertical interior (0). */
    paddingY?: number;
    /** Líneas vacías entre hijos (0). */
    gap?: number;
    /** Fondo del interior. */
    bg?: BgColor;
    /** Alineación horizontal de los hijos ("left"). */
    align?: Align;
}

function borderLine(left: string, fill: string, right: string, width: number, label: string, align: Align, color: Color, labelColor: Color, bg: string): string {
    const inner = Math.max(0, width - 2)
    if (label == "" || inner < 5) { return paintBg(color + left + fill.repeat(inner) + right + RESET, bg) }
    const lbl = truncate(label, inner - 4)
    const free = inner - visibleWidth(lbl) - 2
    let before = 1
    if (align == "center") { before = Math.floor(free / 2) }
    if (align == "right") { before = free - 1 }
    const start = color + left + fill.repeat(before) + RESET + " "
    const end = " " + color + fill.repeat(free - before) + right + RESET
    return paintBg(start + "\x1b[1m" + labelColor + lbl + RESET + end, bg)
}

/** Caja con borde; los hijos se apilan dentro. */
export function Box(props: BoxProps, ...children: View[]): View {
    const t = theme()
    const focused = props.focused ?? false
    const chars = borderChars(props.border ?? "rounded")
    const color = props.borderColor ?? (focused ? t.primary : t.subtle)
    const titleColor = focused ? t.primary : t.fg
    const footerColor = t.muted
    const px = props.paddingX ?? 1
    const py = props.paddingY ?? 0
    const gap = props.gap ?? 0
    const bg: string = props.bg ?? BgColor.DEFAULT
    const fixedWidth = props.width ?? -1
    const fixedHeight = props.height ?? -1
    const title = props.title ?? ""
    const titleAlign = props.titleAlign ?? "left"
    const footer = props.footer ?? ""
    const footerAlign = props.footerAlign ?? "right"
    const align = props.align ?? "left"
    return host(children, (me: View) => {
        let self: View = me
        stack(self, gap, align, -1)
        const have = self.width
        const width = fixedWidth < 0 ? have + 2 + px * 2 : fixedWidth
        const inner = Math.max(0, width - 2 - px * 2)
        const body = fixedHeight < 0 ? self.lines.length + py * 2 : Math.max(0, fixedHeight - 2)
        const side = color + chars[5] + RESET
        const left = side + " ".repeat(px)
        const right = " ".repeat(px) + side
        const blank = " ".repeat(inner)
        let out: string[] = []
        out.push(borderLine(chars[0], chars[4], chars[1], width, title, titleAlign, color, titleColor, bg))
        for (let r = 0; r < body; r++) {
            const at = r - py
            const middle = at >= 0 && at < self.lines.length ? place(self.lines[at], have, inner, align) : blank
            out.push(paintBg(left + middle + right, bg))
        }
        out.push(borderLine(chars[2], chars[4], chars[3], width, footer, footerAlign, color, footerColor, bg))
        self.lines = out
        self.width = Math.max(2 + px * 2, width)
    })
}

/** Caja con el fondo `surface` del tema (tarjeta). */
export function Panel(props: BoxProps, ...children: View[]): View {
    return Box({ ...props, bg: props.bg ?? theme().surface }, ...children)
}

export interface DividerProps {
    width: number;
    label?: string;
    align?: Align;
    char?: string;
    color?: Color;
}

/** Línea horizontal, con etiqueta opcional: ──── Sección ────. */
export function Divider(props: DividerProps): View {
    const char = props.char ?? "─"
    const color = props.color ?? theme().subtle
    const width = Math.max(0, props.width)
    const label = props.label ?? ""
    if (label == "") { return Lines([color + char.repeat(width) + RESET]) }
    const shown = " " + truncate(label, Math.max(0, width - 4)) + " "
    const free = Math.max(0, width - visibleWidth(shown))
    let before = 2
    const align = props.align ?? "left"
    if (align == "center") { before = Math.floor(free / 2) }
    if (align == "right") { before = free - 2 }
    before = Math.max(0, Math.min(before, free))
    const text = color + char.repeat(before) + RESET + "\x1b[1m" + theme().muted + shown + RESET
    return Lines([text + color + char.repeat(free - before) + RESET])
}

export interface VDividerProps {
    height: number;
    color?: Color;
}

/** Línea vertical, para separar columnas en un Row. */
export function VDivider(props: VDividerProps): View {
    const line: string = (props.color ?? theme().subtle) + "│" + RESET
    let out: string[] = []
    for (let i = 0; i < props.height; i++) { out.push(line) }
    return Lines(out)
}

// ═══ Capas ══════════════════════════════════════════════════════════════

// Superpone `top` sobre `base` (de `baseW` columnas) en (x, y).
function overlay(base: string[], baseW: number, top: View, x: number, y: number): string[] {
    let out = base
    const w = Math.min(top.width, baseW - x)
    if (w <= 0) { return out }
    for (let r = 0; r < top.lines.length; r++) {
        const at = y + r
        if (at < 0 || at >= out.length) { continue }
        const middle = w == top.width ? top.lines[r] : sliceVisible(top.lines[r], 0, w)
        out[at] = sliceVisible(out[at], 0, x) + RESET + middle + RESET + sliceVisible(out[at], x + w, baseW)
    }
    return out
}

/**
 * Pone capas encima del primer hijo: diálogos (`Modal`, centrados y con lo de
 * detrás atenuado), `Toasts` o cualquier otra vista. Mide lo que el primero.
 */
export function Layers(base: View, ...tops: View[]): View {
    const subtle = theme().subtle
    return host([base, ...tops], (me: View) => {
        let self: View = me
        const bottom = painted(self.children[0])
        const width = bottom.width
        let out = bottom.lines
        for (let i = 1; i < self.children.length; i++) {
            const top = painted(self.children[i])
            if (top.lines.length == 0) { continue }
            if (top.dims) {
                for (let r = 0; r < out.length; r++) { out[r] = subtle + stripAnsi(out[r]) + RESET }
            }
            let x = Math.max(0, Math.floor((width - top.width) / 2))
            let y = Math.max(0, Math.floor((out.length - top.lines.length) / 2))
            if (top.anchor == "top") { y = Math.min(2, y) }
            if (top.anchor == "bottom-right") {
                x = Math.max(0, width - top.width - 2)
                y = Math.max(0, out.length - top.lines.length - 1)
            }
            out = overlay(out, width, top, x, y)
        }
        self.lines = out
        self.width = width
    })
}

/**
 * Reparte `total` columnas según pesos ([1, 2] → un tercio y dos tercios),
 * descontando `gap` entre columnas. Para dar anchos a los hijos de un Row.
 */
export function split(total: number, weights: number[], gap: number = 1): number[] {
    let sum = 0
    for (let i = 0; i < weights.length; i++) { sum = sum + weights[i] }
    const avail = Math.max(0, total - gap * (weights.length - 1))
    let out: number[] = []
    let used = 0
    for (let i = 0; i < weights.length; i++) {
        const w = i == weights.length - 1 ? avail - used : Math.floor(avail * weights[i] / sum)
        out.push(w)
        used = used + w
    }
    return out
}
