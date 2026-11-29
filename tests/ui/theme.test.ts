import { describe, expect, test } from "bun:test"
import { Option } from "effect"

import { ThemePreference } from "../../src/platform"
import { CATALOG, activeTheme, resolveTheme, themeEntries } from "../../src/ui"

const terminal = {
  palette: ["#000000", "#cc0000", "#00cc00", null],
  defaultForeground: "#eeeeee",
  defaultBackground: "#111111",
}

describe("CATALOG", () => {
  test("the catalog has the default and the fallback theme", () => {
    expect(CATALOG.terminal.variant).toBe("auto")
    expect(CATALOG["tuiaux-dark"]).toBeDefined()
  })
})

describe("resolveTheme", () => {
  test("terminal: palette indexes and default colors, transparent background", () => {
    const theme = resolveTheme(CATALOG.terminal, {}, terminal)

    expect(theme.bg).toBe("transparent")
    expect(theme.text).toBe("#eeeeee")
    expect(theme.failure).toBe("#cc0000")
    expect(theme.success).toBe("#00cc00")
  })

  test("colors the terminal didn't report fall back to tuiaux-dark", () => {
    expect(resolveTheme(CATALOG.terminal, {}, terminal).running).toBe(
      CATALOG["tuiaux-dark"].colors.running,
    )
    expect(resolveTheme(CATALOG.terminal, {}, undefined).text).toBe(
      CATALOG["tuiaux-dark"].colors.text,
    )
  })

  test("user overrides win over the theme", () => {
    const theme = resolveTheme(
      CATALOG.nord,
      { success: "#123456", idle: "ansi:2" },
      terminal,
    )

    expect(theme.success).toBe("#123456")
    expect(theme.idle).toBe("#00cc00")
    expect(theme.bg).toBe(CATALOG.nord.colors.bg)
  })
})

describe("themeEntries", () => {
  test("a user theme replaces the catalog theme with the same id, marked local", () => {
    const spec = { ...CATALOG.nord, name: "My Nord" }
    const entries = themeEntries([{ id: "nord", spec }])
    const nord = entries.filter(e => e.id === "nord")

    expect(nord).toEqual([{ id: "nord", spec, local: true }])
    expect(entries.find(e => e.id === "dracula")?.local).toBe(false)
    expect(entries).toHaveLength(Object.keys(CATALOG).length)
  })

  test("sorted by name, case-insensitively", () => {
    const entries = themeEntries([
      { id: "zz", spec: { ...CATALOG.nord, name: "aardvark" } },
    ])

    const names = entries.map(e => e.spec.name.toLowerCase())

    expect(entries[0]?.id).toBe("zz")
    expect(names).toEqual(names.toSorted())
  })
})

describe("activeTheme", () => {
  const themes = themeEntries([])

  const pick = (id: string, configTheme: string) =>
    new ThemePreference({ id, configTheme })

  test("no preference: the configured theme", () => {
    expect(
      activeTheme({ configured: "dracula", preference: undefined, themes }),
    ).toEqual({ id: "dracula", issue: Option.none(), stalePreference: false })
  })

  test("a pick made since the last config edit wins", () => {
    expect(
      activeTheme({
        configured: "dracula",
        preference: pick("nord", "dracula"),
        themes,
      }),
    ).toEqual({ id: "nord", issue: Option.none(), stalePreference: false })
  })

  test("a config edited since the pick wins", () => {
    expect(
      activeTheme({
        configured: "dracula",
        preference: pick("nord", "terminal"),
        themes,
      }),
    ).toEqual({ id: "dracula", issue: Option.none(), stalePreference: false })
  })

  test("a pick of a theme that no longer exists is ignored and flagged", () => {
    expect(
      activeTheme({
        configured: "dracula",
        preference: pick("deleted", "dracula"),
        themes,
      }),
    ).toEqual({ id: "dracula", issue: Option.none(), stalePreference: true })
  })

  test("an unknown configured theme falls back to terminal, with an issue", () => {
    const { id, issue, stalePreference } = activeTheme({
      configured: "dracla",
      preference: undefined,
      themes,
    })

    expect(id).toBe("terminal")
    expect(stalePreference).toBe(false)
    expect(Option.getOrUndefined(issue)).toMatchObject({
      key: "theme.name",
      expected: "a theme id, see tuiaux-themes or ~/.config/tuiaux/themes",
      got: '"dracla"',
      fallback: "terminal",
    })
  })

  test("a pick still applies over an unknown configured theme, which is still reported", () => {
    const { id, issue } = activeTheme({
      configured: "dracla",
      preference: pick("nord", "dracla"),
      themes,
    })

    expect(id).toBe("nord")
    expect(Option.isSome(issue)).toBe(true)
  })

  test("an unknown configured theme and a stale pick: terminal, issue and flag", () => {
    const { id, issue, stalePreference } = activeTheme({
      configured: "dracla",
      preference: pick("deleted", "dracla"),
      themes,
    })

    expect(id).toBe("terminal")
    expect(Option.isSome(issue)).toBe(true)
    expect(stalePreference).toBe(true)
  })
})
