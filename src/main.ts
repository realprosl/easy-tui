import { useState, useKey, useTerminalSize, Box, Text, Button, Row, Column, Center, mount, exit, theme } from "./tui/react/index"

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
                ),
                Text("←/→ mover · enter pulsar · r reiniciar · q salir", { color: theme().subtle })
            )
        )
    )
}

mount(Counter)
