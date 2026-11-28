# Community Themes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Themes come from TOML files (the `satisfies-labs/tuiaux-themes` catalog bundled at build, plus user files), and the command palette switches theme live and remembers the choice.

**Architecture:** One `ThemeFile` Schema in `platform` decodes every theme file. `scripts/themes.ts` checks a theme dir and generates `src/ui/theme/catalog.generated.ts`. A `UserThemes` service reads `~/.config/tuiaux/themes/*.toml` at startup; a `Preferences` service stores the palette choice in `~/.local/state/tuiaux/preferences.json`. The active theme becomes React state under `Root`, changed by a new `ThemePicker` overlay.

**Tech Stack:** Bun, TypeScript strict, Effect v4 (`Schema`, `effect/encoding` `Toml`), OpenTUI React.

**Spec:** `docs/superpowers/specs/2026-11-28-community-themes-design.md`

## Global Constraints

- Follow `AGENTS.md`: no `as`, no `!`, no `Schema.optional` in domain/persisted schemas (`UndefinedOr`/`NullOr`), branded `Schema.Class`, `Effect.fn("Service.method")`, kebab-case files, named exports, no hex outside theme data, `Bun.*` only in `src/main.ts` and `scripts/`.
- Theme id: file name without `.toml`, `^[a-z0-9]+(-[a-z0-9]+)*$`.
- Theme file: `name` (non-empty), `author` (non-empty), `variant` ∈ `"dark" | "light" | "auto"`, `[colors]` with all 11 tokens (`COLOR_TOKENS`), each a `ColorValue`; unknown keys are errors.
- Default theme id `terminal`; fallback colors always `CATALOG["tuiaux-dark"]` (never a user override).
- No network at app startup; the app never writes `config.toml`.
- `bun run check` passes after every task. Commits: Conventional Commits, title only.

## Review Focus

- A user theme file with a TOML syntax error or a missing token: startup continues, the dialog lists `themes/<file>.toml` with the reason. (Task 4 test)
- A user theme named like a catalog theme (`nord.toml`): replaces it, shown `local`; fallback still the catalog `tuiaux-dark`. (Tasks 4, 5 tests)
- `preferences.json` corrupt or pointing at a deleted theme: startup uses `config.toml`'s theme, no crash, file not rewritten at startup. (Task 5 tests)
- Picker `esc` after moving through several themes restores exactly the theme active at open, and nothing is saved. (Task 6 test)
- Generated catalog is deterministic: running `sync` twice on the same dir gives byte-identical output. (Task 1 test)

---

### Task 1: Theme file format and the `themes` script

**Files:**
- Create: `src/platform/theme-file.ts`, `scripts/themes.ts`
- Modify: `src/platform/index.ts` (export), `package.json` (`"themes": "bun run scripts/themes.ts"`)
- Test: `tests/platform/theme-file.test.ts`, `tests/scripts/themes.test.ts`, fixtures `tests/fixtures/themes/valid/{terminal,tuiaux-dark,nord}.toml`, `tests/fixtures/themes/invalid/{missing-token,Bad_Id,bad-color,extra-key}.toml`

**Interfaces:**
- Produces (`src/platform/theme-file.ts`):
  - `export const THEME_VARIANTS = ["dark", "light", "auto"] as const`
  - `export const ThemeFile: Schema` — Struct `{ name: NonEmptyString, author: NonEmptyString, variant: Literals(THEME_VARIANTS), colors: Struct<{[token in ColorToken]: ColorValue}> }`
  - `export type ThemeSpec = typeof ThemeFile.Type` (all fields `readonly`)
  - `export const isThemeId: (id: string) => boolean`
  - `export const decodeThemeFile: (id: string, source: string) => Result.Result<ThemeSpec, string>` — failure is a one-line reason: invalid id, TOML error (with line/column), or the Schema issue (`SchemaIssue.makeFormatterDefault()`), decoded with `onExcessProperty: "error"`.
