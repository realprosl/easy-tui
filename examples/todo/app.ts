import { component, useState, useKey, useWidth, withWidth, getState, exit, Box, Text, Muted, Button, Checkbox, TextInput, Column, Row } from "easy-tui/react"
import { app, addTask, toggleTask, removeTask } from "./store"

// Sin props de estado: el formulario tiene el suyo y escribe en el store.
function NewTask(): string[] {
    const [draft, setDraft] = useState("")
    return TextInput({
        value: draft,
        width: useWidth(),
        label: "Nueva tarea (enter)",
        onChange: (v: string) => { setDraft(v) },
        onSubmit: (v: string) => {
            if (v.trim() != "") {
                addTask(v.trim())
                setDraft("")
            }
        }
    })
}

function TaskRow(id: string, title: string, done: boolean): string[] {
    // Estado local de cada fila: pide confirmación antes de borrar.
    const [confirm, setConfirm] = useState(false)
    return Row({ gap: 2 },
        Checkbox({ label: title, checked: done, onChange: (v: boolean) => { toggleTask(id) } }),
        Button({
            label: confirm ? "¿Seguro?" : "Borrar",
            variant: "danger",
            onPress: () => {
                if (confirm) { removeTask(id) } else { setConfirm(true) }
            }
        })
    )
}

function TaskList(): string[] {
    const state = getState(app)
    let rows: string[][] = []
    for (let i = 0; i < state.tasks.length; i++) {
        const t = state.tasks[i]
        rows.push(component(t.id, () => TaskRow(t.id, t.title, t.done)))
    }
    if (rows.length == 0) { return Muted("Sin tareas todavía.") }
    return Column({}, ...rows)
}

function Summary(): string[] {
    const state = getState(app)
    let done = 0
    for (let i = 0; i < state.tasks.length; i++) {
        if (state.tasks[i].done) { done = done + 1 }
    }
    return Text(numberToString(done) + "/" + numberToString(state.tasks.length) + " hechas")
}

export function App(): string[] {
    useKey("q", () => { exit() })
    return Box({ title: "Tareas", paddingX: 1 },
        Column({ gap: 1 },
            withWidth(40, () => component("new", () => NewTask())),
            component("list", () => TaskList()),
            component("summary", () => Summary()),
            Muted("tab mover · enter pulsar · q salir")
        )
    )
}
