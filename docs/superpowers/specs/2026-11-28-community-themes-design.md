# Community themes — design

Status: **approved** (2026-11-28).

## 1. Why

Themes are hard-coded in `src/ui/theme/themes.ts`: adding one needs a tuiaux PR, there is no author, and
users can only tweak a built-in theme with `theme.colors`. We want:

- a public catalog, `satisfies-labs/tuiaux-themes`, holding our themes and community themes, each with
  its author; the community adds themes by PR, owners approve;
- picking a theme from the command palette (name + author, live preview), or with `theme.name` in
  `config.toml`;
- user themes in local files, same format as the catalog.

Success: a contributor opens a PR with one TOML file, an owner merges it, and the theme ships in the
next tuiaux release without anyone touching tuiaux code.

## 2. Goals, non-goals, anti-goals

Goals

- One theme file format for the catalog and for user themes.
- Catalog themes bundled into the binary at build time (the Ghostty model).
- Palette command "Change theme…": list with name, author, dark/light; live preview while moving;
  `⏎` keeps it, `esc` restores the previous one. The choice survives restarts.
- User themes in `$XDG_CONFIG_HOME/tuiaux/themes/*.toml`.

Non-goals (for now)

- Fetching the catalog at runtime (`tuiaux themes update`, kitty style). The format must not prevent it.
- Automated contrast checks and generated preview images in the themes repo.
- Light/dark auto-switching, live reload of theme files, themes that change anything but colors.

Anti-goals

- tuiaux writing `config.toml` (AGENTS.md rule stays).
- Any network access at startup.
- A broken theme file (local or catalog) blocking startup or crashing the app.

## 3. Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| **A. Bundled at build** (Ghostty): tuiaux CI syncs the catalog into generated code | New themes wait for a release; no network, no cache, no new ADR on network access | **Picked** |
| B. Fetched on demand (kitty): download the catalog, cache it, work offline | Themes appear without a release; adds network, cache, offline and error states, a new unauthenticated host | Rejected for now (non-goal) |
| C. Registry of links (Obsidian/Zed): catalog lists repos, app downloads each theme | Scales to thousands of extensions; overkill for colors, needs B's machinery too | Rejected |

Persisting the palette choice (the app may not write `config.toml`):

| Option | Decision |
|---|---|
| **a. State file** `$XDG_STATE_HOME/tuiaux/preferences.json` | **Picked**: a palette choice is a usage preference, like remembered repos |
| b. App-owned `current-theme.toml` included from `config.toml` (kitty) | Rejected: breaks the "never writes config" rule |
| c. Session-only preview, copy the line to paste | Rejected: worse comfort |

## 4. Design

### 4.1 Theme file format

One TOML file per theme. The **theme id is the file name** without `.toml`: kebab-case
(`^[a-z0-9]+(-[a-z0-9]+)*$`). The id is what `theme.name` and the preference store.

```toml
name = "Tokyo Night"        # display name in the picker
author = "satisfies-labs"   # GitHub handle of who made this tuiaux theme
variant = "dark"            # "dark" | "light" | "auto" (follows the terminal, e.g. `terminal`)

[colors]                    # all 11 tokens required: "#rrggbb", "default" or "ansi:0".."ansi:15"
bg = "#1a1b26"
surface = "#16161e"
selection = "#292e42"
line = "#3b4261"
text = "#c0caf5"
muted = "#737aa2"
accent = "#7aa2f7"
success = "#9ece6a"
running = "#e0af68"
failure = "#f7768e"
idle = "#565f89"
```

Every field is required; unknown keys are an error. One `Schema` (`ThemeFile`) in
`src/platform/theme-file.ts` decodes it; it reuses `COLOR_TOKENS` and `ColorValue` from
`platform/config.ts`. It is the single source of truth for tuiaux, the sync script and the themes repo CI.

### 4.2 `satisfies-labs/tuiaux-themes` (new public repo)

```
themes/<id>.toml        one file per theme
README.md               list of themes, how to use one, how to contribute
CONTRIBUTING.md         format, rules (one theme per PR, screenshot required), review by owners
.github/pull_request_template.md   checklist + screenshot
.github/workflows/check.yml        validates every PR
.github/CODEOWNERS      @satisfies-labs owners review everything
LICENSE                 MIT
```

- Seeded with every current built-in theme (`terminal` included), `author = "satisfies-labs"`. The README
  credits the original palette authors (Tokyo Night by folke, Catppuccin, …).
- `check.yml`: checks out `satisfies-labs/tuiaux` (`develop`, where the script lands first; switch to
  `main` after the first release) next to the themes and runs `bun run themes check <path-to-themes>`
  from it: every file decodes, ids are valid and unique.
  `main` is protected: PR + passing check + code-owner approval.
- Created by this work with `gh` (public, MIT). The org setting "Allow GitHub Actions to create pull
  requests" may need an org admin (needed by 4.3's sync workflow).

### 4.2.1 Order of delivery (bootstrap)

1. tuiaux: `ThemeFile`, `scripts/themes.ts`, and the seed theme files exported from today's `THEMES`.
   First `sync <local seed dir>` generates the catalog; `themes.ts` is deleted in the same change.
2. Create `tuiaux-themes` from the seed dir, with its CI pointing at tuiaux `develop`.
3. tuiaux: the weekly sync workflow, then user themes, preferences and the picker.

### 4.3 Sync into tuiaux

