// Componentes al estilo React. Todos devuelven un bloque (string[]) para
// poder anidarlos en Row/Column/Box. Las props van en un objeto; los que
// contienen otros componentes reciben los hijos después: Box(props, ...hijos).
//
// - De presentación: solo pintan sus props.
// - Controlados (Checkbox, Switch, Slider, Tabs, RadioGroup, Select,
//   TextInput): el valor llega por props y los cambios salen por onChange;
//   guárdalo con useState/useText/useToggle.
// - Con estado propio (List, Table, Tree): selección, scroll y orden viven
//   dentro del componente; avisan con onSelect/onActivate.
//
// Los enfocables (Button, controles, List, Table, Tree) entran en el ciclo
// de foco en el orden en que se renderizan.
import { useFocus, useSlot, useUnmount, useAnimation } from "./hooks"
import { Key } from "../keys"
import { theme, Variant, variantColor } from "../theme"
import { Align, visibleWidth } from "../ansi"
import { vstack } from "../layout"
import { Color } from "../types/colors"
import * as core from "../types/core"
import { text, heading, muted, paragraph } from "../widgets/text"
import { box, panel, divider, BoxConfig } from "../widgets/box"
import { button } from "../widgets/button"
import { badge, tag, pill, kbd, keyHints, avatar } from "../widgets/badge"
import { progressBar, meter, gauge, Spinner as SpinnerModel, SpinnerKind } from "../widgets/progress"
import { sparkline, barChart, columnChart, BarItem } from "../widgets/charts"
import { header, statusBar, breadcrumb, keyValue } from "../widgets/nav"
import { alert } from "../widgets/feedback"
import { Checkbox as CheckboxModel, Switch as SwitchModel, RadioGroup as RadioModel, Slider as SliderModel, Select as SelectModel } from "../widgets/form"
import { TextInput as TextInputModel } from "../widgets/input"
import { ListView as ListModel } from "../widgets/list"
import { Table as TableModel, TableColumn } from "../widgets/table"
import { Tabs as TabsModel } from "../widgets/tabs"
import { TreeView as TreeModel } from "../widgets/tree"

function noopNumber(v: number): void {}
function noopString(v: string): void {}
function noopRow(row: string[]): void {}
function noopPath(path: string[]): void {}

/** Busca la instancia guardada para `slot`; -1 si es la primera vez. */
function findSlot(slots: constRef<number[]>, slot: number): number {
    for (let i = 0; i < slots.length; i++) {
        if (slots[i] == slot) { return i }
    }
    return -1
}

// Los widgets con estado guardan su instancia en arrays paralelos. Al
// desmontarse el componente, el hueco (-1) queda libre para otro.

// ═══ Texto ══════════════════════════════════════════════════════════════

/** Una línea de texto con estilo. */
export function Text(value: string, style: core.ConfigText = {}): string[] {
    return [text(value, style)]
}

/** Título en negrita con el color principal del tema. */
export function Heading(value: string): string[] {
    return [heading(value)]
}

/** Texto atenuado (pistas, descripciones). */
export function Muted(value: string): string[] {
    return [muted(value)]
}

export interface ParagraphProps {
    value: string;
    width: number;
    align?: Align;
    color?: Color;
    italic?: boolean;
}

/** Texto con ajuste de línea a `width` columnas. */
export function Paragraph(props: ParagraphProps): string[] {
    return paragraph(props.value, {
        width: props.width,
        align: props.align ?? "left",
        color: props.color ?? theme().fg,
        italic: props.italic ?? false
    })
}

// ═══ Contenedores ═══════════════════════════════════════════════════════

/** Caja con borde; los hijos se apilan en vertical dentro. */
export function Box(props: BoxConfig, ...children: string[][]): string[] {
    return box(vstack(children), props)
}

/** Caja con fondo de superficie (tarjeta). */
export function Panel(props: BoxConfig, ...children: string[][]): string[] {
    return panel(vstack(children), props)
}

export interface DividerProps {
    width: number;
    label?: string;
    align?: Align;
    char?: string;
    color?: Color;
}

/** Línea horizontal, con etiqueta opcional. */
export function Divider(props: DividerProps): string[] {
    return [divider(props.width, {
        label: props.label ?? "",
        align: props.align ?? "left",
        char: props.char ?? "─",
        color: props.color ?? theme().subtle
    })]
}

// ═══ Etiquetas ══════════════════════════════════════════════════════════

export interface LabelProps {
    label: string;
    variant?: Variant;
}

