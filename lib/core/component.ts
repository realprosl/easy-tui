// Componentes: instancias, hooks, foco y atajos.
//
// Cada `component(...)` es una instancia con su estado y su vista. Mientras se
// ejecuta queda suscrita a las señales que lee; cuando una cambia se vuelve a
// ejecutar solo esa instancia, no la pantalla.
//
// El estado del motor vive en variables de nivel superior porque en el dialecto
// una closure que sobrevive a la función no puede modificar variables locales.
import { Key, isKey } from "../keys"
import { call, callVoid, outlives } from "./call"
import { Cell, Signal, Observer, Computed, ComputedCell, computedCell, replaceComputed, disposeObserver, unsubscribeAll, beginTracking, endTracking, requestUpdate, settleComputed, noop } from "./signal"
import { Store } from "./store"
import { View, componentView, adopt, invalidate, painted } from "./view"

export class Instance {
    id: number
    segment: string
    parent: number
    depth: number
    view: View
    render: () => View
    observer: rc<Observer>
    stale: boolean = false
    keep: boolean = false
    /** Su padre la ha incluido en su último render. */
    shown: boolean = true
    kids: rc<Instance>[] = []
    previous: rc<Instance>[] = []
    // Hooks, por orden de llamada.
    slots: number[] = []
    drops: (() => void)[] = []
    hookCursor: number = 0
    childCursor: number = 0
    effectDeps: string[] = []
    effectCursor: number = 0
    cleanups: (() => void)[] = []
    cleanupCursor: number = 0
    // Teclado.
    focusHandlers: ((k: Key) => boolean)[] = []
    keyNames: string[] = []
    keyHandlers: (() => void)[] = []
    pasteHandlers: ((text: string) => boolean)[] = []
    animated: boolean = false
    // Contexto que había al crearla: hace falta al repetirla sola.
    contextNames: string[] = []
    contextValues: string[] = []

    constructor(id: number, segment: string, parent: number, depth: number, render: () => View, observer: rc<Observer>) {
        this.id = id
        this.segment = segment
        this.parent = parent
        this.depth = depth
        this.view = componentView(id)
        this.render = render
        this.observer = observer
    }
}

// Nunca se llenan: ver `outlives` en call.ts.
let never = false
let keptHandlers: ((k: Key) => boolean)[] = []
let keptRenders: (() => View)[] = []
let keptPastes: ((text: string) => boolean)[] = []

let nextId = 0
let nextSlot = 0
let instances: Map<number, rc<Instance>> = new Map<number, rc<Instance>>()
let running: rc<Instance>[] = []
let staleIds: number[] = []
let pendingEffects: (() => void)[] = []
let contextNames: string[] = []
let contextValues: string[] = []

// ── Foco ──────────────────────────────────────────────────────────────
let treeChanged = false
let focusIds: number[] = []        // instancia de cada elemento enfocable
let focusSlots: number[] = []      // cuál de sus useFocus
let focusIndex = 0
let focusedId = -1
let focusedSlot = 0
let keyIds: number[] = []
let animatedIds: number[] = []
let trapView = -1                  // diálogo que retiene el foco, o -1
let savedIds: number[] = []        // foco anterior a cada diálogo abierto
let savedSlots: number[] = []
let traps: number[] = []

function markStale(id: number): void {
    const found = instances.get(id)
    if (found === undefined) { return }
    let inst: rc<Instance> = found
    if (inst.stale) { return }
    inst.stale = true
    staleIds.push(id)
    requestUpdate()
}

function current(): rc<Instance> {
    return running[running.length - 1]
}

function createInstance(segment: string, render: () => View): rc<Instance> {
    const id = nextId
    nextId = nextId + 1
    const observer: rc<Observer> = new Observer(() => { markStale(id) }, noop)
    const depth = running.length == 0 ? 0 : current().depth + 1
    const parent = running.length == 0 ? -1 : current().id
    let inst: rc<Instance> = new Instance(id, segment, parent, depth, render, observer)
    inst.contextNames = contextNames
    inst.contextValues = contextValues
    instances.set(id, inst)
    return inst
}

