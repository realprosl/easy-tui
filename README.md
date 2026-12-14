# estatic-tui

Librería para construir interfaces de terminal modernas en Estatic. Todos los
widgets se construyen sobre un único widget básico, `text()`.

- **Tutorial completo** (cada enum, tipo, función y clase): [`docs/TUTORIAL.md`](docs/TUTORIAL.md)
- **Ejemplo**: `src/main.ts` — contador al estilo React: componente funcional con
  `useState`, `useKey`, `Button({ onPress })`, y la UI compuesta con `Center`,
  `Box`, `Column` (vertical) y `Row` (horizontal) anidados: `Column(props, ...hijos)`
  Todos los widgets tienen versión componente; se importan de `./tui/react/index`
  (hooks y `mount` en `src/tui/react/hooks.ts`, componentes en `src/tui/react/components.ts`).
  La API de clases sigue en `./tui/index`.
  Convención: componentes en mayúscula; primitivas (`text`, `box`, `vstack`…) en minúscula.

```ts
import * as tui from "./tui/index"
print(tui.box([tui.text("Hola mundo", { color: tui.Color.CYAN_400, bold: true })], { title: "estatic-tui" }))
```

Widgets: `text`, `paragraph`, `heading`, `box`, `panel`, `divider`, `badge`,
`tag`, `pill`, `kbd`, `keyHints`, `avatar`, `button`, `ButtonGroup`,
`progressBar`, `meter`, `gauge`, `Spinner`, `sparkline`, `barChart`,
`columnChart`, `header`, `statusBar`, `breadcrumb`, `keyValue`, `scrollbar`,
`alert`, `Toasts`, `modal`, `confirmDialog`, `TextInput`, `ListView`, `LogView`,
`Table`, `Tabs`, `Checkbox`, `Switch`, `RadioGroup`, `Slider`, `Select`,
`TreeView`, `CommandPalette`, `FocusRing`; y el bucle de aplicación `run`.

## Compilar

Para usar la TUI compila con `--release`: a `-O0` cada frame tarda ~100 veces
más y se nota al teclear (ver "Rendimiento" en el tutorial).

Compila el proyecto desde este directorio:

```bash
etsc build
etsc run
etsc build --release   # optimizado (compiler.releaseFlags, por defecto -O2)
```

Sin `--release` el C++ se compila con `-O0`, que tarda bastante menos: úsalo
mientras desarrollas.

El driver instalado utiliza el frontend y el runtime preparados por install.sh.

## Soporte del editor

El proyecto incluye:

- `tsconfig.json` — configura el editor (VSCode/Neovim) para usar
  `moduleResolution: "bundler"` y, sobre todo, `"lib": ["es2022"]` y
  `"types": []`. Eso evita que tsserver añada APIs de DOM o de Node
  (`Buffer`, `__dirname`, etc.) que el dialecto no implementa.
- `types/estatic.d.ts` — declaraciones de los built-ins del dialecto
  (modificadores de memoria V22 `ptr<T>`, `constPtr<T>`, `ref<T>`,
  `constRef<T>`; `readonly<T>`; envoltorios `Optional<T>`, `Result`,
  `Promise`, `Map`, `Set`; handles `Timer`, red/TLS y
  cancelación; `fs.*Sync`, `path.*`, `process.*`, `JSON`, `Console`
  y `console`; transferidor `move<T>(x: ptr<T>)`) y los helpers
  del runtime (`print`, `numberToString`, helpers de Optional/JsonValue).
  `declare global` los expone sin imports.

Para refrescar las declaraciones después de actualizar el compilador:

```bash
etsc update-types .
```

Si el archivo cambió, el comando conserva antes
`types/estatic.d.ts.bak`.

Si tu editor sigue marcando errores sobre tipos del dialecto, abre la
paleta de comandos y elige "TypeScript: Restart TS Server".
