import { useEffect, useMemo, useState } from "react"

import { RegistryProvider, useAtomSet } from "@effect/atom-react"
import { useKeyboard } from "@opentui/react"

import {
  AppContext,
  type AppHandle,
  type Command,
  GlobalCommandsContext,
  Overlay,
  TextContext,
  type TextMeasure,
  ThemeContext,
  ThemeSwitchContext,
  View,
  describeIssue,
  flashAtom,
  overlayAtom,
  useApp,
  useMonitorState,
  useNavigation,
  useNow,
  useTheme,
} from "../../ui"
import { Dashboard } from "../dashboard/dashboard"
import { selectionAtom } from "../dashboard/model"
import { RunDetail } from "../run-detail/run-detail"
import { Watch } from "../watch/watch"
import { Header } from "./header"
import { jumpCommands } from "./jump"

export const App = () => {
  const app = useApp()
  const theme = useTheme()
  const state = useMonitorState()
  const now = useNow()
  const { view, lastRun, go } = useNavigation()
  const setSelection = useAtomSet(selectionAtom)
  const setOverlay = useAtomSet(overlayAtom)
  const setFlash = useAtomSet(flashAtom)

  // Config problems are shown once, first; the app runs on defaults meanwhile.
  useEffect(() => {
    if (app.configIssues.length > 0)
      setOverlay(
        Overlay.Notice({
          title: "Configuration",
          lines: [
            app.configPath,
            ...app.configIssues.map(i => `• ${describeIssue(i)}`),
          ],
        }),
      )
  }, [app, setOverlay])

  // Ctrl-C quits from anywhere, even with an overlay open.
  useKeyboard(key => {
    if (key.ctrl && key.name === "c") app.quit()
  })

  const tabs = [
    { key: "1", label: "Dashboard", view: View.Dashboard() },
    {
      key: "2",
      label: "Run",
      view: lastRun && View.RunDetail({ run: lastRun }),
    },
    { key: "3", label: "Watch", view: lastRun && View.Watch({ run: lastRun }) },
  ].map(tab => ({
    ...tab,
    active: tab.view !== undefined && tab.view._tag === view._tag,
    enabled: tab.view !== undefined,
  }))

  const cycle = (delta: number) => {
    const enabled = tabs.filter(tab => tab.enabled)
    const at = enabled.findIndex(tab => tab.active)
    const next = enabled.at((at + delta) % enabled.length)?.view

    if (next !== undefined) go(next)
  }

  const globals: ReadonlyArray<Command> = [
    ...tabs.map((tab): Command => ({
      id: `tab.${tab.key}`,
      title: `Go to ${tab.label.toLowerCase()}`,
      group: "Actions",
      keys: [tab.key],
      palette: tab.enabled && !tab.active,
      run: () => {
        if (tab.view !== undefined) go(tab.view)
      },
    })),
    {
      id: "tab.next",
      title: "Next tab",
      group: "Actions",
      keys: ["]"],
      palette: false,
      run: () => cycle(1),
    },
    {
      id: "tab.previous",
      title: "Previous tab",
      group: "Actions",
      keys: ["["],
      palette: false,
      run: () => cycle(-1),
    },
    {
      id: "app.refresh",
      title: "Refresh now",
      group: "Actions",
      keys: ["r"],
      hint: "refresh",
      run: () => {
        setFlash("↻ refreshing…")
        app.run(monitor => monitor.refresh)
      },
    },
    {
      id: "app.palette",
      title: "Commands",
      group: "Actions",
      keys: ["ctrl+k", ":", "?"],
      palette: false,
      run: () => setOverlay(Overlay.Palette()),
    },
    {
      id: "app.theme",
      title: "Change theme…",
      group: "Actions",
      keys: [],
      run: () => setOverlay(Overlay.ThemePicker()),
    },
    {
      id: "app.about",
      title: "About tuiaux",
      group: "Actions",
      keys: [],
      run: () =>
        setOverlay(
          Overlay.Notice({
            title: "tuiaux",
            lines: [`tuiaux v${app.version}`, `config: ${app.configPath}`],
          }),
        ),
    },
    {
      id: "app.quit",
      title: "Quit",
      group: "Actions",
      keys: ["q"],
      hint: "quit",
      run: app.quit,
    },
    ...jumpCommands(
      state,
      now,
      repo => {
        setSelection({ panel: "repos", repo, run: undefined })
        go(View.Dashboard())
      },
      run => go(View.RunDetail({ run })),
    ),
  ]

  return (
    <box
      flexDirection="column"
      width="100%"
      height="100%"
      backgroundColor={theme.bg}
    >
      <Header tabs={tabs} state={state} now={now} />
      <GlobalCommandsContext value={globals}>
        {View.$match(view, {
          Dashboard: () => <Dashboard state={state} />,
          RunDetail: ({ run }) => <RunDetail state={state} target={run} />,
          Watch: ({ run }) => <Watch state={state} target={run} />,
        })}
      </GlobalCommandsContext>
    </box>
  )
}

/** Everything the app needs from outside React: its handle and how the renderer measures text. The theme shown is state here. */
export const Root = ({
  app,
  text,
}: {
  readonly app: AppHandle
  readonly text: TextMeasure
}) => {
  const [active, setActive] = useState(app.initialTheme)
  const theme = useMemo(() => app.resolveTheme(active), [app, active])
  const themeSwitch = useMemo(() => ({ active, set: setActive }), [active])

  return (
    <RegistryProvider>
      <AppContext value={app}>
        <ThemeSwitchContext value={themeSwitch}>
          <ThemeContext value={theme}>
            <TextContext value={text}>
              <App />
            </TextContext>
          </ThemeContext>
        </ThemeSwitchContext>
      </AppContext>
    </RegistryProvider>
  )
}
