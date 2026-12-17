// Store global al estilo Zustand: se declara una vez a nivel de fichero y
// cualquier componente lo lee y lo cambia, sin pasarlo por props.
//
//   export const app = createStore<AppState>(inicial)
//   getState(app).count
//   setState(app, siguiente)
//
// Son funciones (y no métodos) porque el dialecto no deja llamar desde otro
// fichero a un método que modifique un valor importado.
import { requestRender } from "./hooks"

export class Store<T> {
    state: T
    initial: T
    listeners: ((state: T) => void)[] = []

    constructor(initial: T) {
        this.state = initial
        this.initial = initial
    }

    set(next: T): void {
        this.state = next
        requestRender()
        for (let i = 0; i < this.listeners.length; i++) { this.listeners[i](next) }
    }
}

/** Crea un store con su estado inicial. */
export function createStore<T>(initial: T): rc<Store<T>> {
    const store: rc<Store<T>> = new Store<T>(initial)
    return store
}

/** El estado actual. */
export function getState<T>(store: rc<Store<T>>): T {
    return store.state
}

/** Sustituye el estado y repinta. */
export function setState<T>(store: rc<Store<T>>, next: T): void {
    let s: rc<Store<T>> = store
    s.set(next)
}

/** Calcula el estado siguiente a partir del actual. */
export function updateState<T>(store: rc<Store<T>>, change: (state: T) => T): void {
    let s: rc<Store<T>> = store
    s.set(change(s.state))
}

/** Vuelve al estado inicial. */
export function resetState<T>(store: rc<Store<T>>): void {
    let s: rc<Store<T>> = store
    s.set(s.initial)
}

/** Llama a `listener` después de cada cambio (p. ej. para guardar en disco). */
export function subscribe<T>(store: rc<Store<T>>, listener: (state: T) => void): void {
    let s: rc<Store<T>> = store
    s.listeners.push(listener)
}
