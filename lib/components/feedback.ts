// Alertas, diálogos y avisos temporales.
import { theme, Variant, variantColor } from "../theme"
import { View, host, painted } from "../core/view"
import { signal } from "../core/signal"
import { control, useKey } from "../core/component"
import { Text, Paragraph, Empty } from "./text"
import { Row, Column, Box, Panel, BorderStyle } from "./layout"
import { Button } from "./button"

function variantIcon(v: Variant): string {
    if (v == "success") { return "✔" }
    if (v == "warning") { return "▲" }
    if (v == "danger") { return "✖" }
    if (v == "info") { return "ℹ" }
    return "●"
}

export interface AlertProps {
    width: number;
    variant?: Variant;
    title?: string;
}

/** Aviso con barra lateral, icono y título opcional. */
export function Alert(props: AlertProps, message: string): View {
    const t = theme()
    const variant = props.variant ?? "info"
    const color = variantColor(variant)
    const title = props.title ?? ""
    const body = Paragraph({ width: Math.max(1, props.width - 6), color: title == "" ? t.fg : t.muted }, message)
    const content = title == "" ? body : Column({}, Text(title, { color: color, bold: true }), body)
    return host([content], (me: View) => {
        // La barra acompaña al contenido, que puede ocupar varias líneas.
        let self: View = me
        const inner = painted(self.children[0])
        let out: string[] = []
        for (let i = 0; i < inner.lines.length; i++) {
            out.push(color + "▌ " + (i == 0 ? variantIcon(variant) : " ") + "\x1b[0m " + inner.lines[i] + " ")
        }
        self.lines = out
        self.width = inner.width + 5
    })
}

// ── Diálogos ────────────────────────────────────────────────────────────

export interface ModalProps {
    title?: string;
    footer?: string;
    width?: number;
    variant?: Variant;
    border?: BorderStyle;
    /** Escape. */
    onClose?: () => void;
    /** Separa del borde superior en vez de centrarlo ("top"). */
    anchor?: string;
}

/**
 * Diálogo, para ponerlo en `Layers` encima de la pantalla: la atenúa y se queda
 * con el foco y los atajos hasta que deja de mostrarse. Al cerrarse, el foco
 * vuelve a donde estaba.
 *
 *   Layers(Pantalla(), abierto ? Modal({ title: "Hola", onClose: cerrar }, Text("…")) : Empty())
 */
export function Modal(props: ModalProps, ...children: View[]): View {
    const p = props
    return control("Modal", () => {
        const close = p.onClose
        if (close !== undefined) { useKey("escape", close) }
        let box = Panel({
            width: p.width, title: p.title ?? "", footer: p.footer ?? "", border: p.border ?? "rounded",
            borderColor: variantColor(p.variant ?? "primary"), paddingX: 2, paddingY: 1
        }, ...children)
        box.trap = true
        box.dims = true
        box.anchor = p.anchor ?? "center"
        return box
    })
}

export interface ConfirmDialogProps {
    title: string;
    message: string;
    onConfirm: () => void;
    onCancel: () => void;
    confirmLabel?: string;
    cancelLabel?: string;
    width?: number;
    variant?: Variant;
}

/** Pregunta con dos botones; escape cancela. */
export function ConfirmDialog(props: ConfirmDialogProps): View {
    const variant = props.variant ?? "warning"
    const width = props.width ?? 44
    return Modal({ title: variantIcon(variant) + " " + props.title, width: width, variant: variant, onClose: props.onCancel },
        Paragraph({ width: width - 6, color: theme().fg }, props.message),
        Text(""),
        Column({ width: width - 6, align: "right" }, Row({ gap: 2 },
            Button({ variant: variant, onPress: props.onConfirm }, Text(props.confirmLabel ?? "Aceptar")),
            Button({ onPress: props.onCancel }, Text(props.cancelLabel ?? "Cancelar")))))
}

// ── Avisos temporales ───────────────────────────────────────────────────

interface Toast {
    id: number;
    message: string;
    variant: Variant;
}

const noToasts: Toast[] = []
const toasts = signal<Toast[]>(noToasts)
let nextToast = 1

/** Muestra un aviso en el `Toasts` de la pantalla, desde cualquier sitio. */
export function toast(message: string, variant: Variant = "info", durationMs: number = 3000): void {
    const id = nextToast
    nextToast = nextToast + 1
    const added: Toast = { id: id, message: message, variant: variant }
    toasts.set([...toasts.peek(), added])
    setTimeout(() => { toasts.set(toasts.peek().filter((t: Toast): boolean => t.id != id)) }, durationMs)
}

export interface ToastsProps {
    width?: number;
}

/** Los avisos de `toast(...)`, abajo a la derecha. Va en `Layers`. */
export function Toasts(props: ToastsProps): View {
    const width = props.width ?? 36
    return control("Toasts", () => {
        const items = toasts.get().map((t: Toast): View =>
            Box({ width: width, borderColor: variantColor(t.variant), bg: theme().surface, paddingX: 0 },
                Alert({ width: width - 2, variant: t.variant }, t.message)))
        if (items.length == 0) { return Empty() }
        let stack = Column({}, ...items)
        stack.anchor = "bottom-right"
        return stack
    })
}
