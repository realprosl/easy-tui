// El árbol de vistas: lo que devuelve un componente.
//
// Cada vista guarda sus líneas ya pintadas. Al cambiar algo se marca esa vista
// y sus antepasados, y `paint` solo rehace esas; el resto se reutiliza.
//
// Invariante: tras `paint`, todas las líneas de una vista miden `width`
// columnas. Así los contenedores colocan a sus hijos sin volver a medirlos.
import { callWith } from "./call"
import { visibleWidth, fitWidth, RESET } from "../ansi"

/** Texto: lo pinta `paint` directamente. */
const TEXT = 0
/** Contenedor: pinta con su función `draw`. */
const HOST = 1
/** Componente: transparente, es lo que haya devuelto. */
const COMPONENT = 2

export class ViewNode {
    kind: number
    children: rc<ViewNode>[]
    up: weak<ViewNode>[] = []
    lines: string[] = []
    width: number = 0
    dirty: boolean = true
    draw: (self: rc<ViewNode>) => void
    /** Instancia del componente (COMPONENT), o -1. */
    instance: number = -1
    /** Hay algún componente debajo: puede tener foco o atajos. */
    interactive: boolean = false
    /** El foco y los atajos no salen de aquí (diálogos). */
    trap: boolean = false
    /** Dónde la coloca `Layers`: "center", "top" o "bottom-right". */
    anchor: string = "center"
    /** `Layers` atenúa lo que queda detrás. */
    dims: boolean = false
    text: string = ""
    /** Secuencias de estilo del texto. */
    style: string = ""
    /** El texto no fija color: usa el que le dé su contenedor. */
    inherits: boolean = false
    /** Color heredado con el que se pintó. */
    inherited: string = ""
    /** Color que este contenedor da a los textos de dentro ("" = el suyo). */
    gives: string = ""

    constructor(kind: number, children: constRef<rc<ViewNode>[]>, draw: (self: rc<ViewNode>) => void) {
        this.kind = kind
        this.children = children
        this.draw = draw
    }
}

/** Lo que devuelve un componente y reciben como hijos los contenedores. */
export type View = rc<ViewNode>

const none: View[] = []
function drawNothing(self: rc<ViewNode>): void {}

/** Pone `children` como hijos de `parent`. */
export function adopt(parent: View): void {
    let p: View = parent
    p.interactive = p.kind == COMPONENT
    for (let i = 0; i < p.children.length; i++) {
        let c: View = p.children[i]
        const w: weak<ViewNode> = p
        c.up = [w]
        if (c.interactive) { p.interactive = true }
    }
}

/**
 * Vista con pintado propio, para componentes que no salen de componer otros.
 * `draw` deja en `self.lines` el resultado y en `self.width` su ancho; los hijos
 * ya están pintados (`painted(self.children[i])`).
 */
export function host(children: constRef<View[]>, draw: (self: rc<ViewNode>) => void): View {
    const n: View = new ViewNode(HOST, children, draw)
    adopt(n)
    return n
}

export function textView(value: string, style: string, inherits: boolean): View {
    let n: View = new ViewNode(TEXT, none, drawNothing)
    n.text = value
    n.style = style
    n.inherits = inherits
    return n
}

export function componentView(instance: number): View {
    let n: View = new ViewNode(COMPONENT, none, drawNothing)
    n.instance = instance
    n.interactive = true
    return n
}

/** La vista que tiene las líneas: salta los componentes. */
export function painted(v: View): View {
    let n: View = v
    while (n.kind == COMPONENT && n.children.length > 0) { n = n.children[0] }
    return n
}

/** Marca la vista y sus antepasados para repintar. */
export function invalidate(v: View): void {
    let n: View = v
    n.dirty = true
    while (n.up.length > 0) {
        const p = n.up[0].deref()
        if (p === undefined) { return }
        n = p
        if (n.dirty) { return }
        n.dirty = true
    }
}

function paintText(v: View): void {
    let n: View = v
    const style = n.inherits ? n.style + n.inherited : n.style
    if (n.text == "") {
        n.lines = [""]
        n.width = 0
        return
    }
    if (!n.text.includes("\n")) {
        n.lines = [style + n.text + RESET]
        n.width = visibleWidth(n.text)
        return
    }
    const parts = n.text.split("\n")
    let w = 0
    for (let i = 0; i < parts.length; i++) { w = Math.max(w, visibleWidth(parts[i])) }
    let out: string[] = []
    for (let i = 0; i < parts.length; i++) { out.push(style + fitWidth(parts[i], w) + RESET) }
    n.lines = out
    n.width = w
}

/** Pinta lo que haya cambiado debajo de `v`. */
export function paint(v: View, inherited: string): void {
    let n: View = v
    if (n.inherited != inherited) {
        n.inherited = inherited
        n.dirty = true
    }
    if (!n.dirty) { return }
    n.dirty = false
    if (n.kind == TEXT) {
        paintText(n)
        return
    }
    const color = n.gives == "" ? inherited : n.gives
    for (let i = 0; i < n.children.length; i++) { paint(n.children[i], color) }
    if (n.kind == HOST) { callWith<View>(n.draw, n) }
}
