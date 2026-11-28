import { Option, Record } from "effect"

import {
  type ColorToken,
  type Config,
  InvalidValue,
  type ThemeSpec,
} from "../../platform"
import { CATALOG } from "./catalog.generated"

/** Every token resolved to a color OpenTUI can paint: hex, or `transparent` for the terminal's bg. */
export type Theme = { readonly [Token in ColorToken]: string }

/** What the terminal reported about its colors; null where it didn't answer. */
export interface TerminalColors {
  readonly palette: ReadonlyArray<string | null>
  readonly defaultForeground: string | null
  readonly defaultBackground: string | null
}

/** Colors used wherever a theme or the terminal leaves a token unresolved. */
export const FALLBACK_THEME: ThemeSpec = CATALOG["tuiaux-dark"]

export const DEFAULT_THEME_ID = "terminal"

const FALLBACK = FALLBACK_THEME.colors

const resolveColor = (
  token: ColorToken,
  value: string,
  terminal: TerminalColors | undefined,
): string => {
  if (value.startsWith("#")) return value

  // Keep the terminal's own background, transparency included.
  if (value === "default")
    return token === "bg"
      ? "transparent"
      : (terminal?.defaultForeground ?? FALLBACK[token])

  return (
    terminal?.palette[Number(value.slice("ansi:".length))] ?? FALLBACK[token]
  )
}

/** A theme with the user's overrides, resolved against the terminal's colors. */
export const resolveTheme = (
  spec: ThemeSpec,
  overrides: Config["theme"]["colors"],
  terminal: TerminalColors | undefined,
): Theme =>
  Record.map(
    { ...spec.colors, ...overrides },
    (value: string, token: ColorToken) => resolveColor(token, value, terminal),
  )

/** The configured theme name, or the default with an issue to show when it's unknown. */
export const themeName = (
  configured: string,
): { readonly name: string; readonly issue: Option.Option<InvalidValue> } =>
  Object.hasOwn(CATALOG, configured)
    ? { name: configured, issue: Option.none() }
    : {
        name: DEFAULT_THEME_ID,
        issue: Option.some(
          new InvalidValue({
            key: "theme.name",
            expected: `one of ${Object.keys(CATALOG).join(", ")}`,
            got: JSON.stringify(configured),
            fallback: DEFAULT_THEME_ID,
          }),
        ),
      }