- Produces (`scripts/themes.ts`, CLI guarded by `import.meta.main`):
  - `export const renderCatalog: (themes: ReadonlyArray<{ readonly id: string; readonly spec: ThemeSpec }>, source: string) => string`
  - `export const readThemeDir: (dir: string) => Promise<{ themes: Array<{id, spec}>; problems: Array<string> }>` (problem format: `<file>: <reason>`; also a problem when `terminal` or `tuiaux-dark` is missing)
  - CLI: `bun run themes check <dir>` (exit 1 on problems); `bun run themes sync [<dir>]` (no dir → `git clone --depth 1 https://github.com/satisfies-labs/tuiaux-themes` into a temp dir; source = `satisfies-labs/tuiaux-themes@<short sha>`, or `local <dir>` for a dir argument), writes `src/ui/theme/catalog.generated.ts` then runs `bunx oxfmt` on it.

- [ ] **Step 1: Failing tests** — `theme-file.test.ts`: valid fixture decodes to the expected spec; each invalid fixture fails with a reason containing respectively `idle`, `id`, `bad-color`'s token name, the extra key name. `themes.test.ts`: `readThemeDir(valid)` returns 3 themes sorted by id and no problems; `readThemeDir(invalid)` returns 4 problems prefixed by file name plus the two missing-required problems; `renderCatalog` output contains `// Generated by scripts/themes.ts from local fixtures. Do not edit.`, `export const CATALOG = {`, ids in sorted order, `as const satisfies Record<string, ThemeSpec>`, and two calls give identical strings.
- [ ] **Step 2: Run** `bun test tests/platform/theme-file.test.ts tests/scripts` → FAIL (modules missing).
- [ ] **Step 3: Implement** `theme-file.ts` (reuse `COLOR_TOKENS`, `ColorValue` from `./config`; parse with `Toml.parse`), then `scripts/themes.ts`. Generated file imports `type ThemeSpec` from `"../../platform"`; keys quoted with `JSON.stringify`.
- [ ] **Step 4: Run** `bun run check` → PASS.
- [ ] **Step 5: Commit** `feat(themes): add theme file format and themes script`

### Task 2: Seed `tuiaux-themes` and create the repo (controller, not a subagent)

- [ ] **Step 1:** In `~/Dev/satisfies-labs/tuiaux-themes`, write `themes/<id>.toml` for every entry of today's `THEMES` (same colors; `author = "satisfies-labs"`; `variant`: `terminal` → `auto`, `tuiaux-light`/`catppuccin-latte` → `light`, others `dark`; display names: Terminal, tuiaux Dark, tuiaux Light, Tokyo Night, Catppuccin Mocha, Catppuccin Latte, Gruvbox Dark, Nord, Dracula, Rosé Pine, Kanagawa).
- [ ] **Step 2:** Add `README.md` (theme table, usage `theme.name = "<id>"` or palette, credits to original palettes), `CONTRIBUTING.md` (format, one theme per PR, screenshot, owner review), `.github/pull_request_template.md`, `.github/CODEOWNERS` (`* @satisfies-labs/owners` if the team exists, else the org owners), `.github/workflows/check.yml` (checkout tuiaux `develop` into `tuiaux/`, setup-bun with `tuiaux/.bun-version`, `bun install --frozen-lockfile` in `tuiaux/`, `bun run themes check ../themes`), `LICENSE` (MIT).
- [ ] **Step 3:** `bun run themes check ~/Dev/satisfies-labs/tuiaux-themes/themes` from tuiaux → no problems.
- [ ] **Step 4:** `git init`, commit `feat: add initial themes`, `gh repo create satisfies-labs/tuiaux-themes --public --source . --push`; protect `main` (required PR review from code owners, required check `check`).

### Task 3: Generated catalog replaces `THEMES`; theme sync workflow