function unmount(target: rc<Instance>): void {
    let inst: rc<Instance> = target
    for (let i = 0; i < inst.kids.length; i++) { unmount(inst.kids[i]) }
    for (let i = 0; i < inst.cleanups.length; i++) { callVoid(inst.cleanups[i]) }
    for (let i = 0; i < inst.drops.length; i++) { callVoid(inst.drops[i]) }
    disposeObserver(inst.observer)
    inst.kids = []
    inst.cleanups = []
    inst.drops = []
    instances.delete(inst.id)
}

/** Ejecuta el componente y sustituye su contenido. */
function run(target: rc<Instance>): void {
    let inst: rc<Instance> = target
    inst.stale = false
    inst.hookCursor = 0
    inst.childCursor = 0
    inst.effectCursor = 0
    inst.cleanupCursor = 0
    inst.focusHandlers = []
    inst.keyNames = []
    inst.keyHandlers = []
    inst.pasteHandlers = []
    inst.animated = false
    inst.previous = inst.kids
    inst.kids = []
    for (let i = 0; i < inst.previous.length; i++) {
        let kid: rc<Instance> = inst.previous[i]
        kid.shown = false
    }

    const names = contextNames
    const values = contextValues
    contextNames = inst.contextNames
    contextValues = inst.contextValues
    unsubscribeAll(inst.observer)
    running.push(inst)
    beginTracking(inst.observer)
    const content = call<View>(inst.render)
    endTracking()
    running.pop()
    contextNames = names
    contextValues = values

    for (let i = 0; i < inst.previous.length; i++) {
        const kid: rc<Instance> = inst.previous[i]
        if (kid.shown) { continue }
        if (kid.keep) { inst.kids.push(kid) } else { unmount(kid) }
    }
    inst.previous = []
    let view: View = inst.view
    view.children = [content]
    adopt(view)
    invalidate(view)
    treeChanged = true
}

function findKid(parent: rc<Instance>, segment: string, hint: number): rc<Instance> | undefined {
    if (hint < parent.previous.length && parent.previous[hint].segment == segment) { return parent.previous[hint] }
    for (let i = 0; i < parent.previous.length; i++) {
        if (parent.previous[i].segment == segment) { return parent.previous[i] }
    }
    return undefined
}

function hasKid(parent: rc<Instance>, segment: string): boolean {
    for (let i = 0; i < parent.kids.length; i++) {
        if (parent.kids[i].segment == segment) { return true }
    }
    return false
}

function child(segment: string, unique: boolean, keep: boolean, render: () => View): View {
    if (never) { keptRenders.push(render) }
    if (running.length == 0) {
        const alone = createInstance(segment, render)
        run(alone)
        return alone.view
    }
    let parent: rc<Instance> = current()
    let name = segment
    const at = parent.kids.length
    const same = at < parent.previous.length && parent.previous[at].segment == segment && !parent.previous[at].shown
    if (!unique && !same) {
        // Dos hermanos con la misma key no deben compartir estado.
        let n = 2
        while (hasKid(parent, name)) {
            name = segment + "~" + numberToString(n)
            n = n + 1
        }
    }
    const found = findKid(parent, name, at)
    if (found !== undefined) {
        let inst: rc<Instance> = found
        inst.render = render
        inst.shown = true
        inst.contextNames = contextNames
        inst.contextValues = contextValues
        parent.kids.push(inst)
        run(inst)
        return inst.view
    }
    let inst: rc<Instance> = createInstance(name, render)
    inst.keep = keep
    parent.kids.push(inst)
    run(inst)
    return inst.view
}

/**
 * Componente con estado propio, identificado por `key`:
 *
 *   ...tareas.map((t: Tarea): View => component(t.id, () => Fila(t)))
 *
 * Usa una key estable (un id, no la posición) en listas y en componentes que
 * aparecen y desaparecen.
 */
export function component(key: string, render: () => View): View {
    return child("=" + key, false, false, render)
}

