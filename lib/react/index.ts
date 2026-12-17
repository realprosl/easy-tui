// Punto de entrada del modo React: `import { ... } from "./tui/react/index"`.
//
// Hooks (useState, useText, useToggle, useKey, useTerminalSize…), mount/exit,
// componentes (Box, Text, Button, Checkbox, TextInput, Table…) y layout
// (Row, Column, Center). La API de clases sigue en "./tui/index".
export * from "./hooks"
export * from "./components"
export * from "./store"
export { Row, Column, Center, RowProps, ColumnProps, CenterProps } from "../layout"
export { theme, setTheme, darkTheme, lightTheme, Theme, Variant } from "../theme"
export { Color, BgColor } from "../types/colors"
export { Key, isKey } from "../keys"
export { TableColumn } from "../widgets/table"
export { BarItem } from "../widgets/charts"
export { BoxConfig } from "../widgets/box"
