// El terminal: pantalla alternativa, modo raw, tamaño y volcado incremental
// (solo se escriben las líneas que cambian).
import child_process from "estatic:child_process"
import terminal from "estatic:terminal"
import { ALT_SCREEN_ON, ALT_SCREEN_OFF, PASTE_ON, PASTE_OFF, HIDE_CURSOR, SHOW_CURSOR, CLEAR_SCREEN, HOME, RESET, moveTo, fitWidth } from "../ansi"
import { Signal, signal } from "./signal"
import { View, painted } from "./view"

let savedStty = ""
let active = false
let previous: string[] = []
let rows = 0                       // filas escritas con contenido
let drawnWidth = -1

function columnsNow(): number {
    const w = terminal.columns()
    return w > 0 ? w : 80
}

function rowsNow(): number {
    const h = terminal.rows()
    return h > 0 ? h : 24
}

const columnsSignal = signal<number>(columnsNow())
const rowsSignal = signal<number>(rowsNow())

/** Columnas del terminal (80 si no es un TTY). Suscribe a quien lo lee. */
export function termWidth(): number { return columnsSignal.get() }

/** Filas del terminal (24 si no es un TTY). Suscribe a quien lo lee. */
export function termHeight(): number { return rowsSignal.get() }

/** Tamaño del terminal: [columnas, filas]. El componente se repite si cambia. */
export function useTerminalSize(): [number, number] {
    return [columnsSignal.get(), rowsSignal.get()]
}

/** Comprueba si ha cambiado el tamaño del terminal. */
export function pollSize(): boolean {
    const w = columnsNow()
    const h = rowsNow()
    if (w == columnsSignal.peek() && h == rowsSignal.peek()) { return false }
    columnsSignal.set(w)
    rowsSignal.set(h)
    return true
}

/** Pantalla alternativa, cursor oculto y teclado raw. */
export function enterScreen(): void {
    const saved = child_process.execSync("stty -g < /dev/tty")
    savedStty = saved.isOk() ? saved.value().trim() : ""
    child_process.execSync("stty raw -echo < /dev/tty")
    terminal.write(ALT_SCREEN_ON + PASTE_ON + HIDE_CURSOR + CLEAR_SCREEN + HOME)
    terminal.flush()
    previous = []
    active = true
}

/** Restaura el terminal tal como estaba. */
export function leaveScreen(): void {
    if (!active) { return }
    active = false
    terminal.write(RESET + PASTE_OFF + SHOW_CURSOR + ALT_SCREEN_OFF)
    terminal.flush()
    if (savedStty != "") {
        child_process.execSync("stty " + savedStty + " < /dev/tty")
    } else {
        child_process.execSync("stty sane < /dev/tty")
    }
}

/** Escribe las líneas de `root` que no son las que ya hay en pantalla. */
export function draw(root: View): void {
    const view = painted(root)
    const w = columnsSignal.peek()
    const h = rowsSignal.peek()
    let out = ""
    if (w != drawnWidth || h != rows) {
        out = CLEAR_SCREEN
        previous = []
        drawnWidth = w
        rows = h
    }
    for (let r = 0; r < h; r++) {
        const has = r < view.lines.length
        if (r < previous.length) {
            if (has ? previous[r] == view.lines[r] : previous[r] == "") { continue }
        }
        const line = has ? view.lines[r] : ""
        out += moveTo(r + 1, 1) + RESET + fitWidth(line, w) + RESET
        if (r < previous.length) { previous[r] = line } else { previous.push(line) }
    }
    if (out != "") {
        terminal.write(out)
        terminal.flush()
    }
}
