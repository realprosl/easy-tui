// Arranque: montar un componente en el terminal, o en memoria para probarlo.
import process from "estatic:process"
import { parseKeys, isKey } from "../keys"
import { Theme, replaceTheme } from "../theme"
import { callVoid } from "./call"
import { noop, onWake, runEffects } from "./signal"
import { View, paint, painted } from "./view"
import { Instance, mountRoot, unmountRoot, refreshRoot, updateStale, runPendingEffects, dispatchKey, tickAnimations } from "./component"
import { enterScreen, leaveScreen, draw, pollSize } from "./screen"

// La raíz montada (una como mucho).
let roots: rc<Instance>[] = []
let onFrame: () => void = noop
let updating = false
let scheduled = false

function update(): void {
    if (roots.length == 0 || updating) { return }
    updating = true
    const root = roots[0]
    // Tope por si un efecto cambia el estado sin parar.
    for (let pass = 0; pass < 10; pass++) {
        updateStale(root)
        paint(root.view, "")
        // Primero se ve el frame y después corren los efectos, para que una
        // carga lenta deje en pantalla su "Cargando…".
        callVoid(onFrame)
        const some = runPendingEffects()
        if (!runEffects() && !some) { break }
    }
    updating = false
}

function frameLines(): string[] {
    if (roots.length == 0) { return [] }
    return painted(roots[0].view).lines
}

function start(app: () => View, frame: () => void): void {
    if (roots.length > 0) { unmountRoot(roots[0]) }
    onFrame = frame
    roots = [mountRoot(app)]
    update()
}

/** Cambia el tema y repinta toda la aplicación. */
export function setTheme(theme: Theme): void {
    replaceTheme(theme)
    if (roots.length > 0) { refreshRoot(roots[0]) }
}

/** Termina la aplicación: desmonta todo, restaura el terminal y sale. */
export function exit(code: number = 0): void {
    if (roots.length > 0) { unmountRoot(roots[0]) }
    roots = []
    leaveScreen()
    stopLoop()
    // stopLoop no cierra el proceso mientras viven stdin y el intervalo.
    process.exit(code)
}

// Cada tecla ve los handlers del estado que dejó la anterior.
function handleInput(chunk: string): void {
    const keys = parseKeys(chunk)
    for (let i = 0; i < keys.length; i++) {
        if (isKey(keys[i], "ctrl+c")) {
            exit()
            return
        }
        dispatchKey(keys[i])
        update()
    }
}

/**
 * Monta un componente a pantalla completa. Se actualiza cuando cambia alguna
 * señal, con el tamaño del terminal y mientras haya animaciones. ctrl+c sale
 * siempre.
 */
export function mount(app: () => View): void {
    enterScreen()
    // Cambios hechos fuera de una tecla (timers, red…): se agrupan y se pintan
    // en la siguiente vuelta del bucle de eventos.
    onWake(() => {
        if (scheduled || updating) { return }
        scheduled = true
        setTimeout(() => {
            scheduled = false
            update()
        }, 0)
    })

    start(app, () => { draw(roots[0].view) })

    process.stdin.on("data", (chunk: string) => { handleInput(chunk) })

    setInterval(() => {
        if (pollSize()) { update() }
        tickAnimations()
    }, 80)
}

// ── Sin terminal ────────────────────────────────────────────────────────

/**
 * Monta `app` en memoria (desmonta lo anterior) y devuelve sus líneas. Sirve
 * para imprimir una vista suelta y para probar componentes; sigue con
 * `sendInput` y `flush`.
 */
export function render(app: () => View): string[] {
    start(app, noop)
    return frameLines()
}

/** Igual; `onPaint` recibe cada frame antes de que corran sus efectos. */
export function render(app: () => View, onPaint: (lines: string[]) => void): string[] {
    start(app, () => { onPaint(frameLines()) })
    return frameLines()
}

/** Simula teclas (tal como llegan de stdin) y devuelve las líneas. */
export function sendInput(chunk: string): string[] {
    handleInput(chunk)
    return frameLines()
}

/** Aplica los cambios pendientes y devuelve las líneas. */
export function flush(): string[] {
    update()
    return frameLines()
}
