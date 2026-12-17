// Pruebas de componentes, hooks y store sin terminal (renderOnce / sendInput).
import { component, keepAlive, resetFocus, Table, TableColumn, useState, useEffect, useUnmount, useContext, provide, renderOnce, sendInput, createStore, getState, updateState, resetState, subscribe, Text, Button, Column, List } from "easy-tui/react"
import { stripAnsi, fitWidth } from "easy-tui/tui"
import process from "estatic:process"
import { App } from "../examples/todo/app"

let failures = 0
let log: string[] = []

function screen(lines: constRef<string[]>): string {
    let out = ""
    for (let i = 0; i < lines.length; i++) { out += stripAnsi(lines[i]) + "\n" }
    return out
}

function check(name: string, ok: boolean): void {
    if (ok) { print("ok   " + name) } else { print("FAIL " + name); failures = failures + 1 }
}

function joined(): string { return log.join(",") }

// ── Estado por instancia y montaje/desmontaje ───────────────────────────
let order: string[] = ["a", "b", "c"]

function Cell(name: string): string[] {
    const [n, setN] = useState(0)
    useEffect(() => { log.push("mount " + name) }, [])
    useUnmount(() => { log.push("unmount " + name) })
    return Button({ label: name + "=" + numberToString(n), onPress: () => { setN(n + 1) } })
}

function Cells(): string[] {
    let rows: string[][] = []
    for (let i = 0; i < order.length; i++) {
        const name = order[i]
        rows.push(component(name, () => Cell(name)))
    }
    return Column({}, ...rows)
}

function testInstances(): void {
    renderOnce(Cells)
    check("efectos al montar", joined() == "mount a,mount b,mount c")
    sendInput(Cells, "\t")
    let s = screen(sendInput(Cells, "\r"))
    check("solo cambia la instancia enfocada", s.includes("a=0") && s.includes("b=1") && s.includes("c=0"))
    order = ["c", "b", "a"]
    s = screen(renderOnce(Cells))
    check("el estado sigue a la key al reordenar", s.includes("b=1") && s.includes("a=0"))
    s = screen(sendInput(Cells, "\r"))
    check("el foco sigue a la key", s.includes("b=2"))
    log = []
    order = ["c", "a"]
    renderOnce(Cells)
    check("useUnmount al desaparecer", joined() == "unmount b")
    log = []
    order = ["c", "b", "a"]
    s = screen(renderOnce(Cells))
    check("al volver a montar empieza de cero", s.includes("b=0") && joined() == "mount b")
}

// ── Widgets con estado dentro de componentes ────────────────────────────
let show = true

function Picker(): string[] {
    const items: string[] = ["uno", "dos", "tres"]
    return List({ items: items, width: 20, height: 3, onActivate: (i: number) => { log.push("activado " + numberToString(i)) } })
}

function Screen(): string[] {
    if (show) { return component("picker", () => Picker()) }
    return Text("oculto")
}

function testWidgets(): void {
    renderOnce(Screen)
    log = []
    sendInput(Screen, "\x1b[B")
    sendInput(Screen, "\r")
    check("la lista guarda su selección", joined() == "activado 1")
    show = false
    renderOnce(Screen)
    show = true
    renderOnce(Screen)
    log = []
    sendInput(Screen, "\r")
    check("la lista se reinicia al remontar", joined() == "activado 0")
}

// ── Contexto y store ────────────────────────────────────────────────────
function Who(): string[] { return Text(useContext("user", "nadie")) }

function Ctx(): string[] {
    return Column({}, provide("user", "ana", () => Who()), Who())
}

const counter = createStore<number>(0)

function testContextAndStore(): void {
    const s = screen(renderOnce(Ctx))
    check("contexto dentro y fuera de provide", s.includes("ana") && s.includes("nadie"))
    log = []
    subscribe(counter, (n: number) => { log.push(numberToString(n)) })
    updateState(counter, (n: number): number => { return n + 1 })
    updateState(counter, (n: number): number => { return n + 1 })
    check("store: update y subscribe", getState(counter) == 2 && joined() == "1,2")
    resetState(counter)
    check("store: reset", getState(counter) == 0)
}