/** Etiqueta con fondo de color. */
export function Badge(props: LabelProps): string[] {
    return [badge(props.label, props.variant ?? "primary")]
}

/** Etiqueta con borde de color y sin fondo. */
export function Tag(props: LabelProps): string[] {
    return [tag(props.label, props.variant ?? "primary")]
}

/** Etiqueta redondeada. */
export function Pill(props: LabelProps): string[] {
    return [pill(props.label, props.variant ?? "primary")]
}

/** Iniciales en un círculo de color. `label` es el nombre completo. */
export function Avatar(props: LabelProps): string[] {
    return [avatar(props.label, props.variant ?? "primary")]
}

/** Tecla dibujada como una tecla de teclado: Kbd("ctrl+p"). */
export function Kbd(keyName: string): string[] {
    return [kbd(keyName)]
}

export interface KeyHintsProps {
    /** Pares [tecla, descripción]. */
    hints: string[][];
    width?: number;
}

/** Fila de atajos: "q salir · ? ayuda". */
export function KeyHints(props: KeyHintsProps): string[] {
    return [keyHints(props.hints, props.width ?? 0)]
}

// ═══ Progreso y gráficas ════════════════════════════════════════════════

export interface ProgressBarProps {
    /** 0..1 */
    value: number;
    width: number;
    variant?: Variant;
    color?: Color;
    showPercent?: boolean;
}

export function ProgressBar(props: ProgressBarProps): string[] {
    const v = props.variant ?? "primary"
    return [progressBar(props.value, {
        width: props.width,
        variant: v,
        color: props.color ?? variantColor(v),
        showPercent: props.showPercent ?? true
    })]
}

export interface MeterProps {
    /** 0..1 */
    value: number;
    segments?: number;
    variant?: Variant;
}

/** Medidor por segmentos: ■■■■□□□. */
export function Meter(props: MeterProps): string[] {
    return [meter(props.value, props.segments ?? 10, props.variant ?? "primary")]
}

export interface GaugeProps {
    label: string;
    /** 0..1 */
    value: number;
    width: number;
    warnAt?: number;
    dangerAt?: number;
}

/** Etiqueta + barra que cambia de color según umbrales. */
export function Gauge(props: GaugeProps): string[] {
    return gauge(props.label, props.value, props.width, props.warnAt ?? 0.7, props.dangerAt ?? 0.9)
}

export interface SpinnerProps {
    label?: string;
    kind?: SpinnerKind;
    variant?: Variant;
    intervalMs?: number;
}

/** Spinner animado: mientras se renderice, la pantalla se repinta sola. */
export function Spinner(props: SpinnerProps): string[] {
    const now = useAnimation()
    const s = new SpinnerModel(props.kind ?? "dots", props.intervalMs ?? 80)
    s.frame = Math.floor(now / s.intervalMs) % s.frames.length
    return [s.view(props.label ?? "", props.variant ?? "primary")]
}

export interface SparklineProps {
    values: number[];
    width: number;
    color?: Color;
}

export function Sparkline(props: SparklineProps): string[] {
    return [sparkline(props.values, props.width, props.color ?? theme().accent)]
}

export interface BarChartProps {
    items: BarItem[];
    width: number;
}

/** Barras horizontales con etiqueta y valor. */
export function BarChart(props: BarChartProps): string[] {
    return barChart(props.items, props.width)
}

export interface ColumnChartProps {
    values: number[];
    height: number;
    color?: Color;
    gap?: number;
}

/** Columnas verticales. */
export function ColumnChart(props: ColumnChartProps): string[] {
    return columnChart(props.values, props.height, props.color ?? theme().primary, props.gap ?? 1)
}

// ═══ Navegación y feedback ══════════════════════════════════════════════

export interface HeaderProps {
    title: string;
    right?: string;
    width: number;
}

/** Barra superior con título a la izquierda y texto a la derecha. */
export function Header(props: HeaderProps): string[] {
    return [header(props.title, props.right ?? "", props.width)]
}

export interface StatusBarProps {
    left: string[];
    right?: string[];
    width: number;
}

/** Barra inferior con segmentos a izquierda y derecha. */
export function StatusBar(props: StatusBarProps): string[] {
    const right: string[] = props.right ?? []
    return [statusBar(props.left, right, props.width)]
}

export interface BreadcrumbProps {
    items: string[];
    width?: number;
}

/** Ruta: inicio › docs › api. */
export function Breadcrumb(props: BreadcrumbProps): string[] {
    return [breadcrumb(props.items, props.width ?? 0)]
}

