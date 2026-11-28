import { useEffect, useState } from "react"

import { useAtomSet } from "@effect/atom-react"
import { useKeyboard, useTerminalDimensions } from "@opentui/react"

import { useApp } from "../app-context"
import { fuzzyScore } from "../fuzzy"
import { flashAtom } from "../overlay"
import { useText } from "../text"
import { type ThemeEntry, useTheme, useThemeSwitch } from "../theme"
import { visibleWindow } from "../window"
import { Dialog } from "./dialog"

const AUTHOR = 16

const VARIANT = 5

const MIN_NAME = 12

const LOCAL = 5

/** The themes matching `query` on name and author, best first (list order on ties and for an empty query). */
export const themeItems = (
  themes: ReadonlyArray<ThemeEntry>,
  query: string,
): ReadonlyArray<ThemeEntry> =>
  themes
    .flatMap(entry => {
      const score = fuzzyScore(query, `${entry.spec.name} ${entry.spec.author}`)

      return score === undefined ? [] : [{ entry, score }]
    })
    .toSorted((a, b) => b.score - a.score)
    .map(each => each.entry)

const ThemeRow = ({
  entry,
  selected,
  current,
  width,
}: {
  readonly entry: ThemeEntry
  readonly selected: boolean
  readonly current: boolean
  readonly width: number
}) => {
  const theme = useTheme()
  const { fit } = useText()
  const details = AUTHOR + VARIANT + LOCAL + 3
  // Narrow terminals keep the name and the ✓; the details go first.
  const wide = width - 2 - details - 2 >= MIN_NAME
  const name = Math.max(1, width - 2 - (wide ? details : 0) - 2)

  return (
    <text wrapMode="none" bg={selected ? theme.selection : undefined}>
      <span fg={theme.accent}>{selected ? "▌ " : "  "}</span>
      <span fg={theme.text}>{fit(entry.spec.name, name)} </span>
      {wide && (
        <span fg={theme.muted}>
          {fit(entry.spec.author, AUTHOR)} {fit(entry.spec.variant, VARIANT)}{" "}
          {fit(entry.local ? "local" : "", LOCAL)}{" "}
        </span>
      )}
      <span fg={theme.accent}>{current ? "✓" : " "}</span>
    </text>
  )
}

/** Every theme, filtered as you type; moving previews, ⏎ keeps and remembers, esc puts the old one back. */
export const ThemePicker = ({ close }: { readonly close: () => void }) => {
  const app = useApp()
  const theme = useTheme()
  const terminal = useTerminalDimensions()
  const { active, set } = useThemeSwitch()
  const setFlash = useAtomSet(flashAtom)
  const [initial] = useState(active)
  const [query, setQuery] = useState("")

  // On the theme active at open when it is listed, else on the best match.
  const cursorFor = (value: string) =>
    Math.max(
      0,
      themeItems(app.themes, value).findIndex(t => t.id === initial),
    )

  const [cursor, setCursor] = useState(() => cursorFor(""))

  const items = themeItems(app.themes, query)
  const selected = Math.min(cursor, Math.max(0, items.length - 1))
  const entry = items[selected]
  const width = Math.min(72, terminal.width - 8)

  const height = Math.max(
    3,
    Math.min(14, Math.floor(terminal.height * 0.6) - 4),
  )

  // What is highlighted is what is shown; with no match, the theme active at open.
  const previewed = entry?.id ?? initial

  useEffect(() => set(previewed), [previewed, set])

  useKeyboard(key => {
    if (key.name === "escape") {
      set(initial)
      close()
    } else if (key.name === "down" || (key.ctrl && key.name === "n"))
      setCursor(Math.min(items.length - 1, selected + 1))
    else if (key.name === "up" || (key.ctrl && key.name === "p"))
      setCursor(Math.max(0, selected - 1))
    else if (key.name === "return") {
      if (entry === undefined) return
      close()
      app.saveTheme(entry.id)
      setFlash(`theme: ${entry.spec.name}`)
    }
  })

  const { start, end } = visibleWindow(items.length, selected, height)

  return (
    <Dialog
      title="Theme"
      width={width}
      footer={[
        ["↑↓", "preview"],
        ["return", "keep"],
        ["escape", "cancel"],
      ]}
    >
      <box flexDirection="row" marginBottom={1}>
        <text fg={theme.accent}>{"› "}</text>
        <input
          focused
          flexGrow={1}
          placeholder="Filter themes"
          textColor={theme.text}
          focusedTextColor={theme.text}
          placeholderColor={theme.muted}
          backgroundColor={theme.surface}
          focusedBackgroundColor={theme.surface}
          cursorColor={theme.accent}
          onInput={value => {
            setQuery(value)
            setCursor(cursorFor(value))
          }}
        />
      </box>
      {items.length === 0 ? (
        <text fg={theme.muted}>No matches</text>
      ) : (
        items
          .slice(start, end)
          .map((each, index) => (
            <ThemeRow
              key={each.id}
              entry={each}
              selected={start + index === selected}
              current={each.id === initial}
              width={width - 4}
            />
          ))
      )}
    </Dialog>
  )
}
