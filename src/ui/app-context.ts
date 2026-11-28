import type { Effect } from "effect"
import type { Atom } from "effect/reactivity"
import { createContext, useContext } from "react"

import { useAtomValue } from "@effect/atom-react"

import type { Monitor, MonitorState } from "../monitor"
import type { ConfigIssue } from "../platform"
import type { Theme, ThemeEntry } from "./theme"

/** What the UI may use of the running app: Monitor state and commands, never providers or HTTP. */
export interface AppHandle {
  readonly version: string
  readonly state: Atom.Atom<MonitorState>
  readonly configPath: string
  readonly configIssues: ReadonlyArray<ConfigIssue>
  /** Every theme the picker offers. */
  readonly themes: ReadonlyArray<ThemeEntry>
  /** The id of the theme active at startup. */
  readonly initialTheme: string
  /** The colors of a theme, against the terminal and `theme.colors`; an unknown id gets the fallback. */
  readonly resolveTheme: (id: string) => Theme
  /** Remembers a theme picked in the app, in the app's runtime. */
  readonly saveTheme: (id: string) => void
  /** Runs a Monitor command in the app's runtime (file logger, app scope). */
  readonly run: (
    command: (monitor: Monitor["Service"]) => Effect.Effect<void>,
  ) => void
  /** Opens a web page in the browser. */
  readonly open: (url: string) => void
  readonly quit: () => void
}

export const AppContext = createContext<AppHandle | undefined>(undefined)

export const useApp = (): AppHandle => {
  const app = useContext(AppContext)

  // A component rendered outside <AppContext> is a bug, not a state to handle.
  if (app === undefined)
    throw new Error("useApp() needs an <AppContext> above it")

  return app
}

export const useMonitorState = (): MonitorState => useAtomValue(useApp().state)
