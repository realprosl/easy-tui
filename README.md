# easy-tui

Librería para construir interfaces de terminal modernas, para el dialecto
[Estatic](https://github.com/realprosl/estatic_ts). Todos los widgets se
construyen sobre un único widget básico, `text()`. Hecho con cariño para la terminal ✨

## Instalar

```sh
etsc install https://github.com/realprosl/easy-tui          # la última versión vX.Y.Z
etsc install https://github.com/realprosl/easy-tui 0.1.0
```

No tiene dependencias nativas: solo el runtime de Estatic (`estatic:process`,
`estatic:terminal`, `estatic:child_process`).

## Usar

Dos entradas que no se mezclan en un mismo import (comparten nombres):

- `easy-tui/tui` — primitivas y API de clases (`text`, `box`, `vstack`, `Table`, `run`…).
- `easy-tui/react` — componentes al estilo React (`useState`, `useKey`, `Box`, `Button`, `Column`, `mount`…).

```ts
import * as tui from "easy-tui/tui"

const caja = tui.box([tui.text("Hola mundo", { color: tui.Color.CYAN_400, bold: true })], { title: "easy-tui" })
for (const linea of caja) print(linea)
```

```ts
import { useState, useKey, useTerminalSize, Box, Text, Button, Column, Center, mount, exit } from "easy-tui/react"

function Counter(): string[] {
    const [count, setCount] = useState(0)
    const [width, height] = useTerminalSize()
    useKey("q", () => { exit() })
    return Center({ width, height },
        Box({ title: "Contador", focused: true, paddingX: 2, paddingY: 1 },
            Column({ gap: 1, align: "center" },
                Text(numberToString(count), { bold: true }),
                Button({ label: "Incrementar", variant: "success", onPress: () => { setCount(count + 1) } })
            )
        )
    )
}

mount(Counter)
```

Convención: componentes en mayúscula; primitivas (`text`, `box`, `vstack`…) en minúscula.

Widgets: `text`, `paragraph`, `heading`, `box`, `panel`, `divider`, `badge`,
`tag`, `pill`, `kbd`, `keyHints`, `avatar`, `button`, `ButtonGroup`,
`progressBar`, `meter`, `gauge`, `Spinner`, `sparkline`, `barChart`,
`columnChart`, `header`, `statusBar`, `breadcrumb`, `keyValue`, `scrollbar`,
`alert`, `Toasts`, `modal`, `confirmDialog`, `TextInput`, `ListView`, `LogView`,
`Table`, `Tabs`, `Checkbox`, `Switch`, `RadioGroup`, `Slider`, `Select`,
`TreeView`, `CommandPalette`, `FocusRing`; y el bucle de aplicación `run`.

- **Componentes, hooks y stores** (`component`, `useState`, `useEffect`, `createStore`): sección 19 del tutorial y ejemplo [`examples/todo`](./examples/todo).
- **Tutorial completo** (cada enum, tipo, función y clase): [`docs/TUTORIAL.md`](docs/TUTORIAL.md)
- **Ejemplos** en [`examples/`](./examples): `counter` (componentes) y `hello` (primitivas).

Compila con `--release` las aplicaciones interactivas: a `-O0` cada frame tarda
~100 veces más y se nota al teclear (ver "Rendimiento" en el tutorial).

## Ejemplos

```sh
cd examples/counter
etsc build main.ts --config estatic.config.json --release
./build/counter
```

Las pruebas se compilan igual desde `test/` (`./build/test`).

Cada ejemplo enlaza la librería con el alias `"easy-tui": "../.."` de su
`estatic.config.json`.

## Estructura

```
tui.ts, react.ts       entradas públicas
lib/                   implementación (widgets/, react/, types/, ansi, layout, app…)
examples/<nombre>/     ejemplos compilables
types/                 declaraciones del dialecto para el editor (etsc update-types .)
```

## Publicar una versión

Cada PR fusionada en `main` publica sola una versión nueva
(`.github/workflows/auto-version.yml`): etiqueta anotada `vX.(Y+1).0` sobre el
commit de fusión, igual que en estatic_ts. A mano:

```sh
git tag v0.1.0 && git push --tags
```