export interface KeyValueProps {
    /** Pares [clave, valor]. */
    pairs: string[][];
    width: number;
    keyWidth?: number;
}

/** Lista de clave: valor alineada. */
export function KeyValue(props: KeyValueProps): string[] {
    return keyValue(props.pairs, props.width, props.keyWidth ?? 0)
}

export interface AlertProps {
    message: string;
    width: number;
    variant?: Variant;
    title?: string;
}

/** Alerta con barra lateral, icono y título opcional. */
export function Alert(props: AlertProps): string[] {
    return alert(props.message, { width: props.width, variant: props.variant ?? "info", title: props.title ?? "" })
}

// ═══ Controles ══════════════════════════════════════════════════════════

export interface ButtonProps {
    label: string;
    onPress: () => void;
    variant?: Variant;
    width?: number;
    disabled?: boolean;
}

/** Botón enfocable: enter o espacio llaman a `onPress`. */
export function Button(props: ButtonProps): string[] {
    const disabled = props.disabled ?? false
    let focused = false
    if (!disabled) {
        focused = useFocus((k: Key): boolean => {
            if (k.name == "enter" || k.name == "space") {
                props.onPress()
                return true
            }
            return false
        })
    }
    const label = props.label
    return [button(label, {
        variant: props.variant ?? "primary",
        width: props.width ?? (visibleWidth(label) + 4),
        focused: focused,
        disabled: disabled
    })]
}

export interface CheckboxProps {
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
}

/** Casilla: espacio o enter la alterna. */
export function Checkbox(props: CheckboxProps): string[] {
    const focused = useFocus((k: Key): boolean => {
        if (k.name == "space" || k.name == "enter") {
            props.onChange(!props.checked)
            return true
        }
        return false
    })
    return [new CheckboxModel(props.label, props.checked).view(focused)]
}

export interface SwitchProps {
    label: string;
    on: boolean;
    onChange: (on: boolean) => void;
}

/** Interruptor: espacio/enter alterna, ←/→ apaga/enciende. */
export function Switch(props: SwitchProps): string[] {
    const focused = useFocus((k: Key): boolean => {
        let m = new SwitchModel(props.label, props.on)
        if (!m.handleKey(k)) { return false }
        if (m.on != props.on) { props.onChange(m.on) }
        return true
    })
    return [new SwitchModel(props.label, props.on).view(focused)]
}

export interface SliderProps {
    label: string;
    value: number;
    onChange: (value: number) => void;
    width: number;
    min?: number;
    max?: number;
    step?: number;
}

/** Deslizador: ←/→ cambia en `step`, shift o pgup/pgdn en 10 pasos. */
export function Slider(props: SliderProps): string[] {
    const min = props.min ?? 0
    const max = props.max ?? 100
    const step = props.step ?? 1
    const focused = useFocus((k: Key): boolean => {
        let m = new SliderModel(props.label, props.value, min, max, step)
        if (!m.handleKey(k)) { return false }
        if (m.value != props.value) { props.onChange(m.value) }
        return true
    })
    return [new SliderModel(props.label, props.value, min, max, step).view(props.width, focused)]
}

export interface TabsProps {
    labels: string[];
    active: number;
    onChange: (index: number) => void;
    width: number;
}

/** Pestañas: ←/→ o 1..9 cambian la activa. */
export function Tabs(props: TabsProps): string[] {
    const focused = useFocus((k: Key): boolean => {
        let m = new TabsModel(props.labels)
        m.active = props.active
        if (!m.handleKey(k)) { return false }
        if (m.active != props.active) { props.onChange(m.active) }
        return true
    })
    let m = new TabsModel(props.labels)
    m.active = props.active
    return m.view(props.width, focused)
}

// ── Controles con estado interno (cursor, desplegable…) ────────────────

let radioSlots: number[] = []
let radios: RadioModel[] = []

export interface RadioGroupProps {
    options: string[];
    selected: number;
    onChange: (index: number) => void;
}

/** Opciones excluyentes: ↑/↓ mueve, espacio/enter elige. */
export function RadioGroup(props: RadioGroupProps): string[] {
    const slot = useSlot()
    let i = findSlot(radioSlots, slot)
    if (i < 0) {
        i = findSlot(radioSlots, -1)
        if (i < 0) {
            radioSlots.push(slot)
            radios.push(new RadioModel(props.options, props.selected))
            i = radios.length - 1
        } else {
            radioSlots[i] = slot
            radios[i] = new RadioModel(props.options, props.selected)
        }
    }
    useUnmount(() => {
        const k = findSlot(radioSlots, slot)
        if (k >= 0) { radioSlots[k] = -1 }
    })
    const idx = i
    radios[idx].options = props.options
    radios[idx].selected = props.selected
    const focused = useFocus((k: Key): boolean => {
        if (!radios[idx].handleKey(k)) { return false }
        if (radios[idx].selected != props.selected) { props.onChange(radios[idx].selected) }
        return true
    })
    return radios[idx].view(focused)
}