/** Igual, identificado por su posición entre los hermanos sin key. */
export function component(render: () => View): View {
    return control("", render)
}

/** Como `component(render)`, para los componentes de la librería: `kind` evita
 *  que uno herede el estado de otro de distinta clase. */
export function control(kind: string, render: () => View): View {
    let n = 0
    if (running.length > 0) {
        let parent: rc<Instance> = current()
        n = parent.childCursor
        parent.childCursor = n + 1
    }
    return child("?" + kind + numberToString(n), true, false, render)
}

/**
 * Como `component`, pero conserva su estado aunque deje de mostrarse (p. ej. la
 * selección de una tabla en una pestaña oculta), mientras viva su padre.
 */
export function keepAlive(key: string, render: () => View): View {
    return child("=" + key, false, true, render)
}

// ═══ Estado ═════════════════════════════════════════════════════════════

@cppgen function native(text: string): string { return text }

// Guarda un objeto de cualquier tipo por número de hook. El dialecto no tiene
// variables globales genéricas: una por tipo, dentro de la plantilla de C++.
function slotObject<C>(slot: number, fresh: rc<C>, drop: boolean): rc<C> {
    native("static std::unordered_map<long long, std::decay_t<decltype(fresh)>> all; const long long k = static_cast<long long>(slot); if (drop) { all.erase(k); return fresh; } return all.try_emplace(k, fresh).first->second;")
    return fresh
}

/** Lo que esta instancia guardó en esta posición; la primera vez, `fresh`. */
function persist<C>(fresh: rc<C>): rc<C> {
    let inst: rc<Instance> = current()
    const n = inst.hookCursor
    inst.hookCursor = n + 1
    if (n < inst.slots.length) { return slotObject<C>(inst.slots[n], fresh, false) }
    const slot = nextSlot
    nextSlot = nextSlot + 1
    inst.slots.push(slot)
    inst.drops.push(() => { slotObject<C>(slot, fresh, true) })
    return slotObject<C>(slot, fresh, false)
}

/**
 * Señal propia del componente. Leerla con `get()` suscribe a quien la lee, que
 * puede ser solo un trozo: Text(() => `n = ${n.get()}`) se actualiza sin
 * volver a ejecutar el componente.
 */
export function useSignal<T>(initial: T): Signal<T> {
    const fresh: rc<Cell<T>> = new Cell<T>(initial)
    return new Signal<T>(persist<Cell<T>>(fresh))
}

/**
 * Estado al estilo React, de cualquier tipo: el valor y la función que lo
 * cambia. Por debajo es una señal.
 *
 *   const [count, setCount] = useState(0)
 */
export function useState<T>(initial: T): [T, (value: T) => void] {
    const s = useSignal<T>(initial)
    return [s.get(), (value: T) => { s.set(value) }]
}

/** Objeto mutable que se conserva entre renders; cambiarlo no repinta. */
export function useRef<C>(initial: rc<C>): rc<C> {
    return persist<C>(initial)
}

/** Caja para compartir un valor sin copiarlo en cada closure que lo usa. */
export class Shared<T> {
    value: T

    constructor(value: T) {
        this.value = value
    }
}

export function share<T>(value: T): rc<Shared<T>> {
    const box: rc<Shared<T>> = new Shared<T>(value)
    return box
}

/** Valor derivado de señales; el componente solo se repite si el valor cambia. */
export function useComputed<T>(fn: () => T): T {
    const created = current().hookCursor >= current().slots.length
    if (created) {
        const fresh = computedCell<T>(fn)
        let inst: rc<Instance> = current()
        inst.drops.push(() => { disposeObserver(fresh.observer) })
        const cell = persist<ComputedCell<T>>(fresh)
        return new Computed<T>(cell).get()
    }
    const empty: rc<ComputedCell<T>> = new ComputedCell<T>(fn, new Observer(noop, noop))
    const cell = persist<ComputedCell<T>>(empty)
    replaceComputed<T>(cell, fn)
    return new Computed<T>(cell).get()
}

