// Tabla con cabecera, columnas auto-ajustadas, filas cebra, selección,
// scroll y ordenación por columna.
import { text } from "./text"
import { theme } from "../theme"
import { fitWidth, visibleWidth, paintBg, Align } from "../ansi"
import { scrollbar } from "./nav"
import { scrollInto } from "./list"
import { Key } from "../keys"
import { parseFloat, isNaN } from "estatic:number"

export interface TableColumn {
    title: string;
    /** Ancho fijo; sin él se calcula a partir del contenido. */
    width?: number;
    align?: Align;
}

function isNumeric(s: string): boolean {
    if (s == "") { return false }
    return !isNaN(parseFloat(s))
}

export class Table {
    columns: TableColumn[]
    rows: string[][]
    selected: number = 0
    offset: number = 0
    zebra: boolean = true
    /** Columna de ordenación (-1 = sin ordenar) y sentido. */
    sortColumn: number = -1
    sortAsc: boolean = true
    /** Fila activada con enter, o -1. Léelo y ponlo a -1. */
    activated: number = -1
    lastHeight: number = 10

    constructor(columns: TableColumn[], rows: string[][]) {
        this.columns = columns
        this.rows = rows
    }

    setRows(rows: string[][]): void {
        this.rows = rows
        if (this.sortColumn >= 0) { this.applySort() }
        if (this.selected >= rows.length) { this.selected = Math.max(0, rows.length - 1) }
    }

    currentRow(): string[] {
        return this.selected < this.rows.length ? this.rows[this.selected] : []
    }

    /** Ordena por `col`; si ya lo estaba, invierte el sentido. */
    sortBy(col: number): void {
        if (this.sortColumn == col) {
            this.sortAsc = !this.sortAsc
        } else {
            this.sortColumn = col
            this.sortAsc = true
        }
        this.applySort()
    }

    private applySort(): void {
        const col = this.sortColumn
        const asc = this.sortAsc
        this.rows = this.rows.sort((a: string[], b: string[]): number => {
            const x = col < a.length ? a[col] : ""
            const y = col < b.length ? b[col] : ""
            let r = 0
            if (isNumeric(x) && isNumeric(y)) {
                const d = parseFloat(x) - parseFloat(y)
                r = d < 0 ? -1 : (d > 0 ? 1 : 0)
            } else {
                r = x.localeCompare(y)
            }
            return asc ? r : -r
        })
    }

    handleKey(k: Key): boolean {
        const n = this.rows.length
        const page = Math.max(1, this.lastHeight - 1)
        if (k.name == "up" || (k.name == "char" && k.ch == "k")) { this.selected = Math.max(0, this.selected - 1); return true }
        if (k.name == "down" || (k.name == "char" && k.ch == "j")) { this.selected = Math.min(n - 1, this.selected + 1); return true }
        if (k.name == "pageup") { this.selected = Math.max(0, this.selected - page); return true }
        if (k.name == "pagedown") { this.selected = Math.min(n - 1, this.selected + page); return true }
        if (k.name == "home") { this.selected = 0; return true }
        if (k.name == "end") { this.selected = Math.max(0, n - 1); return true }
        if (k.name == "enter") { this.activated = this.selected; return true }
        if (k.name == "char" && k.ch == "s") {
            this.sortBy(this.sortColumn + 1 >= this.columns.length ? 0 : this.sortColumn + 1)
            return true
        }
        if (k.name == "char" && k.ch == "S") {
            if (this.sortColumn >= 0) { this.sortBy(this.sortColumn) }
            return true
        }
        return false
    }

    /** Anchos de columna para `width` columnas totales (1 espacio entre columnas). */
    columnWidths(width: number): number[] {
        const n = this.columns.length
        const ws: number[] = []
        for (let c = 0; c < n; c++) {
            const fixed = this.columns[c].width ?? 0
            if (fixed > 0) { ws.push(fixed); continue }
            let w = visibleWidth(this.columns[c].title) + 2
            for (let r = 0; r < this.rows.length; r++) {
                const row: constRef<string[]> = this.rows[r]
                if (c < row.length) {
                    const cw = visibleWidth(row[c])
                    if (cw > w) { w = cw }
                }
            }
            ws.push(w)
        }
        const avail = width - 2 - (n - 1)
        let total = 0
        for (let c = 0; c < n; c++) { total = total + ws[c] }
        // Reduce la columna más ancha hasta que quepa.
        while (total > avail) {
            let widest = 0
            for (let c = 1; c < n; c++) {
                if (ws[c] > ws[widest]) { widest = c }
            }
            if (ws[widest] <= 3) { break }
            ws[widest] = ws[widest] - 1
            total--
        }
        // El espacio sobrante va a la última columna.
        if (total < avail && n > 0) { ws[n - 1] = ws[n - 1] + avail - total }
        return ws
    }

    view(width: number, height: number, focused: boolean): string[] {
        const t = theme()
        const bodyH = Math.max(0, height - 2)
        this.lastHeight = bodyH
        this.offset = scrollInto(this.selected, this.offset, bodyH)
        const needBar = this.rows.length > bodyH
        const w = needBar ? width - 1 : width
        const ws = this.columnWidths(w)
        const out: string[] = []

        let head = "  "
        for (let c = 0; c < this.columns.length; c++) {
            if (c > 0) { head = head + " " }
            let title = this.columns[c].title
            if (c == this.sortColumn) { title = title + (this.sortAsc ? " ↑" : " ↓") }
            head = head + text(fitWidth(title, ws[c], this.columns[c].align ?? "left"), { color: c == this.sortColumn ? t.primary : t.muted, bold: true })
        }
        out.push(fitWidth(head, width))
        out.push(text("─".repeat(width), { color: t.subtle }))

        const bar = scrollbar(this.rows.length, bodyH, this.offset, bodyH)
        for (let r = 0; r < bodyH; r++) {
            const i = this.offset + r
            let line = ""
            if (i < this.rows.length) {
                const sel = i == this.selected
                line = sel ? text("▌ ", { color: focused ? t.primary : t.muted }) : "  "
                for (let c = 0; c < this.columns.length; c++) {
                    if (c > 0) { line = line + " " }
                    const cell = c < this.rows[i].length ? this.rows[i][c] : ""
                    line = line + text(fitWidth(cell, ws[c], this.columns[c].align ?? "left"), { color: sel ? t.fg : (c == 0 ? t.fg : t.muted), bold: sel && focused })
                }
                line = fitWidth(line, w)
                if (sel) {
                    line = paintBg(line, t.selection)
                } else if (this.zebra && i % 2 == 1) {
                    line = paintBg(line, t.surface)
                }
            }
            out.push(fitWidth(line, w) + (needBar ? bar[r] : ""))
        }
        return out
    }
}
