# easy-tui

Interfaces de terminal para el dialecto
[Estatic](https://github.com/realprosl/estatic_ts), con componentes y señales.
Todo es un componente y las aplicaciones se hacen componiéndolos. Hecho con
cariño para la terminal ✨

```ts
import { View, useSignal, useKey, Center, Box, Row, Text, Button, mount, exit } from "easy-tui/tui"

function Counter(): View {
    const count = useSignal(0)
    useKey("q", () => { exit() })
    return Center({},
        Box({ title: "Contador", gap: 1, align: "center" },
            Text(() => numberToString(count.get()), { bold: true }),
            Row({ gap: 2 },
                Button({ onPress: () => { count.set(count.peek() - 1) } }, Text("Menos")),
                Button({ onPress: () => { count.set(count.peek() + 1) } }, Text("Más")))))
}

mount(Counter)
```

Las props van primero y los hijos después. Una entrada, `easy-tui/tui`, lo exporta todo.

## Instalar

```sh
etsc install https://github.com/realprosl/easy-tui          # la última versión vX.Y.Z
etsc install https://github.com/realprosl/easy-tui X.Y.Z
```

Sin dependencias nativas: solo el runtime de Estatic.

## Cómo se actualiza

- `useState`, `useSignal` y los stores son señales: leerlas suscribe al
  componente que las lee, y al cambiar solo se repite ese.
- `Text(() => …)` se suscribe él solo: ni siquiera se repite su componente.
- Cada vista guarda lo que pintó. Se rehacen la que cambia y sus contenedores, y
  al terminal van solo las líneas distintas.

Coste por tecla en una pantalla llena (tabla de 200 filas, lista y 10
contadores), con `--release`, en la misma máquina:

| | 0.5.0 | ahora |
|---|---|---|
| Teclear en un campo | 1240 µs | 60 µs |
| Pulsar un botón | 1070 µs | 80 µs |
| Mover la selección de una tabla | 1220 µs | 130 µs (270 con scroll) |

Se repite con `bench/`.

## Componentes

| | |
|---|---|
| Texto | `Text` `Heading` `Muted` `Paragraph` `Lines` `Empty` |
| Contenedores | `Column` `Row` `Box` `Panel` `Fit` `Center` `Screen` `Spread` `Surface` `Layers` `Divider` `VDivider` |
| Controles | `Button` `Checkbox` `Switch` `Slider` `RadioGroup` `Select` `TextInput` `Tabs` |
| Datos | `List` `Table` `Tree` `LogView` `KeyValue` `BarChart` `ColumnChart` `Sparkline` |
| Estado | `ProgressBar` `Meter` `Gauge` `Spinner` `Badge` `Tag` `Pill` `Avatar` `Kbd` `KeyHints` `Dots` `Scrollbar` |
| Marco | `Header` `StatusBar` `Breadcrumb` |
| Diálogos | `Modal` `ConfirmDialog` `CommandPalette` `Alert` `Toasts` |

Props, hooks, stores y cómo hacer componentes propios: [`docs/TUTORIAL.md`](docs/TUTORIAL.md).
Para pasar desde 0.5.0: [`docs/MIGRAR.md`](docs/MIGRAR.md).

## Ejemplos y pruebas

```sh
cd examples/counter      # o examples/todo, examples/hello, test, bench
etsc build main.ts --config estatic.config.json --release
./build/counter
```

Compila con `--release` las aplicaciones interactivas: a `-O0` todo va mucho más lento.

## Estructura

```
tui.ts            entrada pública
lib/core/         motor: señales, stores, árbol de vistas, componentes y hooks, terminal
lib/components/   los componentes, un fichero por familia
lib/              ansi, colores, teclado y tema
examples/  test/  bench/
types/            declaraciones del dialecto para el editor (etsc update-types .)
```

## Publicar una versión

Cada PR fusionada en `main` publica sola una versión nueva
(`.github/workflows/auto-version.yml`): etiqueta anotada `vX.(Y+1).0` sobre el
commit de fusión, igual que en estatic_ts.