/**
 * Lee una parte de un store. El componente solo se repite si cambia lo que
 * devuelve `select` (números, strings y booleanos; un array u objeto cuenta
 * como cambio cada vez que cambia el store).
 */
export function useStore<T, U>(store: Store<T>, select: (state: T) => U): U {
    return useComputed<U>(() => select(store.get()))
}

// ═══ Efectos ════════════════════════════════════════════════════════════

/**
 * Ejecuta `effect` después de pintar, la primera vez y cada vez que cambie
 * algún valor de `deps`. Con `[]`, solo al montar.
 */
export function useEffect(effect: () => void, deps: string[]): void {
    let inst: rc<Instance> = current()
    const n = inst.effectCursor
    inst.effectCursor = n + 1
    let joined = "#"
    for (let i = 0; i < deps.length; i++) { joined += numberToString(deps[i].length) + ":" + deps[i] }
    if (n < inst.effectDeps.length) {
        if (inst.effectDeps[n] == joined) { return }
        inst.effectDeps[n] = joined
    } else {
        inst.effectDeps.push(joined)
    }
    pendingEffects.push(effect)
}

/** Ejecuta `cleanup` cuando el componente se desmonta (o al salir). */
export function useUnmount(cleanup: () => void): void {
    let inst: rc<Instance> = current()
    outlives(cleanup)
    const n = inst.cleanupCursor
    inst.cleanupCursor = n + 1
    if (n < inst.cleanups.length) { inst.cleanups[n] = cleanup } else { inst.cleanups.push(cleanup) }
}

// ═══ Contexto ═══════════════════════════════════════════════════════════

/**
 * Da un valor a todo lo que se cree dentro de `render`, sin pasarlo por props:
 *
 *   provide("usuario", "ana", () => Cabecera())     // dentro: useContext("usuario", "")
 */
export function provide(name: string, value: string, render: () => View): View {
    const names = contextNames
    const values = contextValues
    contextNames = [...names, name]
    contextValues = [...values, value]
    const view = render()
    contextNames = names
    contextValues = values
    return view
}

/** El valor de `name` del `provide` más cercano, o `fallback`. */
export function useContext(name: string, fallback: string): string {
    for (let i = contextNames.length - 1; i >= 0; i--) {
        if (contextNames[i] == name) { return contextValues[i] }
    }
    return fallback
}

// ═══ Teclado y foco ═════════════════════════════════════════════════════

/** Ejecuta `handler` cuando se pulsa `key` ("q", "ctrl+r", "up"…). */
export function useKey(key: string, handler: () => void): void {
    let inst: rc<Instance> = current()
    outlives(handler)
    inst.keyNames.push(key)
    inst.keyHandlers.push(handler)
}

/**
 * Recibe lo que se pega antes que el control con foco, con sus saltos de línea.
 * Devuelve true si se queda con ello; si no, sigue su camino. Como en useKey,
 * los de fuera van antes que los de dentro.
 */
export function usePaste(handler: (text: string) => boolean): void {
    let inst: rc<Instance> = current()
    if (never) { keptPastes.push(handler) }
    inst.pasteHandlers.push(handler)
}

/**
 * Hace enfocable el componente. `handler` recibe las teclas cuando tiene el
 * foco y devuelve true si las consumió. Devuelve si tiene el foco ahora.
 */
export function useFocus(handler: (k: Key) => boolean): boolean {
    let inst: rc<Instance> = current()
    if (never) { keptHandlers.push(handler) }
    inst.focusHandlers.push(handler)
    return inst.id == focusedId && inst.focusHandlers.length - 1 == focusedSlot
}

function setFocus(id: number, slot: number): void {
    if (id == focusedId && slot == focusedSlot) { return }
    const before = focusedId
    focusedId = id
    focusedSlot = slot
    markStale(before)
    markStale(id)
}

/** Devuelve el foco al primer elemento enfocable. */
export function resetFocus(): void {
    focusIndex = 0
    setFocus(-1, 0)
    treeChanged = true
    requestUpdate()
}

