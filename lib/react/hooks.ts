// Núcleo del modo React: componentes con funciones, hooks, foco y `mount`.
//
// Cada tecla vuelve a llamar al componente raíz entero y se arma la pantalla
// completa (`draw` solo reescribe las líneas que cambian).
//
// `component(key, () => Fila(datos))` crea un ámbito propio: los hooks de
// dentro pertenecen a esa instancia (se buscan por su ámbito y su orden),
// sobreviven aunque cambien de posición y se borran al desmontarse. Fuera de
// cualquier `component` los hooks van por orden de llamada y no se borran.
//
// El estado vive en variables de nivel superior porque en el dialecto una
// closure que sobrevive a la función no puede modificar variables locales.
import process from "estatic:process"
import { enterScreen, draw, quit, termWidth, termHeight } from "../app"
import { Key, parseKeys, isKey } from "../keys"

// ── Ámbito actual ─────────────────────────────────────────────────────
let scopePath = ""                // "" = raíz
let keeping = false               // dentro de keepAlive: no se desmonta
let hookCursor = 0
let focusCursor = 0
let childCursor = 0

// ── Hooks: identificador → número de instancia ────────────────────────
let hookMap: Map<string, number> = new Map<string, number>()
let hookIndex: number[] = []      // por instancia: posición en su almacén, o -1
let scopedIds: string[] = []      // hooks creados dentro de un component()
let seen: Map<string, number> = new Map<string, number>()
let seenScopes: Map<string, number> = new Map<string, number>()

// ── Almacenes de estado, uno por tipo ─────────────────────────────────
let numValues: number[] = []
let strValues: string[] = []
let boolValues: boolean[] = []
let numLists: number[][] = []
let strLists: string[][] = []

// ── Efectos ───────────────────────────────────────────────────────────
let effectDeps: string[] = []
let pendingEffects: (() => void)[] = []
let unmountIds: string[] = []
let unmountFns: (() => void)[] = []

// ── Contexto ──────────────────────────────────────────────────────────
let ctxNames: string[] = []
let ctxValues: string[] = []

// ── Elementos enfocables del render actual ────────────────────────────
let focusHandlers: ((k: Key) => boolean)[] = []
let focusIds: string[] = []
let focusIndex = 0
let focusedId = ""

// ── Atajos de teclado registrados con useKey ──────────────────────────
let keyNames: string[] = []
let keyHandlers: (() => void)[] = []

let needsRender = false
let animating = false
let lastW = 0
let lastH = 0

/** Número de instancia del siguiente hook del ámbito actual. */
function nextHook(kind: string): number {
    const id = scopePath + "#" + numberToString(hookCursor) + kind
    hookCursor = hookCursor + 1
    seen.set(id, 1)
    const found = hookMap.get(id)
    if (found !== undefined) { return found }
    const slot = hookIndex.length
    hookIndex.push(-1)
    hookMap.set(id, slot)
    if (scopePath != "" && !keeping) { scopedIds.push(id) }
    return slot
}

/** Pide un nuevo render. */
export function requestRender(): void {
    needsRender = true
}

// ═══ Componentes ════════════════════════════════════════════════════════

// Los componentes se llaman a través de este array, no directamente: con
// componentes anidados que guardan callbacks, etsc no sabe analizar la
// recursión de una llamada directa (error E4104).
let pendingBlocks: (() => string[])[] = []

function callBlock(render: () => string[]): string[] {
    pendingBlocks.push(render)
    const lines = pendingBlocks[pendingBlocks.length - 1]()
    pendingBlocks.pop()
    return lines
}

function runScoped(segment: string, render: () => string[]): string[] {
    const parent = scopePath
    const parentHooks = hookCursor
    const parentFocus = focusCursor
    const parentChildren = childCursor
    let path = parent + "/" + segment
    // Dos hermanos con la misma key no deben compartir estado.
    let n = 2
    while (seenScopes.has(path)) {
        path = parent + "/" + segment + "~" + numberToString(n)
        n = n + 1
    }
    seenScopes.set(path, 1)
    scopePath = path
    hookCursor = 0
    focusCursor = 0
    childCursor = 0
    const lines = callBlock(render)
    scopePath = parent
    hookCursor = parentHooks
    focusCursor = parentFocus
    childCursor = parentChildren
    return lines
}

/**
 * Renderiza un componente con estado propio, identificado por `key`:
 *
 *   component(tarea.id, () => FilaTarea(tarea.titulo))
 *
 * Usa una key estable (un id, no la posición) en listas y en componentes
 * que aparecen y desaparecen.
 */
