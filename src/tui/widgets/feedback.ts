// Feedback al usuario: alertas, toasts que caducan y modales.
import { text, paragraph } from "./text"
import { box } from "./box"
import { theme, Variant, variantColor } from "../theme"
import { fitWidth, stripAnsi } from "../ansi"
import { overlay, blockWidth } from "../layout"

export function variantIcon(v: Variant): string {
    if (v == "success") { return "✔" }
    if (v == "warning") { return "▲" }
    if (v == "danger") { return "✖" }
    if (v == "info") { return "ℹ" }
    return "●"
}

export interface AlertConfig {
    width: number;
    variant?: Variant;
    title?: string;
}

/** Alerta con barra lateral de color, icono, título y mensaje con ajuste. */
export function alert(message: string, config: AlertConfig): string[] {
    const t = theme()
    const v = config.variant ?? "info"
    const c = variantColor(v)
    const bar = text("▌", { color: c })
    const innerW = Math.max(1, config.width - 4)
    const out: string[] = []
    const title = config.title ?? ""
    if (title != "") {
        out.push(bar + " " + fitWidth(text(variantIcon(v) + " " + title, { color: c, bold: true }), innerW) + " ")
        const body = paragraph(message, { width: innerW - 2, color: t.muted })
        for (let i = 0; i < body.length; i++) { out.push(bar + "   " + body[i] + " ") }
    } else {
        const body = paragraph(message, { width: innerW - 2, color: t.fg })
        for (let i = 0; i < body.length; i++) {
            const icon = i == 0 ? text(variantIcon(v), { color: c }) : " "
            out.push(bar + " " + icon + " " + body[i] + " ")
        }
    }
    return out
}

/** Notificaciones temporales apiladas (esquina inferior derecha por defecto). */
export class Toasts {
    messages: string[] = []
    variants: Variant[] = []
    expires: number[] = []
    durationMs: number
    width: number

    constructor(durationMs: number = 3000, width: number = 36) {
        this.durationMs = durationMs
        this.width = width
    }

    push(message: string, variant: Variant = "info", now: number = 0): void {
        const start = now == 0 ? Date.now() : now
        this.messages.push(message)
        this.variants.push(variant)
        this.expires.push(start + this.durationMs)
    }

    /** Elimina los caducados. Devuelve true si cambió algo (hay que repintar). */
    tick(now: number): boolean {
        let changed = false
        const m: string[] = []
        const v: Variant[] = []
        const e: number[] = []
        for (let i = 0; i < this.messages.length; i++) {
            if (this.expires[i] > now) {
                m.push(this.messages[i])
                v.push(this.variants[i])
                e.push(this.expires[i])
            } else {
                changed = true
            }
        }
        this.messages = m
        this.variants = v
        this.expires = e
        return changed
    }

    isEmpty(): boolean { return this.messages.length == 0 }

    /** Dibuja los toasts sobre `screen` (bloque de `width` x `height`). */
    render(screen: string[], width: number, height: number): string[] {
        let out = screen
        let y = height - 2
        for (let i = this.messages.length - 1; i >= 0; i--) {
            const v = this.variants[i]
            const content = alert(this.messages[i], { width: this.width - 4, variant: v })
            const b = box(content, { width: this.width, borderColor: variantColor(v), bg: theme().surface, paddingX: 0 })
            y = y - b.length
            if (y < 0) { break }
            out = overlay(out, b, Math.max(0, width - this.width - 2), y)
        }
        return out
    }
}

export interface ModalConfig {
    title?: string;
    width?: number;
    footer?: string;
    variant?: Variant;
}

/** Contenido de un modal: caja con fondo, borde de color y márgenes. */
export function modal(content: constRef<string[]>, config: ModalConfig = {}): string[] {
    const t = theme()
    const v = config.variant ?? "primary"
    const w = config.width ?? (blockWidth(content) + 6)
    return box(content, {
        width: w,
        title: config.title ?? "",
        footer: config.footer ?? "",
        border: "rounded",
        borderColor: variantColor(v),
        bg: t.surface,
        paddingX: 2,
        paddingY: 1
    })
}

/** Superpone `dialog` centrado sobre `screen`, atenuando lo de detrás. */
export function showModal(screen: constRef<string[]>, dialog: constRef<string[]>, width: number, height: number, dim: boolean = true): string[] {
    const x = Math.max(0, Math.floor((width - blockWidth(dialog)) / 2))
    const y = Math.max(0, Math.floor((height - dialog.length) / 2))
    if (!dim) { return overlay(screen, dialog, x, y) }
    const subtle = theme().subtle
    const dimmed: string[] = []
    for (let i = 0; i < screen.length; i++) {
        dimmed.push(text(fitWidth(stripAnsi(screen[i]), width), { color: subtle }))
    }
    return overlay(dimmed, dialog, x, y)
}

/** Diálogo de confirmación listo para `showModal`. */
export function confirmDialog(title: string, message: string, buttonsLine: string, width: number = 44, variant: Variant = "warning"): string[] {
    const body = paragraph(message, { width: width - 6, color: theme().fg })
    const lines: string[] = []
    for (let i = 0; i < body.length; i++) { lines.push(body[i]) }
    lines.push("")
    lines.push(fitWidth(buttonsLine, width - 6, "right"))
    return modal(lines, { title: variantIcon(variant) + " " + title, width: width, variant: variant })
}