**Files:**
- Create: `src/ui/theme/catalog.generated.ts` (by `bun run themes sync ~/Dev/satisfies-labs/tuiaux-themes/themes`, then re-run with no arg once the repo is pushed so the header has the SHA), `.github/workflows/themes-sync.yml`
- Delete: `src/ui/theme/themes.ts`
- Modify: `src/ui/theme/resolve.ts`, `src/ui/theme/index.ts`, `src/ui/theme/context.ts`, `src/main.ts`, `tests/ui/theme.test.ts`, `tests/support/app.tsx`, `.oxlintrc*`/`oxfmt` ignore only if the generated file trips a rule

**Interfaces:**
- Consumes: `ThemeSpec` (Task 1).
- Produces (`src/ui/theme`):
  - `CATALOG` (generated), `export const FALLBACK_THEME: ThemeSpec = CATALOG["tuiaux-dark"]`, `export const DEFAULT_THEME_ID = "terminal"`
  - `resolveTheme(spec: ThemeSpec, overrides: Config["theme"]["colors"], terminal: TerminalColors | undefined): Theme` — same rules as today, fallback colors from `FALLBACK_THEME.colors`.
  - `themeName` is kept for now with signature `(configured: string) => { name: string; issue: Option<InvalidValue> }` over `CATALOG` (Task 5 replaces it).

- [ ] **Step 1: Failing tests** — update `tests/ui/theme.test.ts` to pass specs (`CATALOG.nord`, `CATALOG.terminal`); add `"the catalog has the default and the fallback theme"` (`CATALOG.terminal.variant === "auto"`, `CATALOG["tuiaux-dark"]` defined).
- [ ] **Step 2: Run** `bun test tests/ui/theme.test.ts` → FAIL.
- [ ] **Step 3: Implement** sync, delete `themes.ts`, adapt `resolve.ts`, `context.ts` default, `main.ts`, `tests/support/app.tsx`.
- [ ] **Step 4:** `themes-sync.yml`: `schedule: cron "0 6 * * 1"` + `workflow_dispatch`; permissions `contents: write`, `pull-requests: write`; checkout `develop`, setup-bun, install, `bun run themes sync`, `bun run check`; if `git diff --quiet` fails: push branch `chore/themes-sync` (force) and `gh pr create --base develop --title "chore(themes): sync tuiaux-themes" --body ""` unless a PR for that branch is open.
- [ ] **Step 5: Run** `bun run check` → PASS; `bun run themes sync ~/Dev/satisfies-labs/tuiaux-themes/themes` twice → `git diff --stat` empty the second time.
- [ ] **Step 6: Commit** `feat(themes): bundle the tuiaux-themes catalog`

### Task 4: User themes

**Files:**
- Create: `src/platform/user-themes.ts`
- Modify: `src/platform/paths.ts` (`themesDir`), `src/platform/config.ts` (`InvalidTheme`, `ConfigIssue` union), `src/platform/index.ts`, `src/ui/describe.ts`, `src/features/app/app.tsx` (dialog title `Configuration`), `src/main.ts` (layer + issues), `tests/support/platform.ts` if needed
- Test: `tests/platform/user-themes.test.ts`, `tests/platform/paths.test.ts`, `tests/ui/describe.test.ts` (or existing describe test), `tests/features/app.test.tsx` (dialog title)

**Interfaces:**
- Consumes: `decodeThemeFile`, `isThemeId` (Task 1).
- Produces:
  - `Paths.themesDir: string` = `$XDG_CONFIG_HOME/tuiaux/themes`
  - `class InvalidTheme extends Schema.TaggedClass<InvalidTheme, {brand}>()("InvalidTheme", { file: Schema.String, message: Schema.String })`; `describeIssue` → `` `themes/${file}: ${message}; skipped` ``
  - `class UserThemes extends Context.Service<UserThemes, { readonly themes: ReadonlyArray<{ readonly id: string; readonly spec: ThemeSpec }>; readonly issues: ReadonlyArray<InvalidTheme> }>()("tuiaux/UserThemes")` with `static readonly layer` reading `*.toml` in `themesDir` once (sorted by id, non-`.toml` entries ignored); missing dir → empty; unreadable dir → empty + `logWarning`. Never fails.