/** Mientras el componente la llame, se repite en cada tick (spinners). */
export function useAnimation(): number {
    let inst: rc<Instance> = current()
    inst.animated = true
    return Date.now()
}

function collectInstance(inst: rc<Instance>, active: boolean): void {
    if (inst.animated) { animatedIds.push(inst.id) }
    if (!active) { return }
    for (let i = 0; i < inst.focusHandlers.length; i++) {
        focusIds.push(inst.id)
        focusSlots.push(i)
    }
    if (inst.keyNames.length > 0 || inst.pasteHandlers.length > 0) { keyIds.push(inst.id) }
}

// Recorre lo que se ve, en el orden en que se ve: quién puede tener el foco,
// los atajos y las animaciones.
//
// `scope` es el diálogo en el que estamos (-1 fuera). Solo cuenta lo del último
// diálogo abierto; lo demás no recibe teclas, aunque sigue animándose.
function collect(v: View, scope: number, wrapper: boolean): void {
    if (!v.interactive) { return }
    let here = scope
    let wraps = false
    if (v.instance >= 0) {
        // El componente que devuelve un diálogo es parte de él: sus atajos valen.
        wraps = painted(v).trap
        if (wraps && !wrapper) {
            here = v.instance
            trapView = here
            focusIds = []
            focusSlots = []
            keyIds = []
        }
        const found = instances.get(v.instance)
        if (found !== undefined) { collectInstance(found, here == trapView) }
    }
    for (let i = 0; i < v.children.length; i++) { collect(v.children[i], here, wraps) }
}

function findFocus(id: number, slot: number): number {
    for (let i = 0; i < focusIds.length; i++) {
        if (focusIds[i] == id && focusSlots[i] == slot) { return i }
    }
    return -1
}

// El foco sigue al elemento aunque cambie de posición; si ha desaparecido, pasa
// al que ocupa su sitio. Al abrir un diálogo va a su primer elemento y al
// cerrarlo vuelve a donde estaba.
function settleFocus(root: View): void {
    const before = trapView
    trapView = -1
    focusIds = []
    focusSlots = []
    keyIds = []
    animatedIds = []
    collect(root, -1, false)
    if (trapView != before) {
        let level = -1
        for (let i = 0; i < traps.length; i++) {
            if (traps[i] == trapView) { level = i }
        }
        if (trapView >= 0 && level < 0) {
            traps.push(trapView)
            savedIds.push(focusedId)
            savedSlots.push(focusedSlot)
            focusIndex = 0
            setFocus(-1, 0)
        } else {
            while (traps.length > level + 1) {
                const at = findFocus(savedIds[savedIds.length - 1], savedSlots[savedSlots.length - 1])
                traps.pop()
                savedIds.pop()
                savedSlots.pop()
                if (at >= 0) { setFocus(focusIds[at], focusSlots[at]) }
            }
        }
    }
    if (focusIds.length == 0) { return }
    const at = findFocus(focusedId, focusedSlot)
    if (at >= 0) {
        focusIndex = at
        return
    }
    if (focusIndex >= focusIds.length) { focusIndex = focusIds.length - 1 }
    setFocus(focusIds[focusIndex], focusSlots[focusIndex])
}

function moveFocus(delta: number): void {
    const n = focusIds.length
    if (n == 0) { return }
    focusIndex = (focusIndex + delta + n) % n
    setFocus(focusIds[focusIndex], focusSlots[focusIndex])
}

function runShortcut(inst: rc<Instance>, k: Key): boolean {
    for (let i = 0; i < inst.keyNames.length; i++) {
        if (isKey(k, inst.keyNames[i])) {
            callVoid(inst.keyHandlers[i])
            return true
        }
    }
    return false
}

function runPaste(inst: rc<Instance>, text: string): boolean {
    for (let i = 0; i < inst.pasteHandlers.length; i++) {
        const handler = inst.pasteHandlers[i]
        if (handler(text)) { return true }
    }
    return false
}

/**
 * Reparte una tecla. Lo pegado pasa antes por usePaste. Prioridad: tab mueve el foco; después el elemento
 * enfocado; después los atajos de useKey; y por último las flechas mueven el foco.
 */