export function component(key: string, render: () => string[]): string[] {
    return runScoped(numberToString(key.length) + ":" + key, render)
}

/**
 * Como `component`, pero su estado se conserva aunque deje de pintarse (p. ej.
 * la selección de una tabla en una pestaña oculta).
 */
export function keepAlive(key: string, render: () => string[]): string[] {
    const before = keeping
    keeping = true
    const lines = runScoped(numberToString(key.length) + ":" + key, render)
    keeping = before
    return lines
}

/** Igual, identificado por su posición entre los hermanos sin key. */
export function component(render: () => string[]): string[] {
    const n = childCursor
    childCursor = childCursor + 1
    return runScoped("?" + numberToString(n), render)
}

// ═══ Estado ═════════════════════════════════════════════════════════════

/**
 * Estado de un componente. Devuelve el valor de este render y una función
 * para cambiarlo. Vale para number, string, boolean, number[] y string[]
 * (para otros tipos, usa un store: `createStore`).
 *
 *   const [count, setCount] = useState(0)
 */
export function useState(initial: number): [number, (value: number) => void] {
    const slot = nextHook("n")
    if (hookIndex[slot] < 0) {
        numValues.push(initial)
        hookIndex[slot] = numValues.length - 1
    }
    const i = hookIndex[slot]
    return [numValues[i], (value: number) => {
        if (numValues[i] != value) {
            numValues[i] = value
            needsRender = true
        }
    }]
}

export function useState(initial: string): [string, (value: string) => void] {
    const slot = nextHook("s")
    if (hookIndex[slot] < 0) {
        strValues.push(initial)
        hookIndex[slot] = strValues.length - 1
    }
    const i = hookIndex[slot]
    return [strValues[i], (value: string) => {
        if (strValues[i] != value) {
            strValues[i] = value
            needsRender = true
        }
    }]
}

export function useState(initial: boolean): [boolean, (value: boolean) => void] {
    const slot = nextHook("b")
    if (hookIndex[slot] < 0) {
        boolValues.push(initial)
        hookIndex[slot] = boolValues.length - 1
    }
    const i = hookIndex[slot]
    return [boolValues[i], (value: boolean) => {
        if (boolValues[i] != value) {
            boolValues[i] = value
            needsRender = true
        }
    }]
}

export function useState(initial: number[]): [number[], (value: number[]) => void] {
    const slot = nextHook("N")
    if (hookIndex[slot] < 0) {
        numLists.push(initial)
        hookIndex[slot] = numLists.length - 1
    }
    const i = hookIndex[slot]
    return [numLists[i], (value: number[]) => {
        numLists[i] = value
        needsRender = true
    }]
}

export function useState(initial: string[]): [string[], (value: string[]) => void] {
    const slot = nextHook("S")
    if (hookIndex[slot] < 0) {
        strLists.push(initial)
        hookIndex[slot] = strLists.length - 1
    }
    const i = hookIndex[slot]
    return [strLists[i], (value: string[]) => {
        strLists[i] = value
        needsRender = true
    }]
}

/** Estado de texto (equivale a `useState("")`). */
export function useText(initial: string): [string, (value: string) => void] {
    return useState(initial)
}

/** Estado booleano (equivale a `useState(false)`). */
export function useToggle(initial: boolean): [boolean, (value: boolean) => void] {
    return useState(initial)
}

/**
 * Número estable de esta instancia (por ámbito y orden, como un hook). Sirve
 * para guardar en arrays propios estado de tipos que `useState` no cubre.
 */
export function useSlot(): number {
    return nextHook("i")
}

// ═══ Efectos ════════════════════════════════════════════════════════════

/**
 * Ejecuta `effect` después de pintar, la primera vez y cada vez que cambie
 * algún valor de `deps`. Con `[]`, solo al montar.
 */
export function useEffect(effect: () => void, deps: string[]): void {
    const slot = nextHook("e")
    let joined = "#"
    for (let i = 0; i < deps.length; i++) { joined += numberToString(deps[i].length) + ":" + deps[i] }
    if (hookIndex[slot] < 0) {
        effectDeps.push("")
        hookIndex[slot] = effectDeps.length - 1
    }
    const i = hookIndex[slot]
    if (effectDeps[i] != joined) {
        effectDeps[i] = joined
        pendingEffects.push(effect)
    }
}