// ── Ejemplo de tareas de principio a fin ────────────────────────────────
function testTodo(): void {
    renderOnce(App)
    sendInput(App, "pan")
    sendInput(App, "\r")
    sendInput(App, "leche")
    let s = screen(sendInput(App, "\r"))
    check("añade tareas al store", s.includes("pan") && s.includes("leche") && s.includes("0/2 hechas"))
    sendInput(App, "\t")
    s = screen(sendInput(App, " "))
    check("marca una tarea", s.includes("1/2 hechas"))
    sendInput(App, "\t")
    s = screen(sendInput(App, "\r"))
    check("la fila pide confirmación", s.includes("¿Seguro?"))
    s = screen(sendInput(App, "\r"))
    check("borra la fila y la confirmación no salta a otra", !s.includes("pan") && s.includes("leche") && !s.includes("¿Seguro?"))
}

// ── keepAlive, resetFocus y onHighlight ─────────────────────────────────
let visible = true
let highlighted = ""

function Kept(): string[] {
    const columns: TableColumn[] = [{ title: "Nombre" }]
    const rows: string[][] = [["uno"], ["dos"]]
    return Table({ columns: columns, rows: rows, width: 20, height: 5, onHighlight: (row: string[]) => { highlighted = row[0] } })
}

function KeptScreen(): string[] {
    if (visible) { return keepAlive("table", () => Kept()) }
    return Text("oculto")
}

function Two(): string[] {
    return Column({}, Button({ label: "A", onPress: () => { log.push("A") } }), Button({ label: "B", onPress: () => { log.push("B") } }))
}

function testExtras(): void {
    renderOnce(KeptScreen)
    check("onHighlight al montar", highlighted == "uno")
    sendInput(KeptScreen, "\x1b[B")
    check("onHighlight al mover", highlighted == "dos")
    visible = false
    renderOnce(KeptScreen)
    visible = true
    highlighted = ""
    renderOnce(KeptScreen)
    check("keepAlive conserva la selección", highlighted == "dos")
    renderOnce(Two)
    sendInput(Two, "\t")
    resetFocus()
    renderOnce(Two)
    log = []
    sendInput(Two, "\r")
    check("resetFocus vuelve al primero", joined() == "A")
}

// ── Los efectos corren después de pintar ────────────────────────────────
function Loader(): string[] {
    const [data, setData] = useState("")
    useEffect(() => {
        log.push("efecto")
        setData("listo")
    }, [])
    return Text(data == "" ? "cargando" : data)
}

function testEffectOrder(): void {
    log = []
    const paint = (lines: string[]) => { log.push("pinta " + screen(lines).trim()) }
    renderOnce(Loader, paint)
    check("pinta, corre el efecto y vuelve a pintar", joined() == "pinta cargando,efecto,pinta listo")
}

// ── Columnas y líneas que no caben ──────────────────────────────────────
function testColumnWidth(): void {
    // Una línea larga no debe poner «…» en las cortas al recortar después.
    const loose = Column({}, Text("corta"), Text("una línea bastante larga"))
    check("el relleno recortado no lleva elipsis", stripAnsi(fitWidth(loose[0], 10)) == "corta     ")
    check("el texto recortado sí la lleva", stripAnsi(fitWidth(loose[1], 10)) == "una línea…")

    const fixed = Column({ width: 10 }, Text("corta"), Text("una línea bastante larga"))
    check("Column con width ajusta cada línea", screen(fixed) == "corta     \nuna línea…\n")
    const right = Column({ width: 8, align: "right" }, Text("ab"))
    check("Column con width respeta align", screen(right) == "      ab\n")
    check("sin width iguala a la más ancha", screen(Column({}, Text("a"), Text("abc"))) == "a  \nabc\n")
}

testInstances()
testColumnWidth()
testWidgets()
testContextAndStore()
testTodo()
testExtras()
testEffectOrder()
print(failures == 0 ? "TODO BIEN" : numberToString(failures) + " fallos")
process.exit(failures == 0 ? 0 : 1)