- `scripts/themes.ts`, two commands:
  - `check <dir>`: decode every `<dir>/*.toml`, print problems, exit 1 if any.
  - `sync [<dir>]`: without a dir, shallow-clones `satisfies-labs/tuiaux-themes` into a temp dir; checks;
    then writes `src/ui/theme/catalog.generated.ts`: header with the source commit SHA and "do not edit",
    then `export const CATALOG = { … } as const satisfies Record<string, ThemeSpec>` sorted by id, so ids
    stay literal types. Running it twice with the same input gives the same file.
- `package.json`: `"themes": "bun run scripts/themes.ts"`.
- `.github/workflows/themes-sync.yml` in tuiaux: weekly + manual dispatch; runs `bun run themes sync`,
  then `bun run check`, and opens or updates a PR `chore(themes): sync tuiaux-themes` on `develop` when
  the file changed (using `gh` with `GITHUB_TOKEN`; PRs created this way don't trigger CI, the workflow
  already ran `check`).
- `themes.ts` (hand-written `THEMES`) is deleted; its content moves to the themes repo, then comes back
  through the first sync. `ThemeSpec` gains `name`, `author`, `variant` next to `colors`.
- A test asserts that `terminal` and `tuiaux-dark` exist in the catalog (default and fallback).

### 4.4 User themes

- `$XDG_CONFIG_HOME/tuiaux/themes/*.toml` (`Paths.themesDir`), read once at startup by a `UserThemes`
  platform service. It never fails (like `RepoHistory`): a missing directory is an empty list.
- An invalid file is skipped and reported as a new `ConfigIssue` variant, `InvalidTheme { file, message }`,
  shown in the existing startup dialog (ADR 0006). The dialog title becomes "Configuration" since it no
  longer lists only `config.toml` problems.
- A user theme whose id matches a catalog theme replaces it (that is how you tweak a built-in theme).
- The picker shows user themes with their `author` like any other, marked `local`.

### 4.5 Which theme is active

Inputs: `config.toml` `theme.name` (C), the stored preference (P = `{ theme, configTheme }`), the theme
list (catalog + user themes).

Rule: **the most recent intent wins.**

1. If P exists and `P.configTheme === C`, the user picked in the palette after last editing the config:
   use `P.theme`.
2. Otherwise (no P, or the config's `theme.name` changed since the pick) use C, and P is ignored.
3. If `P.theme` is unknown (e.g. a deleted user theme), fall back to C as in 2; P is ignored on read
   and logged, never rewritten at startup.
4. If C is unknown: `terminal`, plus the existing `InvalidValue` issue.

`theme.colors` overrides apply on top of whatever theme is active.

### 4.6 `Preferences` service

- `src/platform/preferences.ts`, file `$XDG_STATE_HOME/tuiaux/preferences.json`
  (`Paths.preferencesFile`): `{ "version": 1, "theme": { "id": "...", "configTheme": "..." } | null }`.
- Same pattern as `RepoHistory`: never fails, atomic write, corrupt file moved aside, re-read before write.
- `theme: Effect<ThemePreference | undefined>`, `setTheme(preference: ThemePreference): Effect<void>`.

### 4.7 Runtime switching and the picker

- The active theme becomes UI state: `Root` keeps the active id in state and resolves it with
  `resolveTheme` (needs the terminal palette and `theme.colors`, both known at startup).
- `AppHandle` gains `themes`: the list for the picker (`{ id, name, author, variant, local }`), the
  active id, and `saveTheme(id)` which runs `Preferences.setTheme` in the app runtime. React never
  creates the service (ADR 0001).
- New overlay `ThemePicker`, opened by the palette command "Change theme…" (group Actions, no key):
  fuzzy filter on name and author, rows `▌ Name   author   dark   local`, cursor starts on the active
  theme, which is marked `✓` in `accent`. No color swatches: the live preview shows the colors, and UI
  colors stay theme tokens.
- The fallback theme (`tuiaux-dark`) is always taken from the catalog, never from a user override.
- `ThemeName` stops being a literal union: theme ids are plain strings checked against the list.
  Moving the cursor previews (sets the active theme); `⏎` keeps it and saves; `esc` restores the theme
  active when the picker opened. A flash confirms: `theme: Tokyo Night`.
- Built from existing pieces: `Dialog`, `fuzzyScore`, `visibleWindow`, the palette's row layout.

### 4.8 Docs

- ADR 0008 "Community themes are bundled at build; the palette choice lives in state".
- `docs/configuration.md`, `config.example.toml`: theme list → "see tuiaux-themes", user themes,
  precedence rule, `preferences.json` in "Files tuiaux writes".
- `GLOSSARY.md`: **Theme**, **Catalog** (themes from tuiaux-themes), **User theme**.
- `docs/architecture.md` (theme section, paths), `docs/roadmap.md` (user theme files ✓, catalog).

## 5. Tests

- `ThemeFile` decoding: valid file, missing token, bad color, unknown key, bad id.
- `scripts/themes.ts`: `check` and `sync` on a fixture dir in `tests/fixtures/themes/` (deterministic output).
- `UserThemes`: missing dir, valid file, invalid file → issue, override of a catalog id.
- Active-theme rule (4.5): pure function, every branch.
- `Preferences`: round trip, corrupt file, missing file (fake FS like `history.test.ts`).
- Picker: `testRender` — opens from the palette, filters, previews on move, `esc` restores, `⏎` saves.

## 6. Left to the builder

- Exact module split under `src/ui/theme/` and the component file names.
- How `Root` holds the active theme (React state or an atom) as long as React creates no service.
- Wording of messages and the README/CONTRIBUTING of the themes repo.