/** Ejecuta `cleanup` cuando el componente se desmonta (o al salir). */
export function useUnmount(cleanup: () => void): void {
    const slot = nextHook("u")
    if (hookIndex[slot] < 0) {
        unmountIds.push(scopePath + "#" + numberToString(hookCursor - 1) + "u")
        unmountFns.push(cleanup)
        hookIndex[slot] = unmountFns.length - 1
    } else {
        unmountFns[hookIndex[slot]] = cleanup
    }
}

// Borra los hooks de los componentes que no han salido en este render.
function unmountUnseen(): void {
    let alive: string[] = []
    let gone: Map<string, number> = new Map<string, number>()
    for (let i = 0; i < scopedIds.length; i++) {
        const id = scopedIds[i]
        if (seen.has(id)) {
            alive.push(id)
        } else {
            gone.set(id, 1)
            hookMap.delete(id)
        }
    }
    scopedIds = alive
    for (let i = 0; i < unmountIds.length; i++) {
        if (gone.has(unmountIds[i])) {
            unmountIds[i] = ""
            unmountFns[i]()
            needsRender = true
        }
    }
}

// ═══ Contexto ═══════════════════════════════════════════════════════════

/**
 * Da un valor a todo lo que se renderice dentro de `render`, sin pasarlo
 * por props:
 *
 *   provide("usuario", "ana", () => Cabecera())     // dentro: useContext("usuario", "")
 */
export function provide(name: string, value: string, render: () => string[]): string[] {
    ctxNames.push(name)
    ctxValues.push(value)
    const lines = callBlock(render)
    ctxNames.pop()
    ctxValues.pop()
    return lines
}

/** El valor de `name` del `provide` más cercano, o `fallback`. */
export function useContext(name: string, fallback: string): string {
    for (let i = ctxNames.length - 1; i >= 0; i--) {
        if (ctxNames[i] == name) { return ctxValues[i] }
    }
    return fallback
}

/** Fija el ancho disponible para lo que se renderice dentro. */
export function withWidth(width: number, render: () => string[]): string[] {
    return provide("@width", numberToString(width), render)
}

/** Ancho disponible: el del `withWidth` más cercano o el del terminal. */
export function useWidth(): number {
    for (let i = ctxNames.length - 1; i >= 0; i--) {
        if (ctxNames[i] == "@width") { return stringWidth(ctxValues[i]) }
    }
    return termWidth()
}

// Inverso de numberToString para anchos (enteros no negativos).
function stringWidth(s: string): number {
    let n = 0
    for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i)
        if (c < 48 || c > 57) { break }
        n = n * 10 + (c - 48)
    }
    return n
}

// ═══ Teclado y foco ═════════════════════════════════════════════════════

/** Ejecuta `handler` cuando se pulsa `key` (formato de `isKey`: "q", "ctrl+r", "up"…). */
export function useKey(key: string, handler: () => void): void {
    keyNames.push(key)
    keyHandlers.push(handler)
}

/**
 * Registra un elemento enfocable. `handler` recibe las teclas cuando tiene
 * el foco y devuelve true si las consumió. Devuelve si tiene el foco ahora.
 */
export function useFocus(handler: (k: Key) => boolean): boolean {
    const index = focusHandlers.length
    const id = scopePath + "@" + numberToString(focusCursor)
    focusCursor = focusCursor + 1
    focusHandlers.push(handler)
    focusIds.push(id)
    if (focusedId == "") { return index == focusIndex }
    return id == focusedId
}

/**
 * Devuelve el foco al primer elemento enfocable en el siguiente render. Útil
 * al abrir o cerrar un diálogo o un buscador.
 */
export function resetFocus(): void {
    focusedId = ""
    focusIndex = 0
    needsRender = true
}

/** Mientras algún componente la llame, la pantalla se repinta cada tick (spinners). */
export function useAnimation(): number {
    animating = true
    return Date.now()
}

/** Tamaño actual del terminal: [columnas, filas]. */
export function useTerminalSize(): [number, number] {
    return [termWidth(), termHeight()]
}

// ═══ Render ═════════════════════════════════════════════════════════════

function renderPass(app: () => string[]): string[] {
    scopePath = ""
    hookCursor = 0
    focusCursor = 0
    childCursor = 0
    seen = new Map<string, number>()
    seenScopes = new Map<string, number>()
    focusHandlers = []
    focusIds = []
    keyNames = []
    keyHandlers = []
    animating = false
    return app()
}

