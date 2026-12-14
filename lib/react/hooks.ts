// Núcleo del modo React: hooks, registro de foco y bucle `mount`.
//
// Cada tecla vuelve a llamar al componente raíz entero. Igual que en React,
// los hooks se identifican por su orden de llamada: no los llames dentro de
// un `if` ni de un bucle de longitud variable.
//
// El estado vive en variables de nivel superior porque en el dialecto una
// closure no puede mutar una variable local que sobreviva a la función.
import process from "estatic:process"
import { enterScreen, draw, quit, termWidth, termHeight } from "../app"
import { Key, parseKeys, isKey } from "../keys"

// ── Estado de los hooks (un almacén por tipo, un cursor compartido) ───
let hookKinds: number[] = []      // 0 = número, 1 = texto, 2 = slot de widget
let numValues: number[] = []
let strValues: string[] = []
let hookIndex: number[] = []      // posición dentro del almacén de su tipo
let hookCursor = 0

// ── Elementos enfocables registrados en el render actual ──────────────
let focusHandlers: ((k: Key) => boolean)[] = []
let focusIndex = 0

// ── Atajos de teclado registrados con useKey ──────────────────────────
let keyNames: string[] = []
let keyHandlers: (() => void)[] = []

let needsRender = false
let animating = false
let lastW = 0
let lastH = 0

function nextHook(kind: number): number {
    const slot = hookCursor
    hookCursor = hookCursor + 1
    if (slot >= hookKinds.length) {
        hookKinds.push(kind)
        hookIndex.push(-1)
    }
    return slot
}

/** Pide un nuevo render (lo usan los componentes con estado interno). */
export function requestRender(): void {
    needsRender = true
}

/**
 * Estado numérico. Devuelve el valor de este render y una función para
 * cambiarlo; cambiarlo programa un nuevo render.
 *
 *   const [count, setCount] = useState(0)
 */
export function useState(initial: number): [number, (value: number) => void] {
    const slot = nextHook(0)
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

/** Estado de texto: `const [name, setName] = useText("")`. */
export function useText(initial: string): [string, (value: string) => void] {
    const slot = nextHook(1)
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

/** Estado booleano: `const [on, setOn] = useToggle(false)`. */
export function useToggle(initial: boolean): [boolean, (value: boolean) => void] {
    const [v, setV] = useState(initial ? 1 : 0)
    return [v != 0, (value: boolean) => { setV(value ? 1 : 0) }]
}

/**
 * Identificador estable de la llamada (por orden, como un hook). Los
 * componentes con estado interno lo usan para recuperar su instancia.
 */
export function useSlot(): number {
    return nextHook(2)
}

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
    focusHandlers.push(handler)
    return index == focusIndex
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

/** Termina la aplicación restaurando el terminal. */
export function exit(): void {
    quit()
}

function renderComponent(component: () => string[]): string[] {
    hookCursor = 0
    focusHandlers = []
    keyNames = []
    keyHandlers = []
    animating = false
    const lines = component()
    if (focusHandlers.length > 0 && focusIndex >= focusHandlers.length) {
        focusIndex = focusHandlers.length - 1
    }
    return lines
}

function moveFocus(delta: number): void {
    const n = focusHandlers.length
    if (n == 0) { return }
    focusIndex = (focusIndex + delta + n) % n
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

/**
 * Monta un componente a pantalla completa. Se vuelve a renderizar cuando
 * cambia algún estado, el foco o el tamaño del terminal, y en cada tick
 * si hay animaciones. ctrl+c sale siempre.
 */
export function mount(component: () => string[]): void {
    enterScreen()
    draw(renderComponent(component))
    lastW = termWidth()
    lastH = termHeight()

    process.stdin.on("data", (chunk: string) => {
        const keys = parseKeys(chunk)
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i]
            if (isKey(k, "ctrl+c")) {
                quit()
                return
            }
            dispatch(k)
            // Cada tecla ve los handlers del estado que dejó la anterior.
            if (needsRender && i + 1 < keys.length) {
                renderComponent(component)
            }
            needsRender = false
        }
        draw(renderComponent(component))
    })

    setInterval(() => {
        const resized = termWidth() != lastW || termHeight() != lastH
        if (resized || animating) {
            lastW = termWidth()
            lastH = termHeight()
            draw(renderComponent(component))
        }
    }, 80)
}
