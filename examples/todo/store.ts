// Estado global de la app: lo leen y lo cambian los componentes sin props.
import { createStore, getState, setState } from "easy-tui/react"

export interface Task { id: string; title: string; done: boolean }
export interface AppState { tasks: Task[]; next: number }

const none: Task[] = []
const initial: AppState = { tasks: none, next: 1 }
export const app = createStore<AppState>(initial)

export function addTask(title: string): void {
    const state = getState(app)
    let tasks: Task[] = []
    for (let i = 0; i < state.tasks.length; i++) {
        tasks.push({ id: state.tasks[i].id, title: state.tasks[i].title, done: state.tasks[i].done })
    }
    tasks.push({ id: numberToString(state.next), title: title, done: false })
    const next: AppState = { tasks: tasks, next: state.next + 1 }
    setState(app, next)
}

export function toggleTask(id: string): void {
    const state = getState(app)
    let tasks: Task[] = []
    for (let i = 0; i < state.tasks.length; i++) {
        const t = state.tasks[i]
        tasks.push({ id: t.id, title: t.title, done: t.id == id ? !t.done : t.done })
    }
    const next: AppState = { tasks: tasks, next: state.next }
    setState(app, next)
}

export function removeTask(id: string): void {
    const state = getState(app)
    let tasks: Task[] = []
    for (let i = 0; i < state.tasks.length; i++) {
        const t = state.tasks[i]
        if (t.id != id) { tasks.push({ id: t.id, title: t.title, done: t.done }) }
    }
    const next: AppState = { tasks: tasks, next: state.next }
    setState(app, next)
}