let selectSlots: number[] = []
let selects: SelectModel[] = []

export interface SelectProps {
    label: string;
    options: string[];
    selected: number;
    onChange: (index: number) => void;
    width: number;
}

/** Desplegable: enter abre, ↑/↓ navega, enter confirma, esc cancela. */
export function Select(props: SelectProps): string[] {
    const slot = useSlot()
    let i = findSlot(selectSlots, slot)
    if (i < 0) {
        i = findSlot(selectSlots, -1)
        if (i < 0) {
            selectSlots.push(slot)
            selects.push(new SelectModel(props.label, props.options, props.selected))
            i = selects.length - 1
        } else {
            selectSlots[i] = slot
            selects[i] = new SelectModel(props.label, props.options, props.selected)
        }
    }
    useUnmount(() => {
        const k = findSlot(selectSlots, slot)
        if (k >= 0) { selectSlots[k] = -1 }
    })
    const idx = i
    selects[idx].label = props.label
    selects[idx].options = props.options
    selects[idx].selected = props.selected
    const focused = useFocus((k: Key): boolean => {
        if (!selects[idx].handleKey(k)) { return false }
        if (selects[idx].selected != props.selected) { props.onChange(selects[idx].selected) }
        return true
    })
    if (!focused) { selects[idx].open = false }
    return selects[idx].view(props.width, focused)
}

let inputSlots: number[] = []
let inputs: TextInputModel[] = []

export interface TextInputProps {
    value: string;
    onChange: (value: string) => void;
    width: number;
    placeholder?: string;
    /** Si se indica, el campo se dibuja con borde y este título. */
    label?: string;
    /** Carácter de máscara para contraseñas ("•"). */
    mask?: string;
    maxLength?: number;
    /** Enter. */
    onSubmit?: (value: string) => void;
}

/** Campo de texto con cursor y atajos de edición (ctrl+a/e/u/k/w). */
export function TextInput(props: TextInputProps): string[] {
    const slot = useSlot()
    let i = findSlot(inputSlots, slot)
    if (i < 0) {
        i = findSlot(inputSlots, -1)
        if (i < 0) {
            inputSlots.push(slot)
            inputs.push(new TextInputModel(props.placeholder ?? "", props.value))
            i = inputs.length - 1
        } else {
            inputSlots[i] = slot
            inputs[i] = new TextInputModel(props.placeholder ?? "", props.value)
        }
    }
    useUnmount(() => {
        const k = findSlot(inputSlots, slot)
        if (k >= 0) { inputSlots[k] = -1 }
    })
    const idx = i
    if (inputs[idx].value != props.value) { inputs[idx].setValue(props.value) }
    inputs[idx].placeholder = props.placeholder ?? ""
    inputs[idx].mask = props.mask ?? ""
    inputs[idx].maxLength = props.maxLength ?? 0
    const onSubmit = props.onSubmit ?? noopString
    const focused = useFocus((k: Key): boolean => {
        if (!inputs[idx].handleKey(k)) { return false }
        if (inputs[idx].value != props.value) { props.onChange(inputs[idx].value) }
        if (inputs[idx].submitted) {
            inputs[idx].submitted = false
            onSubmit(inputs[idx].value)
        }
        return true
    })
    const label = props.label ?? ""
    if (label != "") { return inputs[idx].viewBox(props.width, focused, label) }
    return [inputs[idx].view(props.width, focused)]
}

// ── Vistas con selección y scroll propios ──────────────────────────────

let listSlots: number[] = []
let lists: ListModel[] = []

export interface ListProps {
    items: string[];
    width: number;
    height: number;
    /** Texto atenuado a la derecha de cada elemento. */
    details?: string[];
    /** Cambia el elemento resaltado (↑/↓, j/k, pgup/pgdn…). */
    onSelect?: (index: number) => void;
    /** Enter sobre un elemento. */
    onActivate?: (index: number) => void;
}

