import { createContext, useContext } from "react"

import { FALLBACK_THEME, type Theme, resolveTheme } from "./resolve"

export const ThemeContext = createContext<Theme>(
  resolveTheme(FALLBACK_THEME, {}, undefined),
)

export const useTheme = (): Theme => useContext(ThemeContext)
