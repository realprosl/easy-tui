import * as tui from "easy-tui/tui"

const caja = tui.box([tui.text("Hola mundo", { color: tui.Color.CYAN_400, bold: true })], { title: "easy-tui" })
for (const linea of caja) print(linea)
