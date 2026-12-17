// Composición de bloques.
//
// Un bloque (`string[]`) es un rectángulo de texto: una entrada por línea y,
// tras `normalize`, todas las líneas con el mismo ancho visible. Todos los
// widgets devuelven bloques, así que se pueden apilar, alinear y superponer.
//
// Rendimiento: el dialecto copia los string[] pasados por valor, así que las
// funciones reciben los bloques como constRef<string[]> (sin copia) y evitan
// medir dos veces las mismas líneas.
import { visibleWidth, fitWidth, sliceVisible, paintBg, Align, VAlign, RESET } from "./ansi"

export type Block = string[]

/** Ancho visible máximo del bloque. */
export function blockWidth(b: constRef<string[]>): number {
    let w = 0
    for (let i = 0; i < b.length; i++) {
        const lw = visibleWidth(b[i])
        if (lw > w) { w = lw }
    }
    return w
}

/** Ajusta cada línea a `width` columnas. */
export function normalize(b: constRef<string[]>, width: number, align: Align = "left"): string[] {
    const out: string[] = []
    for (let i = 0; i < b.length; i++) { out.push(fitWidth(b[i], width, align)) }
    return out
}

/** Bloque vacío de `width` x `height`. */
export function blank(width: number, height: number): string[] {
    const out: string[] = []
    const line = " ".repeat(Math.max(0, width))
    for (let i = 0; i < height; i++) { out.push(line) }
    return out
}

/**
 * Apila bloques en vertical, con `gap` líneas vacías entre ellos. Sin `width`
 * se iguala todo a la línea más ancha; con `width`, cada línea se ajusta a ese
 * ancho.
 */
export function vstack(blocks: constRef<string[][]>, gap: number = 0, align: Align = "left", width: number = -1): string[] {
    // Cada línea se mide una sola vez. El bloque se toma por referencia: leer
    // blocks[i][j] lo copiaría entero en cada vuelta.
    const widths: number[] = []
    let target = width
    if (width < 0) {
        target = 0
        for (let i = 0; i < blocks.length; i++) {
            const block: constRef<string[]> = blocks[i]
            for (const line of block) {
                const w = visibleWidth(line)
                widths.push(w)
                if (w > target) { target = w }
            }
        }
    }
    const spacer = " ".repeat(Math.max(0, target))
    const out: string[] = []
    let n = 0
    for (let i = 0; i < blocks.length; i++) {
        if (i > 0) {
            for (let g = 0; g < gap; g++) { out.push(spacer) }
        }
        const block: constRef<string[]> = blocks[i]
        for (const line of block) {
            if (width < 0) {
                out.push(padTo(line, target - widths[n], align))
                n++
            } else {
                out.push(fitWidth(line, width, align))
            }
        }
    }
    return out
}

/** Añade `free` espacios a `s` según `align`. */
function padTo(s: constRef<string>, free: number, align: Align): string {
    if (free <= 0) { return s }
    if (align == "right") { return " ".repeat(free) + s }
    if (align == "center") {
        const left = Math.floor(free / 2)
        return " ".repeat(left) + s + " ".repeat(free - left)
    }
    return s + " ".repeat(free)
}

/** Rellena hasta `height` líneas un bloque cuyas líneas ya miden `width`. */
function padHeight(b: constRef<string[]>, width: number, height: number, valign: VAlign): string[] {
    if (b.length >= height) { return b.slice(0, height) }
    const free = height - b.length
    let top = 0
    if (valign == "middle") { top = Math.floor(free / 2) }
    if (valign == "bottom") { top = free }
    const spacer = " ".repeat(width)
    const out: string[] = []
    for (let i = 0; i < top; i++) { out.push(spacer) }
    for (let i = 0; i < b.length; i++) { out.push(b[i]) }
    for (let i = 0; i < free - top; i++) { out.push(spacer) }
    return out
}

/** Coloca bloques uno al lado de otro, separados por `gap` columnas. */
export function hstack(blocks: constRef<string[][]>, gap: number = 1, valign: VAlign = "top"): string[] {
    let height = 0
    for (let i = 0; i < blocks.length; i++) {
        if (blocks[i].length > height) { height = blocks[i].length }
    }
    const cols: string[][] = []
    for (let i = 0; i < blocks.length; i++) {
        const w = blockWidth(blocks[i])
        cols.push(padHeight(normalize(blocks[i], w), w, height, valign))
    }
    const sep = " ".repeat(gap)
    const out: string[] = []
    for (let r = 0; r < height; r++) {
        let line = ""
        for (let c = 0; c < cols.length; c++) {
            if (c > 0) { line += sep }
            line += cols[c][r]
        }
        out.push(line)
    }
    return out
}

/** Recorta o rellena el bloque hasta `height` líneas. */
export function fitHeight(b: constRef<string[]>, height: number, valign: VAlign = "top"): string[] {
    if (b.length >= height) { return b.slice(0, height) }
    return padHeight(b, blockWidth(b), height, valign)
}