export function dispatchKey(k: Key): void {
    if (k.name == "tab") {
        moveFocus(k.shift ? -1 : 1)
        return
    }
    if (k.name == "paste") {
        for (let i = 0; i < keyIds.length; i++) {
            const found = instances.get(keyIds[i])
            if (found !== undefined && runPaste(found, k.ch)) { return }
        }
    }
    if (focusIndex < focusIds.length) {
        const found = instances.get(focusIds[focusIndex])
        if (found !== undefined) {
            const handler = found.focusHandlers[focusSlots[focusIndex]]
            if (handler(k)) { return }
        }
    }
    for (let i = 0; i < keyIds.length; i++) {
        const found = instances.get(keyIds[i])
        if (found !== undefined && runShortcut(found, k)) { return }
    }
    if (k.name == "left" || k.name == "up") { moveFocus(-1); return }
    if (k.name == "right" || k.name == "down") { moveFocus(1) }
}

// ═══ Motor ══════════════════════════════════════════════════════════════

/** Monta `app` como raíz y devuelve su instancia. */
export function mountRoot(app: () => View): rc<Instance> {
    const root = createInstance("root", app)
    run(root)
    return root
}

/** Desmonta la raíz: ejecuta todos los useUnmount. */
export function unmountRoot(root: rc<Instance>): void {
    unmount(root)
    staleIds = []
    pendingEffects = []
    focusedId = -1
    focusedSlot = 0
    focusIndex = 0
    focusIds = []
    focusSlots = []
    keyIds = []
    animatedIds = []
    trapView = -1
    traps = []
    savedIds = []
    savedSlots = []
}

/** Vuelve a ejecutar todo (p. ej. al cambiar de tema). */
export function refreshRoot(root: rc<Instance>): void { markStale(root.id) }

// Lo que conserva keepAlive sin mostrarse no se repite hasta que vuelve.
function isHidden(inst: rc<Instance>): boolean {
    let i: rc<Instance> = inst
    while (i.shown) {
        const up = instances.get(i.parent)
        if (up === undefined) { return false }
        i = up
    }
    return true
}

// Repite el componente si está a esa profundidad o por encima. Devuelve la suya
// si queda para otra vuelta, o -1.
function runAtDepth(inst: rc<Instance>, depth: number): number {
    if (!inst.stale || isHidden(inst)) { return -1 }
    if (inst.depth > depth) { return inst.depth }
    run(inst)
    return -1
}

// De arriba abajo: al repetirse un componente ya repite a los de dentro.
function runStale(ids: number[]): void {
    let depth = 0
    while (depth >= 0) {
        let next = -1
        for (let i = 0; i < ids.length; i++) {
            const found = instances.get(ids[i])
            const left = found !== undefined ? runAtDepth(found, depth) : -1
            if (left >= 0 && (next < 0 || left < next)) { next = left }
        }
        depth = next
    }
}

/** Vuelve a ejecutar los componentes cuyas señales cambiaron. */
export function updateStale(root: rc<Instance>): void {
    // Tope por si un componente cambia su propio estado sin parar.
    for (let pass = 0; pass < 25; pass++) {
        settleComputed()
        if (staleIds.length == 0 && !treeChanged) { return }
        if (staleIds.length > 0) {
            const ids = staleIds
            staleIds = []
            runStale(ids)
        }
        if (treeChanged) {
            treeChanged = false
            settleFocus(root.view)
        }
    }
}

/** Ejecuta los useEffect pendientes. Devuelve si había alguno. */
export function runPendingEffects(): boolean {
    if (pendingEffects.length == 0) { return false }
    const effects = pendingEffects
    pendingEffects = []
    for (let i = 0; i < effects.length; i++) { callVoid(effects[i]) }
    return true
}

/** Repite los componentes animados que se ven. Devuelve si hay alguno. */
export function tickAnimations(): boolean {
    for (let i = 0; i < animatedIds.length; i++) { markStale(animatedIds[i]) }
    return animatedIds.length > 0
}
