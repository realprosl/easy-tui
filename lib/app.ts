// Sesión interactiva: pantalla alternativa, modo raw, bucle de eventos y
// repintado incremental (solo se reescriben las líneas que cambian).
import process from "estatic:process"
import child_process from "estatic:child_process"
import terminal from "estatic:terminal"
import { ALT_SCREEN_ON, ALT_SCREEN_OFF, HIDE_CURSOR, SHOW_CURSOR, CLEAR_SCREEN, HOME, RESET, moveTo } from "./ansi"
import { normalize, fitHeight } from "./layout"
import { Key, parseKeys, isKey } from "./keys"

/**
 * Lo que `run` necesita de una aplicación. Se cumple estructuralmente:
 * basta con una clase que tenga estos tres métodos.
 */
export interface Component {
    /** Devuelve la pantalla completa: hasta `height` líneas de `width` columnas. */
    view(width: number, height: number): string[]
    /** Procesa una tecla. Devuelve false para terminar la aplicación. */
    update(key: Key): boolean
    /** Llamado cada `tickMs`. Devuelve true si hay que repintar (animaciones). */
    tick(now: number): boolean
}

export interface RunOptions {
    /** Intervalo de tick en ms (spinners, toasts, relojes). */
    tickMs?: number;
    /** ctrl+c termina siempre (por defecto true). */
    ctrlCQuits?: boolean;
}

let savedStty = ""
let prevFrame: string[] = []
let prevW = 0
let prevH = 0
let running = false

/** Columnas del terminal (80 si no es un TTY). */
export function termWidth(): number {
    const w = terminal.columns()
    return w > 0 ? w : 80
}

/** Filas del terminal (24 si no es un TTY). */
export function termHeight(): number {
    const h = terminal.rows()
    return h > 0 ? h : 24
}

/** Entra en modo TUI: pantalla alternativa, cursor oculto, teclado raw. */
export function enterScreen(): void {
    const saved = child_process.execSync("stty -g < /dev/tty")
    savedStty = saved.isOk() ? saved.value().trim() : ""
    child_process.execSync("stty raw -echo < /dev/tty")
    terminal.write(ALT_SCREEN_ON + HIDE_CURSOR + CLEAR_SCREEN + HOME)
    terminal.flush()
    prevFrame = []
    running = true
}

/** Restaura el terminal tal como estaba. */
export function leaveScreen(): void {
    if (!running) { return }
    running = false
    terminal.write(RESET + SHOW_CURSOR + ALT_SCREEN_OFF)
    terminal.flush()
    if (savedStty != "") {
        child_process.execSync("stty " + savedStty + " < /dev/tty")
    } else {
        child_process.execSync("stty sane < /dev/tty")
    }
}

/** Pinta un frame reescribiendo solo las líneas distintas al anterior. */
export function draw(lines: string[]): void {
    const w = termWidth()
    const h = termHeight()
    const frame = fitHeight(normalize(lines, w), h)
    let out = ""
    if (w != prevW || h != prevH) {
        out = CLEAR_SCREEN
        prevFrame = []
        prevW = w
        prevH = h
    }
    for (let r = 0; r < frame.length; r++) {
        if (r < prevFrame.length && prevFrame[r] == frame[r]) { continue }
        out = out + moveTo(r + 1, 1) + RESET + frame[r] + RESET
    }
    prevFrame = frame
    if (out != "") {
        terminal.write(out)
        terminal.flush()
    }
}

/** Fuerza un repintado completo en el siguiente `draw`. */
export function invalidate(): void {
    prevFrame = []
}

/**
 * Restaura el terminal y termina el programa. Se sale con `process.exit`
 * porque `stopLoop()` no cierra el proceso mientras siguen vivos el
 * lector de stdin y el intervalo de ticks.
 */
export function quit(code: number = 0): void {
    leaveScreen()
    stopLoop()
    process.exit(code)
}

/**
 * Ejecuta una aplicación a pantalla completa hasta que `update` devuelva
 * false (o ctrl+c). `app` debe ser `rc<T>` para que teclado y timer
 * compartan el mismo estado:
 *
 *   const app: rc<MiApp> = new MiApp()
 *   run(app)
 */
export function run<T extends Component>(app: rc<T>, options: RunOptions = {}): void {
    const tickMs = options.tickMs ?? 80
    const ctrlCQuits = options.ctrlCQuits ?? true
    enterScreen()
    draw(app.view(termWidth(), termHeight()))

    process.stdin.on("data", (chunk: string) => {
        if (!running) { return }
        const keys = parseKeys(chunk)
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i]
            if (ctrlCQuits && isKey(k, "ctrl+c")) {
                quit()
                return
            }
            if (!app.update(k)) {
                quit()
                return
            }
        }
        draw(app.view(termWidth(), termHeight()))
    })

    setInterval(() => {
        if (!running) { return }
        const resized = termWidth() != prevW || termHeight() != prevH
        if (app.tick(Date.now()) || resized) {
            draw(app.view(termWidth(), termHeight()))
        }
    }, tickMs)
}
