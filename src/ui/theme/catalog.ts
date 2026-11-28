import { Option } from "effect"

import {
  InvalidValue,
  type ThemePreference,
  type ThemeSpec,
} from "../../platform"
import { CATALOG } from "./catalog.generated"
import { DEFAULT_THEME_ID } from "./resolve"

/** A theme the user can pick: from the bundled catalog, or a local file in the config dir. */
export interface ThemeEntry {
  readonly id: string
  readonly spec: ThemeSpec
  readonly local: boolean
}

/** The catalog plus user themes (a user theme replaces the catalog one with its id), sorted by name. */
export const themeEntries = (
  user: ReadonlyArray<{ readonly id: string; readonly spec: ThemeSpec }>,
): ReadonlyArray<ThemeEntry> => {
  const catalog: Readonly<Record<string, ThemeSpec>> = CATALOG
  const byId = new Map<string, ThemeEntry>()

  for (const [id, spec] of Object.entries(catalog))
    byId.set(id, { id, spec, local: false })

  for (const { id, spec } of user) byId.set(id, { id, spec, local: true })

  return [...byId.values()].toSorted(
    (a, b) =>
      a.spec.name.localeCompare(b.spec.name, "en", { sensitivity: "base" }) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )
}

export interface ActiveTheme {
  readonly id: string
  readonly issue: Option.Option<InvalidValue>
  /** A pick still matches the config but its theme is gone: ignored, to log. */
  readonly stalePreference: boolean
}

/**
 * The theme to show. The most recent intent wins: a pick made in the app since the config's
 * `theme.name` last changed, otherwise the config. Unknown ids fall back (spec §4.5).
 */
export const activeTheme = (input: {
  readonly configured: string
  readonly preference: ThemePreference | undefined
  readonly themes: ReadonlyArray<ThemeEntry>
}): ActiveTheme => {
  const { configured, preference, themes } = input
  const known = (id: string) => themes.some(t => t.id === id)
  const picked = preference?.configTheme === configured ? preference : undefined
  const stalePreference = picked !== undefined && !known(picked.id)
  const configuredKnown = known(configured)

  // A bad `theme.name` is always reported, even while a pick hides it.
  const issue = configuredKnown
    ? Option.none()
    : Option.some(
        new InvalidValue({
          key: "theme.name",
          expected: "a theme id, see tuiaux-themes or ~/.config/tuiaux/themes",
          got: JSON.stringify(configured),
          fallback: DEFAULT_THEME_ID,
        }),
      )

  const id =
    picked !== undefined && !stalePreference
      ? picked.id
      : configuredKnown
        ? configured
        : DEFAULT_THEME_ID

  return { id, issue, stalePreference }
}
