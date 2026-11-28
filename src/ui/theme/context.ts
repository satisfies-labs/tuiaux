import { createContext, useContext } from "react"

import { FALLBACK_THEME, type Theme, resolveTheme } from "./resolve"

export const ThemeContext = createContext<Theme>(
  resolveTheme(FALLBACK_THEME, {}, undefined),
)

export const useTheme = (): Theme => useContext(ThemeContext)

/** The id of the theme shown, and how to show another (a preview or a pick). */
export interface ThemeSwitch {
  readonly active: string
  readonly set: (id: string) => void
}

export const ThemeSwitchContext = createContext<ThemeSwitch | undefined>(
  undefined,
)

export const useThemeSwitch = (): ThemeSwitch => {
  const themeSwitch = useContext(ThemeSwitchContext)

  // A component rendered outside <ThemeSwitchContext> is a bug, not a state to handle.
  if (themeSwitch === undefined)
    throw new Error("useThemeSwitch() needs a <ThemeSwitchContext> above it")

  return themeSwitch
}
