// easy-tui: interfaces de terminal para Estatic, con componentes y señales.
//
//   import { mount, useState, Column, Button, Text } from "easy-tui/tui"
//
//   function App(): View {
//       const [n, setN] = useState(0)
//       return Column({},
//           Text("Pulsado " + numberToString(n) + " veces"),
//           Button({ onPress: () => { setN(n + 1) } }, Text("Pulsa")))
//   }
//   mount(App)

// Motor
export { View, host, painted } from "./lib/core/view"
export { Signal, Computed, signal, computed, effect, untracked } from "./lib/core/signal"
export { Store, createStore } from "./lib/core/store"
export { component, keepAlive, provide, useState, useSignal, useComputed, useStore, useRef, useEffect, useUnmount, useContext, useKey, useFocus, useAnimation, resetFocus } from "./lib/core/component"
export { useTerminalSize } from "./lib/core/screen"
export { mount, exit, setTheme, render, sendInput, flush } from "./lib/core/app"

// Componentes
export * from "./lib/components/text"
export * from "./lib/components/layout"
export * from "./lib/components/button"
export * from "./lib/components/label"
export * from "./lib/components/progress"
export * from "./lib/components/chart"
export * from "./lib/components/nav"
export * from "./lib/components/feedback"
export { Checkbox, Switch, Slider, RadioGroup, Select, CheckboxProps, SwitchProps, SliderProps, RadioGroupProps, SelectProps } from "./lib/components/field"
export { TextInput, TextInputProps } from "./lib/components/input"
export { List, LogView, ScrollView, ListProps, LogViewProps, ScrollViewProps } from "./lib/components/list"
export { Table, TableColumn, TableProps } from "./lib/components/table"
export { Tree, TreeNode, TreeProps } from "./lib/components/tree"
export { CommandPalette, CommandPaletteProps, fuzzyFilter } from "./lib/components/palette"

// Tema, colores, teclado y medida de texto
export { theme, darkTheme, lightTheme, Theme, Variant, variantColor, variantBg } from "./lib/theme"
export { Color, BgColor } from "./lib/colors"
export { Key, isKey, keyLabel } from "./lib/keys"
export { Align, VAlign, visibleWidth, fitWidth, stripAnsi } from "./lib/ansi"
