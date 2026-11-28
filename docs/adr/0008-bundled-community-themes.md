# Community themes are bundled at build, the picked theme is app state

Themes live in a public catalog, [`satisfies-labs/tuiaux-themes`](https://github.com/satisfies-labs/tuiaux-themes): one TOML file per theme, added by pull request and approved by owners. Its CI validates them with tuiaux's own `bun run themes check`, so the catalog and the app share one format. A weekly workflow in tuiaux (`themes-sync.yml`) runs `bun run themes sync`, which regenerates `src/ui/theme/catalog.generated.ts`, and opens a pull request when a theme changed. The catalog ships inside the binary: tuiaux never fetches themes at runtime.

Why: no network at startup, no cache or offline states to handle, and the data is tiny. A new theme waits for a release. A later `tuiaux themes update` stays possible, since the files and the format would be the same.

The theme picked in the command palette is stored in `$XDG_STATE_HOME/tuiaux/preferences.json`, because the app never writes `config.toml`. The most recent intent wins: a pick made since `theme.name` last changed beats the config; an unknown pick falls back to the config, an unknown config to `terminal`. A bad `theme.name` is always reported, even while a pick hides it.

## Considered options

- Fetch the catalog at runtime (kitty): needs network, a cache and offline states for a few kilobytes of colors.
- A registry of links to theme repos (Obsidian, Zed): built for thousands of extensions, overkill for color files.
- An app-written file included from `config.toml` (kitty's `current-theme.conf`): the app would own part of the user's config.