/** Ajusta el bloque exactamente a `width` x `height`. */
export function fit(b: constRef<string[]>, width: number, height: number, align: Align = "left", valign: VAlign = "top"): string[] {
    const n = Math.min(b.length, height)
    const out: string[] = []
    for (let i = 0; i < n; i++) { out.push(fitWidth(b[i], width, align)) }
    return padHeight(out, width, height, valign)
}

/** Centra el bloque en un área de `width` x `height`. */
export function center(b: constRef<string[]>, width: number, height: number): string[] {
    return fit(normalize(b, blockWidth(b)), width, height, "center", "middle")
}

/** Añade márgenes interiores (arriba, derecha, abajo, izquierda). */
export function pad(b: constRef<string[]>, top: number, right: number, bottom: number, left: number): string[] {
    const width = blockWidth(b)
    const total = width + left + right
    const out: string[] = []
    for (let i = 0; i < top; i++) { out.push(" ".repeat(total)) }
    const l = " ".repeat(left)
    const r = " ".repeat(right)
    for (let i = 0; i < b.length; i++) { out.push(l + fitWidth(b[i], width) + r) }
    for (let i = 0; i < bottom; i++) { out.push(" ".repeat(total)) }
    return out
}

/** Pinta el fondo de todo el bloque. */
export function background(b: constRef<string[]>, bg: string): string[] {
    const out: string[] = []
    for (let i = 0; i < b.length; i++) { out.push(paintBg(b[i], bg)) }
    return out
}

/**
 * Superpone `top` sobre `base` con su esquina en (x, y) (desde 0).
 * Lo que queda fuera de `base` se recorta. Útil para modales y toasts.
 */
export function overlay(base: constRef<string[]>, top: constRef<string[]>, x: number, y: number): string[] {
    const baseW = blockWidth(base)
    const out: string[] = []
    for (let r = 0; r < base.length; r++) {
        const tr = r - y
        if (tr < 0 || tr >= top.length || x >= baseW) {
            out.push(base[r])
            continue
        }
        const line = fitWidth(base[r], baseW)
        const pw = Math.min(visibleWidth(top[tr]), baseW - x)
        out.push(sliceVisible(line, 0, x) + RESET + sliceVisible(top[tr], 0, pw) + RESET + sliceVisible(line, x + pw, baseW))
    }
    return out
}

/**
 * Reparte `total` columnas según pesos (p. ej. [1, 2] → un tercio y dos
 * tercios), descontando `gap` entre columnas. Útil con `hstack`.
 */
export function split(total: number, weights: constRef<number[]>, gap: number = 1): number[] {
    let sum = 0
    for (let i = 0; i < weights.length; i++) { sum = sum + weights[i] }
    const avail = Math.max(0, total - gap * (weights.length - 1))
    const out: number[] = []
    let used = 0
    for (let i = 0; i < weights.length; i++) {
        let w = Math.floor(avail * weights[i] / sum)
        if (i == weights.length - 1) { w = avail - used }
        out.push(w)
        used = used + w
    }
    return out
}

/** Añade al final de `dst` todas las líneas de `src`. */
export function append(dst: ref<string[]>, src: constRef<string[]>): void {
    for (let i = 0; i < src.length; i++) { dst.push(src[i]) }
}

// ── Composición declarativa ────────────────────────────────────────────
//
//   Column({ gap: 1, align: "center" },
//       Text("Título"),
//       Row({ gap: 2 }, Button(...), Button(...)),
//   )
//
// Convención: los componentes (devuelven un bloque string[] y se anidan)
// empiezan por mayúscula; las funciones en minúscula (text, box, vstack…)
// son las primitivas sobre las que se construyen.
//
// Las props van primero y los hijos después, como en React.createElement.

export interface ColumnProps {
    /** Líneas vacías entre hijos (por defecto 0). */
    gap?: number;
    /** Alineación horizontal de los hijos (por defecto "left"). */
    align?: Align;
    /** Ancho de la columna: cada línea se recorta o rellena hasta él. */
    width?: number;
}

/** Apila los hijos en vertical, uno debajo de otro. */
export function Column(props: ColumnProps, ...children: string[][]): string[] {
    return vstack(children, props.gap ?? 0, props.align ?? "left", props.width ?? -1)
}

export interface RowProps {
    /** Columnas vacías entre hijos (por defecto 1). */
    gap?: number;
    /** Alineación vertical de los hijos (por defecto "top"). */
    valign?: VAlign;
}

/** Coloca los hijos en horizontal, uno al lado del otro. */
export function Row(props: RowProps, ...children: string[][]): string[] {
    return hstack(children, props.gap ?? 1, props.valign ?? "top")
}

export interface CenterProps {
    width: number;
    height: number;
}

/** Centra los hijos (apilados en vertical) en un área de width x height. */
export function Center(props: CenterProps, ...children: string[][]): string[] {
    return center(vstack(children), props.width, props.height)
}