// El foco sigue al elemento aunque cambie de posición; si ha desaparecido,
// pasa al que ocupa su sitio. Devuelve true si hay que volver a pintar.
function settleFocus(): boolean {
    const n = focusIds.length
    if (n == 0) { return false }
    for (let i = 0; i < n; i++) {
        if (focusIds[i] == focusedId) {
            focusIndex = i
            return false
        }
    }
    const lost = focusedId != ""
    if (focusIndex >= n) { focusIndex = n - 1 }
    focusedId = focusIds[focusIndex]
    return lost
}

function noPaint(lines: string[]): void {}

/**
 * Renderiza (con desmontajes y efectos) y devuelve las líneas, sin tocar el
 * terminal. Sirve para probar componentes. `paint` recibe cada frame antes de
 * ejecutar sus efectos, y también el último.
 */
export function renderOnce(app: () => string[], paint: (lines: string[]) => void): string[] {
    let lines: string[] = []
    // Tope de repeticiones por si un efecto cambia el estado sin parar.
    for (let pass = 0; pass < 10; pass++) {
        needsRender = false
        lines = renderPass(app)
        unmountUnseen()
        if (settleFocus()) { needsRender = true }
        const effects = pendingEffects.length
        if (effects > 0) {
            // Primero se ve el frame y después corre el efecto, para que una
            // carga lenta deje en pantalla su "Cargando…".
            paint(lines)
            for (let i = 0; i < effects; i++) { pendingEffects[i]() }
            pendingEffects = []
        }
        if (!needsRender) {
            if (effects == 0) { paint(lines) }
            break
        }
    }
    return lines
}

export function renderOnce(app: () => string[]): string[] {
    return renderOnce(app, noPaint)
}

function moveFocus(delta: number): void {
    const n = focusHandlers.length
    if (n == 0) { return }
    focusIndex = (focusIndex + delta + n) % n
    focusedId = focusIds[focusIndex]
    needsRender = true
}

// Prioridad: tab mueve el foco; después el elemento enfocado; después los
// atajos de useKey; y por último las flechas mueven el foco.
function dispatch(k: Key): void {
    if (k.name == "tab") {
        moveFocus(k.shift ? -1 : 1)
        return
    }
    if (focusIndex < focusHandlers.length) {
        if (focusHandlers[focusIndex](k)) {
            needsRender = true
            return
        }
    }
    for (let i = 0; i < keyNames.length; i++) {
        if (isKey(k, keyNames[i])) {
            keyHandlers[i]()
            return
        }
    }
    if (k.name == "left" || k.name == "up") { moveFocus(-1); return }
    if (k.name == "right" || k.name == "down") { moveFocus(1) }
}

/** Termina la aplicación: ejecuta los useUnmount y restaura el terminal. */
export function exit(): void {
    for (let i = 0; i < unmountIds.length; i++) {
        if (unmountIds[i] != "") {
            unmountIds[i] = ""
            unmountFns[i]()
        }
    }
    quit()
}

/**
 * Procesa la entrada del teclado (tal como llega de stdin) y vuelve a
 * renderizar. Cada tecla ve los handlers del estado que dejó la anterior.
 */
export function sendInput(app: () => string[], chunk: string, paint: (lines: string[]) => void): string[] {
    const keys = parseKeys(chunk)
    let lines: string[] = []
    for (let i = 0; i < keys.length; i++) {
        const k = keys[i]
        if (isKey(k, "ctrl+c")) {
            exit()
            return lines
        }
        dispatch(k)
        lines = renderOnce(app, paint)
    }
    return lines
}

export function sendInput(app: () => string[], chunk: string): string[] {
    return sendInput(app, chunk, noPaint)
}

/**
 * Monta un componente a pantalla completa. Se vuelve a renderizar con cada
 * tecla, cuando cambia algún estado o el tamaño del terminal, y en cada
 * tick si hay animaciones. ctrl+c sale siempre.
 */
export function mount(app: () => string[]): void {
    enterScreen()
    const paint = (lines: string[]) => { draw(lines) }
    renderOnce(app, paint)
    lastW = termWidth()
    lastH = termHeight()

    process.stdin.on("data", (chunk: string) => {
        sendInput(app, chunk, paint)
    })

    setInterval(() => {
        const resized = termWidth() != lastW || termHeight() != lastH
        if (resized || animating || needsRender) {
            lastW = termWidth()
            lastH = termHeight()
            renderOnce(app, paint)
        }
    }, 80)
}