- [ ] **Step 1: Failing tests** — missing dir → `{ themes: [], issues: [] }`; one valid + one broken TOML + one missing token + `notes.txt` → 1 theme, 2 issues with `file` `broken.toml`/`partial.toml`; `paths.test.ts` asserts `themesDir`; `describeIssue(new InvalidTheme({ file: "x.toml", message: "colors.idle: Missing key" }))` → `"themes/x.toml: colors.idle: Missing key; skipped"`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**; in `main.ts` add `UserThemes.layer` to `appLayer` and append its `issues` to `configIssues`.
- [ ] **Step 4: Run** `bun run check` → PASS.
- [ ] **Step 5: Commit** `feat(themes): load user themes from the config directory`

### Task 5: Preferences and the active-theme rule

**Files:**
- Create: `src/platform/preferences.ts`, `src/ui/theme/catalog.ts`
- Modify: `src/platform/paths.ts` (`preferencesFile`), `src/platform/index.ts`, `src/ui/theme/resolve.ts` (remove `themeName`), `src/ui/theme/index.ts`, `src/main.ts`, `tests/fakes/storage.ts` (memory `Preferences`)
- Test: `tests/platform/preferences.test.ts`, `tests/ui/theme.test.ts`

**Interfaces:**
- Produces (`platform/preferences.ts`):
  - `class ThemePreference extends Schema.Class<ThemePreference, {brand}>("ThemePreference")({ id: Schema.String, configTheme: Schema.String })`
  - File schema `{ version: Literal(1), theme: NullOr(ThemePreference) }` via `Schema.toCodecJson`
  - `class Preferences extends Context.Service<Preferences, { readonly theme: Effect.Effect<ThemePreference | undefined>; readonly setTheme: (preference: ThemePreference) => Effect.Effect<void> }>()("tuiaux/Preferences")` — same file discipline as `RepoHistory` (lock, re-read before write, `writeFileAtomic`, corrupt file renamed aside, never fails).
  - `Paths.preferencesFile` = `$XDG_STATE_HOME/tuiaux/preferences.json`
- Produces (`ui/theme/catalog.ts`):
  - `interface ThemeEntry { readonly id: string; readonly spec: ThemeSpec; readonly local: boolean }`
  - `themeEntries(user: ReadonlyArray<{ id: string; spec: ThemeSpec }>): ReadonlyArray<ThemeEntry>` — catalog + user, user wins on same id, sorted by `spec.name` (case-insensitive).
  - `activeTheme(input: { readonly configured: string; readonly preference: ThemePreference | undefined; readonly themes: ReadonlyArray<ThemeEntry> }): { readonly id: string; readonly issue: Option.Option<InvalidValue>; readonly stalePreference: boolean }` — rules 1–4 of spec 4.5; issue `{ key: "theme.name", expected: "a theme id, see tuiaux-themes or ~/.config/tuiaux/themes", got: JSON.stringify(configured), fallback: "terminal" }`.

- [ ] **Step 1: Failing tests** — `activeTheme`: no preference → configured; preference with matching `configTheme` → `preference.id`; preference with different `configTheme` → configured; preference to an unknown id → configured + `stalePreference: true`; unknown configured → `terminal` + issue. `themeEntries`: user `nord` replaces catalog `nord` with `local: true`; result sorted by name. `Preferences`: missing file → `undefined`; `setTheme` then `theme` round trip; corrupt file → `undefined` and a `preferences.json.corrupt-*` file exists; `setTheme` creates the directory.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**; `main.ts` computes `themes = themeEntries(userThemes.themes)` and `activeTheme(...)`, logs a stale preference, appends `issue`.
- [ ] **Step 4: Run** `bun run check` → PASS.
- [ ] **Step 5: Commit** `feat(themes): remember the chosen theme in preferences`