/** Lista con selección y scroll. */
export function List(props: ListProps): string[] {
    const slot = useSlot()
    let i = findSlot(listSlots, slot)
    if (i < 0) {
        i = findSlot(listSlots, -1)
        if (i < 0) {
            listSlots.push(slot)
            lists.push(new ListModel(props.items))
            i = lists.length - 1
        } else {
            listSlots[i] = slot
            lists[i] = new ListModel(props.items)
        }
    }
    useUnmount(() => {
        const k = findSlot(listSlots, slot)
        if (k >= 0) { listSlots[k] = -1 }
    })
    const idx = i
    if (lists[idx].items.length != props.items.length) { lists[idx].setItems(props.items) } else { lists[idx].items = props.items }
    lists[idx].details = props.details ?? []
    const onSelect = props.onSelect ?? noopNumber
    const onActivate = props.onActivate ?? noopNumber
    const focused = useFocus((k: Key): boolean => {
        const before = lists[idx].selected
        if (!lists[idx].handleKey(k)) { return false }
        if (lists[idx].selected != before) { onSelect(lists[idx].selected) }
        if (lists[idx].activated >= 0) {
            const a = lists[idx].activated
            lists[idx].activated = -1
            onActivate(a)
        }
        return true
    })
    return lists[idx].view(props.width, props.height, focused)
}

let tableSlots: number[] = []
let tables: TableModel[] = []

export interface TableProps {
    columns: TableColumn[];
    rows: string[][];
    width: number;
    height: number;
    /** Enter sobre una fila: recibe la fila (ya ordenada). */
    onActivate?: (row: string[]) => void;
    /** Se llama en cada render con la fila resaltada (si hay filas). */
    onHighlight?: (row: string[]) => void;
}

/** Tabla: ↑/↓ selecciona, s cambia la columna de orden, S invierte. */
export function Table(props: TableProps): string[] {
    const slot = useSlot()
    let i = findSlot(tableSlots, slot)
    if (i < 0) {
        i = findSlot(tableSlots, -1)
        if (i < 0) {
            tableSlots.push(slot)
            tables.push(new TableModel(props.columns, props.rows))
            i = tables.length - 1
        } else {
            tableSlots[i] = slot
            tables[i] = new TableModel(props.columns, props.rows)
        }
    } else {
        tables[i].columns = props.columns
        tables[i].setRows(props.rows)
    }
    useUnmount(() => {
        const k = findSlot(tableSlots, slot)
        if (k >= 0) { tableSlots[k] = -1 }
    })
    const idx = i
    const onActivate = props.onActivate ?? noopRow
    const focused = useFocus((k: Key): boolean => {
        if (!tables[idx].handleKey(k)) { return false }
        if (tables[idx].activated >= 0) {
            tables[idx].activated = -1
            onActivate(tables[idx].currentRow())
        }
        return true
    })
    const lines = tables[idx].view(props.width, props.height, focused)
    const onHighlight = props.onHighlight ?? noopRow
    const current = tables[idx].currentRow()
    if (current.length > 0) { onHighlight(current) }
    return lines
}

export interface TreeNode {
    label: string;
    /** Profundidad: 0 = raíz. Los nodos van en orden de recorrido. */
    depth: number;
    expanded?: boolean;
}

let treeSlots: number[] = []
let trees: TreeModel[] = []

export interface TreeProps {
    nodes: TreeNode[];
    width: number;
    height: number;
    /** Enter sobre una hoja: recibe la ruta de etiquetas desde la raíz. */
    onActivate?: (path: string[]) => void;
}

/** Árbol plegable: ↑/↓ mueve, →/← despliega/pliega, enter abre. */
export function Tree(props: TreeProps): string[] {
    const slot = useSlot()
    let i = findSlot(treeSlots, slot)
    if (i < 0) {
        let m = new TreeModel()
        for (let n = 0; n < props.nodes.length; n++) {
            m.add(props.nodes[n].label, props.nodes[n].depth, props.nodes[n].expanded ?? false)
        }
        i = findSlot(treeSlots, -1)
        if (i < 0) {
            treeSlots.push(slot)
            trees.push(m)
            i = trees.length - 1
        } else {
            treeSlots[i] = slot
            trees[i] = m
        }
    }
    useUnmount(() => {
        const k = findSlot(treeSlots, slot)
        if (k >= 0) { treeSlots[k] = -1 }
    })
    const idx = i
    const onActivate = props.onActivate ?? noopPath
    const focused = useFocus((k: Key): boolean => {
        if (!trees[idx].handleKey(k)) { return false }
        if (trees[idx].activated >= 0) {
            trees[idx].activated = -1
            onActivate(trees[idx].path())
        }
        return true
    })
    return trees[idx].view(props.width, props.height, focused)
}
