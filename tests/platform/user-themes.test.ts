import { expect } from "bun:test"
import { Effect, FileSystem, Path } from "effect"

import { Paths, UserThemes } from "../../src/platform"
import { layer } from "../support/effect"
import { TestPlatform } from "../support/platform"

const COLORS = `[colors]
bg = "#2e3440"
surface = "#3b4252"
selection = "#434c5e"
line = "#4c566a"
text = "#eceff4"
muted = "#d8dee9"
accent = "#88c0d0"
success = "#a3be8c"
running = "#ebcb8b"
failure = "#bf616a"
`

const HEADER = `name = "Mine"\nauthor = "me"\nvariant = "dark"\n\n`

/** Reads the user themes, building the layer after the files are written. */
const userThemes = Effect.gen(function* () {
  return yield* UserThemes
}).pipe(Effect.provide(UserThemes.layer))

const writeThemes = (files: Record<string, string>) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path
    const { themesDir } = yield* Paths
    yield* fs.makeDirectory(themesDir, { recursive: true })

    for (const [name, content] of Object.entries(files))
      yield* fs.writeFileString(path.join(themesDir, name), content)
  })

layer(TestPlatform)(it => {
  it.effect("a missing themes directory means no user themes", () =>
    Effect.map(userThemes, ({ themes, issues }) => {
      expect(themes).toEqual([])
      expect(issues).toEqual([])
    }),
  )

  it.effect("invalid files are skipped and reported; others ignored", () =>
    Effect.gen(function* () {
      yield* writeThemes({
        "mine.toml": `${HEADER}${COLORS}idle = "#616e88"\n`,
        "broken.toml": "name = = 1\n",
        "partial.toml": `${HEADER}${COLORS}`,
        "notes.txt": "not a theme",
      })
      const { themes, issues } = yield* userThemes
      expect(themes.map(t => t.id)).toEqual(["mine"])
      expect(themes[0]?.spec.name).toBe("Mine")
      expect(issues.map(i => i.file)).toEqual(["broken.toml", "partial.toml"])
      expect(issues[1]?.message).toContain("idle")
    }),
  )

  it.effect("themes are sorted by id, not by file name", () =>
    Effect.gen(function* () {
      const theme = `${HEADER}${COLORS}idle = "#616e88"\n`
      yield* writeThemes({ "nord-light.toml": theme, "nord.toml": theme })
      const { themes } = yield* userThemes
      expect(themes.map(t => t.id)).toEqual(["nord", "nord-light"])
    }),
  )

  it.effect("an unreadable themes directory means no user themes", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const path = yield* Path.Path
      const { themesDir } = yield* Paths
      yield* fs.makeDirectory(path.dirname(themesDir), { recursive: true })
      yield* fs.writeFileString(themesDir, "not a directory")
      const { themes, issues } = yield* userThemes
      expect(themes).toEqual([])
      expect(issues).toEqual([])
    }),
  )

  it.effect("a file that can't be read becomes an issue", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const path = yield* Path.Path
      const { themesDir } = yield* Paths
      yield* fs.makeDirectory(path.join(themesDir, "odd.toml"), {
        recursive: true,
      })
      const { themes, issues } = yield* userThemes
      expect(themes).toEqual([])
      expect(issues.map(i => i.file)).toEqual(["odd.toml"])
    }),
  )
})