### Task 6: Live switching and the theme picker

**Files:**
- Create: `src/ui/components/theme-picker.tsx`
- Modify: `src/ui/app-context.ts`, `src/ui/theme/context.ts`, `src/ui/overlay.ts` (`ThemePicker: {}`), `src/ui/components/overlay-host.tsx`, `src/ui/components/index.ts`, `src/features/app/app.tsx` (`Root`, command `app.theme`), `src/main.ts`, `tests/support/app.tsx`
- Test: `tests/features/theme-picker.test.tsx`

**Interfaces:**
- Consumes: `ThemeEntry`, `resolveTheme`, `Preferences.setTheme`, `ThemePreference`.
- Produces:
  - `AppHandle` gains `readonly themes: ReadonlyArray<ThemeEntry>`, `readonly initialTheme: string`, `readonly resolveTheme: (id: string) => Theme` (unknown id → fallback spec), `readonly saveTheme: (id: string) => void` (main: runs `preferences.setTheme(new ThemePreference({ id, configTheme: config.theme.name }))` in the app runtime).
  - `ThemeSwitchContext = createContext<{ readonly active: string; readonly set: (id: string) => void }>` + `useThemeSwitch()` in `ui/theme/context.ts`.
  - `Root` props: `{ app, text }` (no `theme`); holds `active` in `useState(app.initialTheme)`, provides `ThemeContext` = `app.resolveTheme(active)` (memoized) and `ThemeSwitchContext`.
  - `ThemePicker({ close })`: `Dialog` titled `Theme`, input `Filter themes`, fuzzy on `` `${name} ${author}` ``; row `▌ <name> <author> <variant> local? ✓?` (`✓` in `accent` on the theme active at open); cursor starts there; moving cursor calls `set(id)`; `⏎` closes, calls `app.saveTheme(id)`, flashes `` `theme: ${name}` ``; `esc` calls `set(initial)` and closes.
  - Palette command `{ id: "app.theme", title: "Change theme…", group: "Actions", keys: [] }`.

- [ ] **Step 1: Failing tests** (`renderApp` gains `themes`/`saved` recording) — palette `"Change theme…"` opens `─ Theme ─` with `Tokyo Night` and `satisfies-labs`; typing `nord` leaves only Nord; `down` changes the background color of the frame (inspect a span's `bg` or theme via a probe) without saving; `esc` restores the initial theme and `saved` is empty; `⏎` saves `["<id>"]` and the flash shows `theme: <name>`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**; reuse `fuzzyScore`, `visibleWindow`, `Dialog`, the palette's row layout and keys (`↑↓`, `ctrl+n/p`).
- [ ] **Step 4: Run** `bun run check` → PASS; `bun run dev` manual check if a TTY is available.
- [ ] **Step 5: Commit** `feat(themes): switch theme live from the command palette`

### Task 7: Docs

**Files:** `docs/adr/0008-bundled-community-themes.md`, `docs/configuration.md`, `config.example.toml`, `GLOSSARY.md`, `docs/architecture.md`, `docs/roadmap.md`, `README.md` (themes section if any), `CONTRIBUTING.md` (link to tuiaux-themes)

- [ ] **Step 1:** ADR 0008: catalog bundled at build from `tuiaux-themes`, no runtime fetch (why, and that `themes update` stays possible); palette choice in `preferences.json`, most recent intent wins.
- [ ] **Step 2:** configuration: `theme.name` = theme id (catalog or user), user themes dir and format, precedence rule, `preferences.json` in "Files tuiaux writes"; `config.example.toml` list → link. Glossary: **Theme**, **Catalog**, **User theme**. Architecture: theme section, paths, `UserThemes`, `Preferences`. Roadmap: tick "User theme files", add "Community themes catalog" ✓.
- [ ] **Step 3: Run** `bun run check` → PASS.
- [ ] **Step 4: Commit** `docs(themes): document community and user themes`
