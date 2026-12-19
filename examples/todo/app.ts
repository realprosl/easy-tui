import { View, component, useSignal, useStore, useKey, exit, Box, Text, Muted, Button, Checkbox, TextInput, Column, Row } from "easy-tui/tui"
import { app, addTask, toggleTask, removeTask, AppState, Task } from "./store"

// Sin props de estado: el formulario tiene el suyo y escribe en el store.
function NewTask(): View {
    const draft = useSignal("")
    return TextInput({
        bind: draft,
        width: 40,
        label: "Nueva tarea (enter)",
        onSubmit: (text: string) => {
            if (text.trim() != "") {
                addTask(text.trim())
                draft.set("")
            }
        }
    })
}

function TaskRow(task: Task): View {
    // Estado local de cada fila: pide confirmación antes de borrar.
    const confirm = useSignal(false)
    const id = task.id
    return Row({ gap: 2 },
        Checkbox({ checked: task.done, onChange: (done: boolean) => { toggleTask(id) } }, Text(task.title)),
        Button({
            variant: "danger",
            onPress: () => { if (confirm.peek()) { removeTask(id) } else { confirm.set(true) } }
        }, Text(() => confirm.get() ? "¿Seguro?" : "Borrar")))
}

function TaskList(): View {
    const tasks = app.get().tasks
    if (tasks.length == 0) { return Muted("Sin tareas todavía.") }
    return Column({}, ...tasks.map((task: Task): View => component(task.id, () => TaskRow(task))))
}

function Summary(): View {
    const done = useStore(app, (s: AppState): number => s.tasks.filter((t: Task): boolean => t.done).length)
    const total = useStore(app, (s: AppState): number => s.tasks.length)
    return Text(numberToString(done) + "/" + numberToString(total) + " hechas")
}

export function App(): View {
    useKey("q", () => { exit() })
    return Box({ title: "Tareas", gap: 1 },
        component(NewTask),
        component(TaskList),
        component(Summary),
        Muted("tab mover · enter pulsar · q salir"))
}
