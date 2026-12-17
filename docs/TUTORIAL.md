# Tutorial de easy-tui

easy-tui es una librería para construir interfaces de terminal (TUI) modernas
en el dialecto Estatic, compilado con `etsc`. Todo se construye a partir de un
único widget básico, `text()`, que aplica color, fondo y estilo a un texto. El
resto de widgets (cajas, tablas, formularios, gráficos…) solo combinan llamadas
a `text()` y colocan el resultado en líneas.

Este documento explica cómo funciona la librería por dentro y qué hace cada
enum, tipo, función y clase.

---

## Índice

1. [Primeros pasos](#1-primeros-pasos)
2. [Ideas clave](#2-ideas-clave)
3. [Colores y estilos: `Color`, `BgColor`, `StyleText`, `ConfigText`](#3-colores-y-estilos)
4. [El widget básico: `text()` y sus atajos](#4-el-widget-básico-text)
5. [Utilidades ANSI y medida de texto (`ansi.ts`)](#5-utilidades-ansi-y-medida-de-texto)
6. [Temas (`theme.ts`)](#6-temas)
7. [Composición de bloques (`layout.ts`)](#7-composición-de-bloques)
8. [Contenedores: `box`, `panel`, `divider`](#8-contenedores)
9. [Etiquetas: `badge`, `tag`, `pill`, `kbd`, `keyHints`, `avatar`](#9-etiquetas)
10. [Botones](#10-botones)
11. [Progreso y spinners](#11-progreso-y-spinners)
12. [Gráficos](#12-gráficos)
13. [Navegación y estado: cabecera, barra de estado, breadcrumb…](#13-navegación-y-estado)
14. [Feedback: alertas, toasts y modales](#14-feedback)
15. [Teclado (`keys.ts`)](#15-teclado)
16. [Widgets interactivos](#16-widgets-interactivos)
17. [Foco (`FocusRing`)](#17-foco)
18. [La aplicación: `run` y el bucle de eventos (`app.ts`)](#18-la-aplicación)
19. [Receta: componentes al estilo React](#19-receta-componentes-al-estilo-react)
20. [Particularidades del dialecto a tener en cuenta](#20-particularidades-del-dialecto)
21. [Rendimiento](#21-rendimiento)

---

## 1. Primeros pasos

### Estructura del proyecto

```
tui.ts                    entrada: import * as tui from "easy-tui/tui"
react.ts                  entrada: import { … } from "easy-tui/react"
estatic.config.json       manifiesto de la librería ("name": "easy-tui")
examples/
  counter/                contador al estilo React (useState, Row/Column)
  hello/                  hola mundo con la API de primitivas
lib/
  index.ts                re-exporta todo (lo que expone tui.ts)
  ansi.ts                 secuencias ANSI, medida y recorte de texto
  theme.ts                temas y variantes semánticas
  layout.ts               composición de bloques (vstack, hstack, overlay…)
  keys.ts                 decodificación de teclado
  focus.ts                anillo de foco
  app.ts                  pantalla completa y bucle de eventos (run)
  types/
    colors.ts             enums Color y BgColor (paleta tipo Tailwind)
    styles.ts             enum StyleText (negrita, cursiva…)
    core.ts               ConfigText y DefaultConfigText
  react/                  hooks, mount y componentes (lo que expone react.ts)
  widgets/
    text.ts               text() y derivados (heading, paragraph…)
    box.ts                box, panel, divider, vdivider
    badge.ts              badge, tag, pill, kbd, keyHints, avatar
    button.ts             button, ButtonGroup
    progress.ts           progressBar, meter, gauge, Spinner
    charts.ts             sparkline, barChart, columnChart
    nav.ts                header, statusBar, breadcrumb, keyValue, scrollbar, dots
    feedback.ts           alert, Toasts, modal, showModal, confirmDialog
    input.ts              TextInput
    list.ts               ListView, LogView
    table.ts              Table
    tabs.ts               Tabs
    form.ts               Checkbox, Switch, RadioGroup, Slider, Select
    tree.ts               TreeView
    palette.ts            CommandPalette
```

### Instalar

En tu proyecto:

```bash
etsc install https://github.com/realprosl/easy-tui          # la última versión vX.Y.Z
etsc install https://github.com/realprosl/easy-tui 0.1.0
```

### Compilar y ejecutar

```bash
cd examples/counter
etsc build main.ts --config estatic.config.json --release   # recomendado (ver "Rendimiento")
./build/counter        # q o ctrl+c para salir
```

Sin `--release` el C++ se compila con `-O0`: compila antes desde cero, pero cada
frame tarda ~50–100 veces más y la interfaz se nota lenta al teclear.

### Importar la librería

Todo está disponible desde una única entrada:

```ts
import * as tui from "easy-tui/tui"
```

También puedes importar módulos concretos (`import { box } from "easy-tui/lib/widgets/box"`).

### Hola mundo (sin pantalla completa)

Los widgets devuelven strings o arrays de strings, así que se pueden imprimir
directamente con `print`:

```ts
import * as tui from "easy-tui/tui"

const tabla = new tui.Table([{ title: "Nombre" }, { title: "Edad", align: "right" }], [["Ana", "34"], ["Luis", "27"]])
const izquierda = tui.box(tui.paragraph("Hola desde easy-tui. Esto es un párrafo que se ajusta solo.", { width: 24 }), { title: "Texto" })
const derecha = tui.box(tabla.view(24, 4, false), { title: "Tabla" })
const pantalla = tui.vstack([
    [tui.text("Hola mundo", { color: tui.Color.CYAN_400, bold: true, underline: true })],
    tui.hstack([izquierda, derecha], 2),
    [tui.badge("OK", "success") + " " + tui.tag("en línea", "success")]
], 1)
for (let i = 0; i < pantalla.length; i++) { print(pantalla[i]) }
```

Resultado:

```
Hola mundo

╭─ Texto ──────────────────╮  ╭─ Tabla ──────────────────╮
│ Hola desde easy-tui.  │  │   Nombre            Edad │
│ Esto es un párrafo que   │  │ ──────────────────────── │
│ se ajusta solo.          │  │ ▌ Ana                 34 │
╰──────────────────────────╯  │   Luis                27 │
                              ╰──────────────────────────╯

 OK  ● en línea
```

### Mi primera aplicación interactiva

```ts
import * as tui from "easy-tui/tui"

class Contador {
    n: number = 0
    spinner: tui.Spinner = new tui.Spinner("dots")

    // Dibuja la pantalla completa.
    view(width: number, height: number): string[] {
        const contenido: string[] = [
            tui.heading("Mi primera TUI"),
            "",
            tui.text("Valor: ", { color: tui.theme().muted }) + tui.text(numberToString(this.n), { bold: true }),
            tui.progressBar(this.n / 10, { width: 30 }),
            "",
            this.spinner.view("trabajando…"),
            "",
            tui.keyHints([["↑/↓", "cambiar"], ["q", "salir"]])
        ]
        const caja = tui.box(contenido, { title: "Contador", width: 40, focused: true })
        return tui.center(caja, width, height)
    }

    // Procesa una tecla. Devolver false cierra la aplicación.
    update(k: tui.Key): boolean {
        if (k.name == "up") { this.n = Math.min(10, this.n + 1) }
        if (k.name == "down") { this.n = Math.max(0, this.n - 1) }
        if (tui.isKey(k, "q")) { return false }
        return true
    }

    // Se llama periódicamente. Devolver true repinta (animaciones).
    tick(now: number): boolean {
        return this.spinner.tick(now)
    }
}

const app: rc<Contador> = new Contador()
tui.run(app)
```

---

## 2. Ideas clave

### Todo es texto con escapes ANSI

`text("hola", { color: Color.RED_500 })` devuelve un string con la secuencia
de color delante, el texto y `\x1b[0m` (RESET) detrás. Los widgets combinan
estos fragmentos concatenándolos.

### Bloques: `string[]`

Un widget de varias líneas devuelve un **bloque**: un array con una entrada por
línea. Los widgets intentan que todas las líneas tengan el mismo ancho visible,
y las funciones de `layout.ts` (`vstack`, `hstack`, `fit`, `overlay`…) los
combinan como rectángulos. El tipo `Block` es un alias de `string[]`.

### Ancho visible ≠ longitud

En el dialecto, `s.length` cuenta **bytes UTF-8** (`"año".length` es 4) y además
los strings llevan escapes ANSI que no ocupan columnas. Por eso nunca se usa
`.length` para maquetar: se usa `visibleWidth(s)`, que ignora los escapes y
cuenta columnas reales (los emoji y caracteres CJK ocupan 2).

### Widgets sin estado y con estado

- **Funciones** (`box`, `badge`, `progressBar`, `alert`…): reciben datos y
  devuelven texto. No recuerdan nada.
- **Clases** (`TextInput`, `ListView`, `Table`, `Tabs`, `Select`…): guardan
  estado (cursor, selección, scroll). Todas siguen el mismo patrón:
  - `handleKey(k: Key): boolean` procesa una tecla y devuelve `true` si la usó.
  - `view(...)` devuelve el texto según el estado actual y si tiene el foco.
  - Los eventos ("se pulsó enter") se exponen como campos que lees y reinicias:
    `activated`, `pressed`, `submitted`, `chosen`.

### El tema decide los colores

Los widgets no usan colores fijos sino roles (`primary`, `muted`, `danger`…)
del **tema activo**. Cambiar de tema con `setTheme(lightTheme)` recolorea toda la
aplicación.

---

## 3. Colores y estilos

Fichero: `lib/types/colors.ts`, `lib/types/styles.ts`, `lib/types/core.ts`.

### `enum Color`

Colores de **primer plano** (el del texto) en RGB de 24 bits. Siguen la paleta
de Tailwind: cada familia tiene tonos del 50 (casi blanco) al 950 (casi negro).

Familias disponibles: `SLATE`, `GRAY`, `ZINC`, `NEUTRAL`, `STONE` (grises),
`RED`, `ORANGE`, `AMBER`, `YELLOW`, `LIME`, `GREEN`, `EMERALD`, `TEAL`, `CYAN`,
`SKY`, `BLUE`, `INDIGO`, `VIOLET`, `PURPLE`, `FUCHSIA`, `PINK`, `ROSE`.

Tonos: `_50`, `_100`, `_200`, `_300`, `_400`, `_500`, `_600`, `_700`, `_800`,
`_900`, `_950`. Ejemplo: `Color.EMERALD_400`, `Color.SLATE_900`.

`Color.DEFAULT` (`\x1b[39m`) restaura el color de texto por defecto del terminal.

Cada valor del enum es directamente la secuencia de escape, por ejemplo
`Color.RED_500 = "\x1b[38;2;239;68;68m"`.

### `enum BgColor`

Exactamente las mismas familias y tonos que `Color`, pero para el **fondo**
(secuencias `\x1b[48;2;r;g;bm`). `BgColor.DEFAULT` (`\x1b[49m`) restaura el fondo.

### `enum StyleText`

Estilos de texto. El soporte visual depende del emulador de terminal.

| Valor | Efecto |
|---|---|
| `NORMAL` | Reinicia todo (`\x1b[0m`) |
| `BOLD` | Negrita |
| `DIM` | Atenuado |
| `ITALIC` | Cursiva |
| `UNDERLINE` | Subrayado |
| `BLINK`, `RAPID_BLINK` | Parpadeo (poco soportado) |
| `INVERSE` | Intercambia texto y fondo |
| `HIDDEN` | Oculto |
| `STRIKETHROUGH` | Tachado |
| `DOUBLE_UNDERLINE` | Doble subrayado |
| `NORMAL_INTENSITY` | Quita negrita/atenuado |
| `NO_ITALIC`, `NO_UNDERLINE`, `NO_BLINK`, `NO_INVERSE`, `NO_HIDDEN`, `NO_STRIKETHROUGH` | Desactivan el estilo correspondiente |

### `interface ConfigText`

Configuración que acepta `text()`. Todos los campos son opcionales.

| Campo | Tipo | Significado |
|---|---|---|
| `color` | `Color` | Color del texto. Por defecto `Color.DEFAULT`. |
| `bgcolor` | `BgColor` | Color de fondo. Sin él, el texto hereda el fondo del contenedor. |
| `style` | `StyleText` | Un estilo base. Por defecto `StyleText.NORMAL`. |
| `bold`, `dim`, `italic`, `underline`, `inverse`, `strike` | `boolean` | Atajos para **combinar** estilos además de `style`. |

```ts
text("Importante", { color: Color.ROSE_400, bold: true, underline: true })
```

### `interface _ConfigText` y `DefaultConfigText(config)`

`DefaultConfigText` rellena los valores por defecto de un `ConfigText` y devuelve
un `_ConfigText` con todos los campos resueltos: `color`, `bgcolor` y `style`
(este último ya es un string con todos los estilos combinados). Lo usa `text()`
internamente; normalmente no lo llamarás tú.

---

## 4. El widget básico: `text()`

Fichero: `lib/widgets/text.ts`.

### `text(value: string, config: ConfigText = {}): string`

El ladrillo de toda la librería. Devuelve `estilo + color + fondo + valor + RESET`.

- Termina **siempre** con RESET, así un fragmento nunca "contamina" al siguiente.
- Si no se indica `bgcolor`, **no emite fondo**: el texto hereda el fondo del
  panel o fila en la que está. Esto es lo que permite poner texto coloreado
  dentro de un panel con fondo o de una fila seleccionada.

```ts
const saludo = text("Hola", { color: Color.CYAN_400, bold: true })
const aviso = text(" BETA ", { color: Color.SLATE_950, bgcolor: BgColor.AMBER_400 })
print(saludo + " " + aviso)
```

### `line(parts: string[]): string`

Azúcar para concatenar fragmentos: `line([a, b, c])` equivale a `a + b + c`.

### Atajos con colores del tema

| Función | Qué hace |
|---|---|
| `heading(value)` | Negrita con el color `primary` del tema. Para títulos. |
| `muted(value)` | Color `muted`: texto secundario, pistas. |
| `success(value)` | Color `success` (verde). |
| `warning(value)` | Color `warning` (ámbar). |
| `danger(value)` | Color `danger` (rojo). |
| `info(value)` | Color `info` (azul). |

### `paragraph(value: string, config: ParagraphConfig): string[]`

Párrafo con ajuste de línea por palabras. Devuelve un bloque en el que cada
línea mide exactamente `width` columnas. Respeta los `\n` del texto y parte las
palabras más largas que el ancho.

`ParagraphConfig`:

| Campo | Tipo | Significado |
|---|---|---|
| `width` | `number` | Obligatorio. Ancho de cada línea. |
| `align` | `Align` | `"left"` (defecto), `"center"` o `"right"`. |
| `color` | `Color` | Color del texto (defecto: `theme().fg`). |
| `italic` | `boolean` | Cursiva. |

---

## 5. Utilidades ANSI y medida de texto

Fichero: `lib/ansi.ts`. Son la base de todo el maquetado.

### Constantes

| Constante | Secuencia | Uso |
|---|---|---|
| `ESC` | `\x1b` | Carácter de escape. |
| `RESET` | `\x1b[0m` | Quita colores y estilos. |
| `CLEAR_SCREEN` | `\x1b[2J` | Borra la pantalla. |
| `CLEAR_LINE_END` | `\x1b[K` | Borra hasta el final de la línea. |
| `HIDE_CURSOR` / `SHOW_CURSOR` | `\x1b[?25l` / `\x1b[?25h` | Oculta/muestra el cursor. |
| `ALT_SCREEN_ON` / `ALT_SCREEN_OFF` | `\x1b[?1049h` / `\x1b[?1049l` | Entra/sale de la pantalla alternativa (al salir, el terminal recupera lo que había). |
| `HOME` | `\x1b[H` | Cursor a la esquina superior izquierda. |

### Funciones de color y cursor

- `moveTo(row, col): string` — secuencia que mueve el cursor (ambos desde 1).
- `fgRgb(r, g, b): string` — color de texto con cualquier RGB, fuera de la paleta.
- `bgRgb(r, g, b): string` — color de fondo con cualquier RGB.

```ts
print(fgRgb(255, 105, 180) + "rosa personalizado" + RESET)
```

### Medida

- `charWidth(cp: number): number` — columnas que ocupa un code point: 0 para
  caracteres de control y combinantes, 2 para anchos (CJK, emoji), 1 para el resto.
- `visibleWidth(s: string): number` — columnas que ocupa `s` en pantalla,
  ignorando los escapes ANSI. **Úsalo siempre en lugar de `.length`.**
- `stripAnsi(s: string): string` — `s` sin ninguna secuencia de escape.

```ts
visibleWidth(text("añ─🎉", { bold: true }))   // 5  (a, ñ, ─ = 1 cada uno; 🎉 = 2)
```

### Recorte y ajuste

- `sliceVisible(s, start, end): string` — columnas `[start, end)` de `s`.
  Conserva los escapes, así que el trozo mantiene sus colores. Si el corte parte
  un carácter ancho, lo sustituye por un espacio.
- `truncate(s, width, ellipsis = "…"): string` — recorta a `width` columnas
  añadiendo `…` si no cabía.
- `fitWidth(s, width, align = "left"): string` — devuelve `s` con
  **exactamente** `width` columnas: recorta si sobra y rellena con espacios si
  falta, alineando a la izquierda, centro o derecha. Es la función más usada.
- `wrapText(text, width): string[]` — ajuste de línea por palabras de texto
  plano (base de `paragraph`).
- `paintBg(line, bg): string` — pinta el fondo de una línea completa. Vuelve a
  aplicar el fondo después de cada RESET interno, porque cada `text()` termina
  con RESET y, sin esto, el fondo se cortaría tras el primer fragmento.

### Tipos

- `type Align = "left" | "center" | "right"` — alineación horizontal.
- `type VAlign = "top" | "middle" | "bottom"` — alineación vertical.

---

## 6. Temas

Fichero: `lib/theme.ts`.

### `interface Theme`

Roles de color que usan los widgets:

| Campo | Tipo | Para qué se usa |
|---|---|---|
| `name` | `string` | Nombre ("dark", "light"). |
| `fg` | `Color` | Texto normal. |
| `muted` | `Color` | Texto secundario. |
| `subtle` | `Color` | Bordes, separadores, pistas poco importantes. |
| `primary` | `Color` | Color de marca: foco, títulos, selección. |
| `accent` | `Color` | Segundo color de énfasis (atajos, gráficos). |
| `success`, `warning`, `danger`, `info` | `Color` | Estados semánticos. |
| `onAccent` | `Color` | Texto sobre fondos de color (badges, botones). |
| `bg` | `BgColor` | Fondo general. |
| `surface` | `BgColor` | Fondo de paneles, modales, barras. |
| `selection` | `BgColor` | Fondo de la fila seleccionada. |
| `primaryBg`, `successBg`, `warningBg`, `dangerBg`, `infoBg` | `BgColor` | Fondos de badges y botones según variante. |
| `trackBg` | `BgColor` | Pista vacía de barras de progreso y sliders. |

### Temas incluidos

- `darkTheme` — fondo oscuro, acento violeta (activo por defecto).
- `lightTheme` — para terminales claros.

### Funciones

- `theme(): Theme` — devuelve el tema activo. Úsalo en tus propias vistas:
  `text("x", { color: theme().muted })`.
- `setTheme(t: Theme): void` — cambia el tema de toda la aplicación.

Crear un tema propio es tan sencillo como declarar un objeto `Theme`:

```ts
const solarizado: tui.Theme = {
    name: "solar", fg: tui.Color.STONE_200, muted: tui.Color.STONE_400, subtle: tui.Color.STONE_600,
    primary: tui.Color.AMBER_400, accent: tui.Color.TEAL_400, success: tui.Color.LIME_400,
    warning: tui.Color.ORANGE_400, danger: tui.Color.RED_400, info: tui.Color.SKY_400,
    onAccent: tui.Color.STONE_950, bg: tui.BgColor.DEFAULT, surface: tui.BgColor.STONE_900,
    selection: tui.BgColor.STONE_700, primaryBg: tui.BgColor.AMBER_400, successBg: tui.BgColor.LIME_400,
    warningBg: tui.BgColor.ORANGE_400, dangerBg: tui.BgColor.RED_400, infoBg: tui.BgColor.SKY_400,
    trackBg: tui.BgColor.STONE_800
}
tui.setTheme(solarizado)
```

### Variantes

- `type Variant = "primary" | "success" | "warning" | "danger" | "info" | "neutral"`
  — intención semántica que aceptan badges, botones, alertas, barras…
- `variantColor(v: Variant): Color` — color de texto de la variante en el tema activo.
- `variantBg(v: Variant): BgColor` — color de fondo de la variante (`neutral` usa `selection`).

---

## 7. Composición de bloques

Fichero: `lib/layout.ts`. Recuerda: un bloque es un `string[]`, una línea por elemento.

| Función | Qué hace |
|---|---|
| `blockWidth(b): number` | Ancho visible de la línea más ancha. |
| `normalize(b, width, align = "left")` | Ajusta cada línea a `width` columnas con `fitWidth`. |
| `blank(width, height)` | Bloque vacío (espacios) de ese tamaño. |
| `vstack(blocks, gap = 0, align = "left")` | Apila bloques en vertical con `gap` líneas en blanco entre ellos; iguala anchos. |
| `hstack(blocks, gap = 1, valign = "top")` | Pone bloques lado a lado con `gap` columnas; iguala alturas. |
| `fitHeight(b, height, valign = "top")` | Recorta o rellena hasta `height` líneas. |
| `fit(b, width, height, align, valign)` | Ajusta exactamente a `width` × `height`. |
| `center(b, width, height)` | Centra el bloque en un área (útil para pantallas de bienvenida). |
| `pad(b, top, right, bottom, left)` | Añade márgenes interiores. |
| `background(b, bg)` | Pinta el fondo de todo el bloque (`bg` es un `BgColor`). |
| `overlay(base, top, x, y)` | Superpone `top` sobre `base` con su esquina en (x, y) (desde 0). Es lo que usan los modales, toasts y la paleta de comandos. |
| `split(total, weights, gap = 1): number[]` | Reparte un ancho en columnas proporcionales. `split(100, [1, 2])` → aprox. un tercio y dos tercios, descontando los huecos. |
| `append(dst, src)` | Añade todas las líneas de `src` al final de `dst` (que debe ser una variable `let`). |

Ejemplo de maquetación en dos columnas que ocupan todo el ancho:

```ts
const cols = tui.split(width, [1, 2], 1)
const menu = tui.box(lista.view(cols[0] - 4, 10, true), { width: cols[0], title: "Menú" })
const detalle = tui.panel(tui.paragraph(texto, { width: cols[1] - 4 }), { width: cols[1], title: "Detalle" })
const cuerpo = tui.hstack([menu, detalle], 1)
```

---

## 8. Contenedores

Fichero: `lib/widgets/box.ts`.

### `type BorderStyle`

`"rounded"` (╭╮, por defecto), `"single"` (┌┐), `"double"` (╔╗), `"heavy"` (┏┓),
`"ascii"` (+-|) y `"none"` (sin borde visible, pero ocupa el mismo espacio).

### `interface BorderChars` y `borderChars(style)`

`BorderChars` contiene los caracteres de un estilo de borde: esquinas `tl`, `tr`,
`bl`, `br`; líneas `h` (horizontal) y `v` (vertical); y uniones `lt` (├) y `rt`
(┤) para separadores interiores. `borderChars(style)` los devuelve; sirve para
dibujar tus propios marcos con el mismo estilo.

### `box(content: string[], config: BoxConfig = {}): string[]`

Rodea un bloque con un borde. Ajusta cada línea del contenido al ancho interior.

`BoxConfig`:

| Campo | Tipo | Defecto | Significado |
|---|---|---|---|
| `width` | `number` | contenido + bordes + márgenes | Ancho total **incluido el borde**. |
| `height` | `number` | el del contenido | Alto total incluido el borde; recorta o rellena. |
| `title` | `string` | — | Título incrustado en el borde superior. |
| `titleAlign` | `Align` | `"left"` | Posición del título. |
| `footer` | `string` | — | Texto en el borde inferior (atajos, contador…). |
| `footerAlign` | `Align` | `"right"` | Posición del pie. |
| `border` | `BorderStyle` | `"rounded"` | Estilo del borde. |
| `borderColor` | `Color` | `subtle` (o `primary` con foco) | Color del borde. |
| `focused` | `boolean` | `false` | Resalta borde y título con `primary`. |
| `paddingX` | `number` | `1` | Espacio interior a izquierda y derecha. |
| `paddingY` | `number` | `0` | Líneas vacías arriba y abajo. |
| `bg` | `BgColor` | sin fondo | Fondo del interior. |
| `align` | `Align` | `"left"` | Alineación del contenido. |

El ancho interior disponible para el contenido es `width - 2 - 2 * paddingX`
(con el padding por defecto, `width - 4`).

### `panel(content, config = {})`

Igual que `box` pero con el fondo `surface` del tema. Útil para separar
visualmente zonas de la pantalla.

### `divider(width, config: DividerConfig = {}): string`

Línea horizontal. Con etiqueta queda `── Sección ─────────`.

`DividerConfig`: `label` (texto), `align` (posición de la etiqueta), `char`
(carácter de la línea, `"─"` por defecto) y `color`.

### `vdivider(height, color?): string[]`

Línea vertical de `height` caracteres `│`, para separar columnas en un `hstack`.

---

## 9. Etiquetas

Fichero: `lib/widgets/badge.ts`. Todas devuelven un `string` de una línea.

| Función | Aspecto | Uso |
|---|---|---|
| `badge(label, variant = "primary")` | ` NEW ` sobre fondo de color, negrita | Estados, versiones, entornos. |
| `tag(label, variant)` | `● online` | Estado de servicios. |
| `pill(label, variant)` | `▐beta▌` con extremos redondeados | Etiquetas compactas. |
| `kbd(key)` | ` ctrl+s ` con fondo | Mostrar una tecla. |
| `keyHints(hints, width = 0)` | `↑↓ mover · ⏎ abrir · q salir` | Barra de atajos. `hints` es un array de pares `[tecla, descripción]`; si das `width`, recorta. |
| `avatar(name, variant)` | ` AL ` | Iniciales (hasta 2) de un nombre. |

---

## 10. Botones

Fichero: `lib/widgets/button.ts`.

### `button(label, config: ButtonConfig = {}): string`

Botón de una línea. Con foco se rellena con el color de su variante y lleva
bordes de medio bloque; sin foco tiene fondo neutro.

`ButtonConfig`: `variant` (`Variant`), `focused`, `disabled` (gris, sin resaltar),
`width` (por defecto, etiqueta + 4) y `ghost` (sin fondo cuando no tiene foco,
para botones secundarios).

### `class ButtonGroup`

Fila de botones navegable.

- `constructor(labels: string[], variants: Variant[] = [])`
- Campos: `labels`, `variants`, `selected` (índice con el foco), `pressed`
  (índice pulsado con enter/espacio o `-1`).
- `handleKey(k)`: ←/→ y tab/shift+tab mueven la selección; enter o espacio
  ponen `pressed = selected`.
- `view(focused: boolean): string`

Patrón de uso:

```ts
this.botones.handleKey(k)
if (this.botones.pressed == 0) { this.guardar() }
this.botones.pressed = -1      // reinicia el evento
```

---

## 11. Progreso y spinners

Fichero: `lib/widgets/progress.ts`. Los valores de progreso van de 0 a 1.

- `percent(value): string` — `0.657` → `"66%"`.
- `progressBar(value, config: ProgressConfig): string` — barra con precisión de
  1/8 de celda (`██████▌`). `ProgressConfig`: `width` (obligatorio, total
  incluido el porcentaje), `variant`, `color` (prioridad sobre la variante),
  `showPercent` (por defecto `true`).
- `meter(value, segments = 10, variant = "primary"): string` — medidor
  segmentado `▰▰▰▱▱▱`.
- `gauge(label, value, width, warnAt = 0.7, dangerAt = 0.9): string[]` — dos
  líneas: etiqueta con porcentaje y barra. Cambia a `warning` al superar
  `warnAt` y a `danger` al superar `dangerAt`.

### `type SpinnerKind`

Animaciones disponibles: `"dots"` (⠋⠙⠹, por defecto), `"line"` (-\|/), `"arc"`
(◜◠◝), `"bounce"` (⠁⠂⠄), `"pulse"` (█▓▒░) y `"moon"` (◐◓◑◒).

### `class Spinner`

- `constructor(kind: SpinnerKind = "dots", intervalMs = 80)`
- Campos: `frames`, `frame`, `intervalMs`, `last`, `active` (si es `false`
  muestra ✔ en verde: tarea terminada).
- `tick(now: number): boolean` — avanza un frame si pasó el intervalo; devuelve
  `true` si cambió. Llámalo desde el `tick` de tu aplicación y devuelve su
  resultado para que se repinte.
- `view(label = "", variant = "primary"): string`

---

## 12. Gráficos

Fichero: `lib/widgets/charts.ts`.

- `sparkline(values, width, color?): string` — minigráfico de una línea con los
  últimos `width` valores (`▁▂▄▆█▆▃`). Escala entre el mínimo y el máximo.
- `barChart(items: BarItem[], width): string[]` — barras horizontales con
  etiqueta y valor. Si un elemento no lleva color, se toma de una paleta
  rotatoria del tema.
- `columnChart(values, height, color?, gap = 1): string[]` — columnas
  verticales con precisión de 1/8 de celda.

`interface BarItem`: `label: string`, `value: number`, `color?: Color`.

---

## 13. Navegación y estado

Fichero: `lib/widgets/nav.ts`.

| Función | Qué devuelve |
|---|---|
| `header(title, right, width)` | Cabecera de la app (`◆ título` a la izquierda, `right` a la derecha) con fondo `surface`. |
| `statusBar(left, right, width)` | Barra de estado. `left` y `right` son arrays de fragmentos ya coloreados; los de la izquierda se separan con `│` y los de la derecha se alinean al final. |
| `modeTag(label)` | Indicador de modo estilo vim (` NORMAL `) para la barra de estado. |
| `breadcrumb(items, width = 0)` | Ruta `inicio › ajustes › red` con el último elemento resaltado. |
| `keyValue(pairs, width, keyWidth = 0)` | Bloque de pares clave/valor alineados. Con `keyWidth = 0` calcula el ancho de la columna de claves. |
| `scrollbar(total, visible, offset, height)` | Barra de desplazamiento vertical (`│` pista y `┃` posición). Si todo cabe, devuelve espacios. |
| `dots(count, active)` | Indicador de páginas `○ ● ○ ○`. |

---

## 14. Feedback

Fichero: `lib/widgets/feedback.ts`.

### `variantIcon(v: Variant): string`

Icono de cada variante: ✔ success, ▲ warning, ✖ danger, ℹ info, ● resto.

### `alert(message, config: AlertConfig): string[]`

Alerta con barra lateral de color e icono. Con `title`, el título va en negrita
y el mensaje debajo, atenuado. `AlertConfig`: `width` (obligatorio), `variant`
(por defecto `"info"`), `title`.

### `class Toasts`

Notificaciones temporales apiladas en la esquina inferior derecha.

- `constructor(durationMs = 3000, width = 36)`
- `push(message, variant = "info", now = 0)` — añade una notificación (con
  `now = 0` usa la hora actual).
- `tick(now): boolean` — borra las caducadas; devuelve `true` si cambió algo.
- `isEmpty(): boolean`
- `render(screen, width, height): string[]` — dibuja los toasts encima de la pantalla.

```ts
// en tick():   if (this.toasts.tick(now)) { dirty = true }
// en view():   screen = this.toasts.render(screen, width, height)
// en cualquier parte:   this.toasts.push("Guardado", "success")
```

### Modales

- `modal(content, config: ModalConfig = {}): string[]` — caja con fondo
  `surface`, borde del color de la variante y márgenes. `ModalConfig`: `title`,
  `width`, `footer`, `variant`.
- `showModal(screen, dialog, width, height, dim = true): string[]` — superpone
  `dialog` centrado sobre la pantalla. Con `dim` atenúa lo que queda detrás.
- `confirmDialog(title, message, buttonsLine, width = 44, variant = "warning")`
  — diálogo de confirmación listo para `showModal`; `buttonsLine` suele ser
  `miButtonGroup.view(true)`.

Los modales no tienen estado propio: tu aplicación guarda qué modal está abierto
(por ejemplo un campo `modalKind: string`) y en `update` envía las teclas al
modal mientras esté abierto.

---

## 15. Teclado

Fichero: `lib/keys.ts`.

### `interface Key`

| Campo | Significado |
|---|---|
| `name` | `"char"` para un carácter normal; si no: `"enter"`, `"escape"`, `"tab"`, `"backspace"`, `"delete"`, `"insert"`, `"up"`, `"down"`, `"left"`, `"right"`, `"home"`, `"end"`, `"pageup"`, `"pagedown"`, `"space"`, `"f1"`…`"f12"`; con ctrl+letra es la letra (`"c"` en ctrl+c). |
| `ch` | El carácter escrito (UTF-8) cuando `name` es `"char"` o `"space"`. |
| `ctrl`, `alt`, `shift` | Modificadores. shift+tab llega como `name: "tab", shift: true`. |

### Funciones

- `parseKeys(data: string): Key[]` — convierte un bloque leído de stdin en
  teclas. Un bloque puede traer varias (al pegar texto o con repetición rápida).
  Entiende secuencias CSI/SS3 (flechas, F1–F12, inicio/fin…), modificadores de
  xterm (ctrl/alt/shift + flechas), ctrl+letra y alt+carácter.
- `makeKey(name, ch = "", ctrl = false, alt = false, shift = false): Key` — crea
  una tecla (útil en pruebas).
- `keyLabel(k): string` — representación legible: `"ctrl+c"`, `"shift+tab"`, `"a"`.
- `isKey(k, label): boolean` — compara con una etiqueta: `isKey(k, "ctrl+s")`.

Nota: si `ESC` llega pegado a otro carácter en el mismo bloque se interpreta como
alt+carácter, igual que hacen los terminales.

---

## 16. Widgets interactivos

Todos siguen el patrón `handleKey(k): boolean` + `view(...)`. El parámetro
`focused` de `view` cambia el aspecto (borde/selección en color `primary`).

### `TextInput` (`input.ts`)

Campo de texto de una línea.

| Miembro | Descripción |
|---|---|
| `constructor(placeholder = "", value = "")` | |
| `value: string` | Texto actual. |
| `cursor: number` | Posición del cursor en **bytes** (siempre al inicio de un carácter UTF-8). |
| `placeholder: string` | Texto gris cuando está vacío. |
| `mask: string` | Carácter de máscara para contraseñas (`"•"`); vacío = sin máscara. |
| `maxLength: number` | Máximo de caracteres; 0 = sin límite. |
| `submitted: boolean` | Se pone a `true` al pulsar enter. Léelo y reinícialo. |
| `setValue(v)`, `clear()`, `insert(s)`, `deleteWord()` | Modificación programática. |
| `handleKey(k)` | Edición: caracteres, backspace, supr, ←/→, inicio/fin, ctrl+←/→ (por palabras), ctrl+a/e (inicio/fin), ctrl+u/k (borrar hasta inicio/fin), ctrl+w (borrar palabra). |
| `view(width, focused): string` | Una línea con scroll horizontal para que el cursor siempre se vea. |
| `viewBox(width, focused, label = "")` | Versión con borde y etiqueta (3 líneas). |

Helpers exportados: `prevChar(s, i)` y `nextChar(s, i)` devuelven el inicio del
carácter UTF-8 anterior/siguiente a la posición de byte `i`.

### `ListView` (`list.ts`)

Lista navegable con selección simple o múltiple y scroll.

| Miembro | Descripción |
|---|---|
| `constructor(items: string[], multi = false)` | |
| `items`, `details` | Elementos y texto opcional atenuado a la derecha de cada uno. |
| `selected`, `offset` | Elemento seleccionado y primer elemento visible. |
| `multi`, `checked` | Selección múltiple: espacio marca/desmarca; `checked[i]` indica si está marcado. |
| `activated` | Índice activado con enter, o `-1`. |
| `setItems(items)`, `current()`, `move(delta)` | |
| `handleKey(k)` | ↑/↓ o j/k, re/av pág, inicio/fin o g/G, espacio, enter. |
| `view(width, height, focused): string[]` | Con marcador `▌`, fondo de selección y scrollbar automática. |

`scrollInto(selected, offset, height): number` calcula el `offset` mínimo para
que `selected` sea visible (lo usan lista, tabla y árbol).

### `LogView` (`list.ts`)

Visor de texto que crece, como `tail -f`.

- `constructor(maxLines = 1000)` — conserva como mucho `maxLines` líneas.
- `append(line)` — añade una línea (puede llevar colores).
- `follow` — mientras sea `true` la vista se pega al final. Al subir con ↑ se
  pausa; `end` (o bajar hasta el final) lo reactiva.
- `handleKey(k)` — ↑/↓, re/av pág, inicio, fin.
- `view(width, height): string[]`

### `Table` (`table.ts`)

Tabla con cabecera, columnas automáticas, filas cebra, selección, scroll y ordenación.

`interface TableColumn`: `title`, `width?` (fijo; sin él se calcula con el contenido),
`align?`.

| Miembro | Descripción |
|---|---|
| `constructor(columns: TableColumn[], rows: string[][])` | |
| `rows`, `selected`, `offset` | |
| `zebra` | Alterna el fondo de las filas (por defecto `true`). |
| `sortColumn`, `sortAsc` | Columna de ordenación (`-1` = ninguna) y sentido. |
| `activated` | Fila activada con enter, o `-1`. |
| `setRows(rows)` | Sustituye los datos manteniendo la ordenación. |
| `currentRow(): string[]` | Fila seleccionada. |
| `sortBy(col)` | Ordena por esa columna; si ya lo estaba, invierte el sentido. Los valores numéricos se comparan como números. |
| `handleKey(k)` | ↑/↓ j/k, re/av pág, inicio/fin, enter, `s` (ordenar por la siguiente columna), `S` (invertir sentido). |
| `columnWidths(width): number[]` | Anchos calculados: reduce la columna más ancha si no cabe y da lo sobrante a la última. |
| `view(width, height, focused)` | `height` incluye la cabecera y su línea separadora. |

### `Tabs` (`tabs.ts`)

- `constructor(labels: string[])`; campos `labels`, `active`.
- `current(): string`
- `handleKey(k)` — ←/→ cambian de pestaña; los dígitos 1–9 saltan a una.
- `view(width, focused = true): string[]` — dos líneas: las etiquetas y una
  regla con el activo subrayado `━━━`.

### Controles de formulario (`form.ts`)

**`Checkbox`** — `constructor(label, checked = false)`; campo `checked`;
espacio/enter alternan; `view(focused)` → `□ etiqueta` / `▣ etiqueta`.

**`Switch`** — interruptor on/off. `constructor(label, on = false)`; campo `on`;
espacio/enter alternan, ← apaga, → enciende; `view(focused)`.

**`RadioGroup`** — opciones excluyentes. `constructor(options, selected = 0)`;
campos `selected` (elegida) y `cursor` (resaltada); ↑/↓ mueven el cursor y
espacio/enter eligen; `current()`; `view(focused): string[]`.

**`Slider`** — valor numérico. `constructor(label, value, min = 0, max = 100, step = 1)`;
←/→ cambian en `step` (con shift o re/av pág, en 10 pasos), inicio/fin van al
mínimo/máximo; `set(v)` limita al rango; `view(width, focused)`.

**`Select`** — desplegable. `constructor(label, options, selected = 0)`.
- Cerrado: enter, espacio o ↓ lo abren.
- Abierto: ↑/↓ mueven `highlight`, enter/espacio confirman, esc cancela.
  **Mientras está abierto captura todas las teclas** (devuelve siempre `true`).
- Campos `open`, `selected`, `highlight`, `maxVisible` (opciones visibles a la vez).
- `current()`; `view(width, focused): string[]` — 1 línea cerrado, más la lista en
  una caja cuando está abierto.

### `TreeView` (`tree.ts`)

Árbol plegable con guías (`├─`, `└─`, `│`). Se guarda **aplanado**: cada nodo
lleva su profundidad y se añaden en orden de recorrido (así no hacen falta tipos
recursivos).

```ts
const t = new tui.TreeView()
t.add("src", 0, true)      // raíz, desplegada
t.add("main.ts", 1)
t.add("tui", 1, false)     // carpeta plegada
t.add("app.ts", 2)
t.add("README.md", 0)
```

| Miembro | Descripción |
|---|---|
| `labels`, `depths`, `expanded` | Datos de cada nodo. |
| `selected`, `offset`, `activated` | `activated` se fija al pulsar enter sobre una hoja. |
| `add(label, depth, expanded = false): number` | Añade un nodo y devuelve su índice. |
| `hasChildren(i)`, `parentOf(i)`, `isLast(i)` | Consultas de estructura. |
| `visible(): number[]` | Índices de los nodos visibles (antepasados desplegados). |
| `current()`, `path(): string[]` | Nodo seleccionado y su ruta desde la raíz. |
| `handleKey(k)` | ↑/↓ j/k; → o l despliega o entra; ← o h pliega o sube al padre; enter/espacio pliega o activa. |
| `view(width, height, focused)` | |

### `CommandPalette` (`palette.ts`)

Paleta de comandos con búsqueda difusa (estilo ctrl+p).

| Miembro | Descripción |
|---|---|
| `constructor(commands: string[], hints: string[] = [])` | `hints`: atajo o descripción a la derecha de cada comando. |
| `open` | Si está visible. |
| `show()`, `hide()` | Abrir (vacía la búsqueda) y cerrar. |
| `input` | El `TextInput` de búsqueda. |
| `matches`, `cursor` | Índices de los comandos que coinciden, ordenados por relevancia, y el resaltado. |
| `chosen` | Índice (en `commands`) elegido con enter, o `-1`. |
| `maxVisible` | Resultados visibles a la vez. |
| `handleKey(k)` | Escribir filtra; ↑/↓ o ctrl+p/ctrl+n mueven; enter elige; esc cierra. |
| `view(width): string[]` | Bloque listo para `overlay` o `showModal`. |

Funciones auxiliares:

- `fuzzyScore(item, query): number` — `-1` si `query` no aparece como
  subsecuencia en `item`; si aparece, una puntuación que premia letras seguidas
  y principios de palabra.
- `highlightMatch(item, query, base, hl): string` — resalta en `item` las
  letras que coinciden. `base` y `hl` son plantillas con `%s`, por ejemplo
  `text("%s", { bold: true })`.

---

## 17. Foco

Fichero: `lib/focus.ts`.

Los widgets son de clases distintas, así que `FocusRing` solo guarda **qué
índice** tiene el foco; tu aplicación decide a qué widget mandar la tecla.

- `constructor(count: number)`; campos `count` e `index`.
- `is(i)`, `focus(i)`, `next()`, `prev()`.
- `handleKey(k)` — tab y shift+tab mueven el foco.

```ts
update(k: tui.Key): boolean {
    if (this.focus.handleKey(k)) { return true }
    if (this.focus.is(0)) { this.nombre.handleKey(k) }
    if (this.focus.is(1)) { this.lista.handleKey(k) }
    return true
}

view(width: number, height: number): string[] {
    return tui.vstack([
        this.nombre.viewBox(40, this.focus.is(0), "Nombre"),
        this.lista.view(40, 8, this.focus.is(1))
    ])
}
```

---

## 18. La aplicación

Fichero: `lib/app.ts`.

### `interface Component`

Lo que necesita `run`. Se cumple **estructuralmente**: basta con que tu clase
tenga estos tres métodos (el dialecto no tiene `implements`).

| Método | Cuándo se llama | Qué debe hacer |
|---|---|---|
| `view(width, height): string[]` | Tras cada tecla, en cada tick que pida repintado y al redimensionar. | Devolver la pantalla completa (hasta `height` líneas). |
| `update(key): boolean` | Por cada tecla. | Actualizar el estado. Devolver `false` para salir. |
| `tick(now): boolean` | Cada `tickMs` milisegundos. `now` = `Date.now()`. | Avanzar animaciones/datos. Devolver `true` si hay que repintar. |

### `run<T extends Component>(app: rc<T>, options: RunOptions = {})`

Arranca la aplicación a pantalla completa:

1. Guarda la configuración del terminal (`stty -g`), activa el modo raw (las
   teclas llegan una a una y sin eco), entra en la pantalla alternativa y oculta
   el cursor.
2. Dibuja `app.view(...)`.
3. Por cada bloque de stdin: `parseKeys` → `app.update` para cada tecla →
   repinta.
4. Cada `tickMs`: llama a `app.tick(now)` y repinta si devuelve `true` o si
   cambió el tamaño del terminal.
5. Al salir (`update` devuelve `false` o ctrl+c), restaura el terminal.

**¿Por qué `rc<T>`?** En el dialecto las clases se copian por valor. Si `run`
recibiera la app por valor, el callback del teclado y el del temporizador
tendrían cada uno su propia copia y no verían los cambios del otro. Con `rc<T>`
(propiedad compartida) ambos usan el mismo objeto:

```ts
const app: rc<MiApp> = new MiApp()
tui.run(app, { tickMs: 100 })
```

`RunOptions`:

| Campo | Defecto | Significado |
|---|---|---|
| `tickMs` | `80` | Intervalo del tick en ms. |
| `ctrlCQuits` | `true` | ctrl+c termina siempre. Ponlo a `false` para gestionarlo tú. |

### Funciones de bajo nivel

Útiles si quieres montar tu propio bucle:

- `termWidth()`, `termHeight()` — tamaño del terminal (80×24 si no es un TTY).
- `enterScreen()` / `leaveScreen()` — entra en / sale del modo TUI restaurando el terminal.
- `draw(lines)` — pinta un frame. Solo reescribe las líneas que cambiaron
  respecto al anterior (repintado incremental, sin parpadeo). Si cambia el
  tamaño, borra y repinta todo.
- `invalidate()` — fuerza un repintado completo en el siguiente `draw`.
- `quit(code = 0)` — restaura el terminal y termina el proceso.

---

## 19. Receta: componentes al estilo React

`examples/counter/main.ts` es el ejemplo del proyecto: un contador escrito como componente
funcional. Todo se importa de `easy-tui/react`: hooks y `mount` están en
`lib/react/hooks.ts`, los componentes en `lib/react/components.ts` y
`Row`, `Column` y `Center` en `lib/layout.ts`. La API de clases
(`run`, `Checkbox`, `Table`…) sigue disponible en `easy-tui/tui`; las dos no se
mezclan en un mismo import porque comparten nombres.

```ts
import { useState, useKey, useTerminalSize, Box, Text, Button, Row, Column, Center, mount, exit, theme } from "easy-tui/react"

function Counter(): string[] {
    const [count, setCount] = useState(0)
    const [width, height] = useTerminalSize()

    useKey("q", () => { exit() })
    useKey("r", () => { setCount(0) })

    return Center({ width, height },
        Box({ title: "Contador", focused: true, paddingX: 2, paddingY: 1 },
            Column({ gap: 1, align: "center" },
                Text(numberToString(count), { color: theme().primary, bold: true }),
                Row({ gap: 2 },
                    Button({ label: "Decrementar", variant: "danger", onPress: () => { setCount(count - 1) } }),
                    Button({ label: "Incrementar", variant: "success", onPress: () => { setCount(count + 1) } })
                )
            )
        )
    )
}

mount(Counter)
```

**Convención**: los componentes empiezan por mayúscula, devuelven un bloque
(`string[]`) y se anidan; las funciones en minúscula (`text`, `box`, `vstack`,
`hstack`, `center`…) son las primitivas sobre las que se construyen.

**Composición**: las props van primero y los hijos después, como en
`React.createElement`. Sin opciones se pasa `{}`: `Row({}, a, b)`.

Layout y contenedores (reciben hijos después de las props):

| Componente | Props | Hace |
|---|---|---|
| `Column(props, ...hijos)` | `gap?` (líneas, 0), `align?` (`"left"`) | Apila en vertical. |
| `Row(props, ...hijos)` | `gap?` (columnas, 1), `valign?` (`"top"`) | Coloca en horizontal. |
| `Center(props, ...hijos)` | `width`, `height` | Centra en el área. |
| `Box(props, ...hijos)` | `BoxConfig` | Caja con borde. |
| `Panel(props, ...hijos)` | `BoxConfig` | Caja con fondo de superficie. |

Presentación:

| Componente | Props |
|---|---|
| `Text(valor, estilo?)`, `Heading(valor)`, `Muted(valor)`, `Kbd(tecla)` | — |
| `Paragraph` | `value`, `width`, `align?`, `color?`, `italic?` |
| `Divider` | `width`, `label?`, `align?`, `char?`, `color?` |
| `Badge`, `Tag`, `Pill`, `Avatar` | `label`, `variant?` |
| `KeyHints` | `hints: string[][]`, `width?` |
| `ProgressBar` | `value` (0..1), `width`, `variant?`, `color?`, `showPercent?` |
| `Meter` | `value`, `segments?`, `variant?` |
| `Gauge` | `label`, `value`, `width`, `warnAt?`, `dangerAt?` |
| `Spinner` | `label?`, `kind?`, `variant?`, `intervalMs?` — se anima solo |
| `Sparkline` | `values`, `width`, `color?` |
| `ColumnChart` | `values`, `height`, `color?`, `gap?` |
| `BarChart` | `items: BarItem[]`, `width` |
| `Header` | `title`, `right?`, `width` |
| `StatusBar` | `left: string[]`, `right?`, `width` |
| `Breadcrumb` | `items`, `width?` |
| `KeyValue` | `pairs: string[][]`, `width`, `keyWidth?` |
| `Alert` | `message`, `width`, `variant?`, `title?` |

Controles **controlados** (el valor llega por props y el cambio sale por
`onChange`; guárdalo con `useState`/`useText`/`useToggle`):

| Componente | Props |
|---|---|
| `Button` | `label`, `onPress`, `variant?`, `width?`, `disabled?` |
| `Checkbox` | `label`, `checked`, `onChange(b)` |
| `Switch` | `label`, `on`, `onChange(b)` |
| `Slider` | `label`, `value`, `onChange(n)`, `width`, `min?`, `max?`, `step?` |
| `Tabs` | `labels`, `active`, `onChange(i)`, `width` |
| `RadioGroup` | `options`, `selected`, `onChange(i)` |
| `Select` | `label`, `options`, `selected`, `onChange(i)`, `width` |
| `TextInput` | `value`, `onChange(s)`, `width`, `placeholder?`, `label?` (con borde), `mask?`, `maxLength?`, `onSubmit?(s)` |

Vistas con **estado propio** (selección, scroll y orden viven dentro):

| Componente | Props |
|---|---|
| `List` | `items`, `width`, `height`, `details?`, `onSelect?(i)`, `onActivate?(i)` |
| `Table` | `columns: TableColumn[]`, `rows`, `width`, `height`, `onActivate?(fila)`, `onHighlight?(fila)` — `s`/`S` ordenan |
| `Tree` | `nodes: TreeNode[]` (`label`, `depth`, `expanded?`), `width`, `height`, `onActivate?(ruta)` |

**Foco**: todo control entra en el ciclo de foco en orden de render. tab /
shift+tab lo mueven siempre; el control enfocado recibe la tecla primero
(así `q` se escribe en un `TextInput` en vez de salir); si no la consume, se
prueban los `useKey`; y si tampoco, ←/↑ y →/↓ mueven el foco.

**Importante — arrays de objetos**: declara antes, con tipo, los arrays de
objetos (`TableColumn[]`, `TreeNode[]`, `BarItem[]`) en vez de escribirlos
dentro de las props. Por un bug de etsc (ver §20) el literal inline hace que
el compilador no termine:

```ts
const columns: TableColumn[] = [{ title: "Nombre" }, { title: "Edad", align: "right" }]
Table({ columns: columns, rows: rows, width: 40, height: 10 })
```

### Componentes con estado propio

Un componente es una función que devuelve `string[]`. Con `component` recibe su
propio ámbito de hooks:

```ts
function Fila(titulo: string): string[] {
    const [abierta, setAbierta] = useState(false)
    return Button({ label: abierta ? titulo + " ▾" : titulo, onPress: () => { setAbierta(!abierta) } })
}

function Lista(): string[] {
    let filas: string[][] = []
    for (let i = 0; i < tareas.length; i++) {
        const t = tareas[i]
        filas.push(component(t.id, () => Fila(t.titulo)))
    }
    return Column({}, ...filas)
}
```

- `component(key, fn)`: el estado sigue a la `key` aunque cambie de posición, y
  el foco también.
- `component(fn)`: identificado por su posición entre hermanos sin key.
- `keepAlive(key, fn)`: igual, pero conserva el estado aunque deje de pintarse.
- Cuando deja de renderizarse se desmonta: su estado se borra.
- Se puede anidar. Fuera de `component` los hooks van por orden, como antes.

La pantalla entera se vuelve a construir en cada cambio; `draw` solo reescribe
las líneas distintas, así que no hay render por componente.

### Hooks

| Hook | Devuelve / hace |
|---|---|
| `useState(v)` | `[valor, setValor]` para `number`, `string`, `boolean`, `number[]` o `string[]`. |
| `useText(s)`, `useToggle(b)` | Igual que `useState`; se mantienen por compatibilidad. |
| `useEffect(fn, deps)` | Ejecuta `fn` tras pintar, al montar y cuando cambia `deps: string[]`. |
| `useUnmount(fn)` | Ejecuta `fn` al desmontar el componente o al salir. |
| `useContext(nombre, porDefecto)` | Valor del `provide(nombre, valor, fn)` más cercano (texto). |
| `useWidth()` | Ancho del `withWidth(n, fn)` más cercano, o el del terminal. |
| `useSlot()` | Número estable de la instancia, para estado de otros tipos en arrays propios. |
| `useKey("q", fn)` | Atajo de teclado (mismo formato que `isKey`). |
| `resetFocus()` | El foco vuelve al primer elemento enfocable. |
| `useTerminalSize()` | `[columnas, filas]`. |

### Estado global: stores

Al estilo Zustand: se declara una vez y cualquier componente lo usa sin props.

```ts
export interface AppState { usuario: string; visitas: number }
const inicial: AppState = { usuario: "ana", visitas: 0 }
export const app = createStore<AppState>(inicial)

export function visitar(): void {
    const s = getState(app)
    const siguiente: AppState = { usuario: s.usuario, visitas: s.visitas + 1 }
    setState(app, siguiente)
}
```

| Función | Hace |
|---|---|
| `createStore<T>(inicial)` | Crea el store. |
| `getState(store)` | Estado actual. |
| `setState(store, s)` | Lo sustituye y repinta. |
| `updateState(store, fn)` | `fn(actual)` devuelve el siguiente. |
| `resetState(store)` | Vuelve al inicial. |
| `subscribe(store, fn)` | Llama a `fn(estado)` tras cada cambio. |

No hacen falta selectores, porque se repinta toda la pantalla. Son funciones y
no métodos porque el dialecto no deja llamar desde otro fichero a un método que
modifique un valor importado (E3006).

### Probar sin terminal

`renderOnce(App)` devuelve las líneas y `sendInput(App, "\r")` simula teclas.
Ver `test/main.ts`.

`mount(Componente)` arranca la aplicación a pantalla completa y `exit()` la
termina. Teclas: ←/→ o tab mueven el foco, enter o espacio pulsan, ctrl+c sale
siempre.

Reglas:

- Dentro de un mismo componente, no llames hooks dentro de un `if` ni de un
  bucle de longitud variable; usa un `component` con key.
- En un bucle, copia el elemento a un `const` antes de usarlo en la función.
- Hay un solo `mount` por programa.

Ejemplo completo: `examples/todo`.

---

## 20. Particularidades del dialecto

Cosas que se descubrieron al construir la librería y conviene recordar:

- **Sin herencia ni `implements`**: las interfaces se cumplen estructuralmente.
  Para guardar widgets de clases distintas usa un índice de foco, no un array de
  interfaces.
- **Clases por valor**: para compartir estado entre callbacks usa `rc<T>` (ver `run`).
- **Las llaves son obligatorias** en `if`/`for`/`while`, aunque el cuerpo sea una
  sola sentencia.
- **Expresiones de varias líneas entre paréntesis**: una línea que termina en `+`
  o un ternario partido en varias líneas solo se acepta dentro de paréntesis:
  `return (a +\n b)`.
- **Callbacks opcionales**: un campo `onChange?: () => void` no se puede invocar.
  Por eso los widgets exponen eventos como campos (`activated`, `pressed`…).
- **`const` es profundo**: un array `const` no se puede prestar mutable (`ref<T>`);
  declara con `let` lo que pases a `append`.
- **Closures**: una closure que modifica una variable local no puede sobrevivir a
  la función (E4210); usa campos de clase o variables de nivel superior.
- **`for…of` + métodos de interfaz** sobre el elemento da E4104; recorre con índice.
- **`.length` cuenta bytes**: usa `visibleWidth` para medir.
- `indexOf` no figura entre los métodos de array que declara el dialecto (sí
  existe en strings); se usa un bucle. `number` no puede usarse como nombre de
  import: `import { parseFloat } from "estatic:number"`.
- Los identificadores solo admiten ASCII (`pestanas`, no `pestañas`).
- `stopLoop()` no cierra el proceso mientras siguen vivos stdin y el intervalo;
  por eso `quit()` termina con `process.exit`.
- Bug del compilador encontrado: una closure que hace `push` sobre un array
  local, combinada con `push` directos sobre el mismo array, produce
  `IR_INVALID: Préstamos incompatibles sobre el mismo place` (error interno de
  etsc). Se evita con `append(dst, src)`.
- Bug del compilador encontrado: un array literal de objetos escrito dentro de
  otro objeto (`f({ items: [{ title: "N" }] })`) cuando el tipo del elemento
  está declarado en un módulo que importa `lib/ansi` da un falso
  `E3001: se esperaba 'Item[]' y se encontró '{ title: string }[]'` en
  programas pequeños, y en programas grandes deja a `etsc build` en un bucle
  sin fin. Se evita declarando antes el array con su tipo:
  `const items: Item[] = [...]`.
- Pasar un ternario (`cond ? "a" : "b"`) a un parámetro `constRef<string>`
  produce otro error interno (`IR_INVALID: Conversión inválida`). Por eso
  `text()` recibe `value: string` por valor.

---

## 21. Rendimiento

Cada tecla vuelve a construir la pantalla completa con `view()` y `draw()`
reescribe solo las líneas que cambiaron. Medidas de referencia con pantallas
llenas de widgets a 110×34:

| Pantalla | `etsc build` (-O0) | `etsc build --release` (-O2) |
|---|---|---|
| Dashboard | 95 ms/frame | 1.05 ms/frame |
| Formulario | 69 ms/frame | 0.77 ms/frame |
| Datos | 49 ms/frame | 0.57 ms/frame |
| Archivos | 53 ms/frame | 0.61 ms/frame |
| Logs | 29 ms/frame | 0.32 ms/frame |

**Usa `--release` para ejecutar la TUI.** La compilación incremental (cambiar un
fichero) cuesta lo mismo en ambos modos (~2 s); solo la compilación desde cero
es más lenta (≈31 s frente a ≈11 s). `-O1` da casi la misma velocidad que `-O2`.

### Por qué importa cómo se pasan los parámetros

En el dialecto, un parámetro `string` o `string[]` se **copia entero** en cada
llamada. Una función que recorre una línea carácter a carácter y llama a un
helper por carácter copiaría la línea en cada paso (coste cuadrático). Por eso
las funciones de medida y de layout reciben los datos como préstamos de solo
lectura:

```ts
export function visibleWidth(s: constRef<string>): number { ... }
export function vstack(blocks: constRef<string[][]>, gap: number = 0): string[] { ... }
export function box(content: constRef<string[]>, config: BoxConfig = {}): string[] { ... }
```

`constRef<T>` se traduce a `const T&` en C++: no copia y acepta variables,
literales y resultados de otras funciones. Aplica lo mismo en tus propios
widgets si reciben bloques grandes.

Otras pautas que usa la librería:

- Concatenar con `out += x` en lugar de `out = out + x` dentro de bucles.
- Copiar tramos contiguos con `slice` en lugar de carácter a carácter
  (`sliceVisible`, `stripAnsi`).
- No medir dos veces las mismas líneas (`fit` y `hstack` ajustan y rellenan
  en una pasada).
- En `tick`, devolver `true` solo si algo visible cambió: cada `true` provoca
  un frame completo.
