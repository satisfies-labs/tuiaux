import { expect } from "bun:test"
import { Effect, FileSystem, Layer, Path } from "effect"

import { Paths, Preferences, ThemePreference } from "../../src/platform"
import { layer } from "../support/effect"
import { TestPlatform } from "../support/platform"

const nord = new ThemePreference({ id: "nord", configTheme: "terminal" })

layer(Layer.provideMerge(Preferences.layer, TestPlatform))(it => {
  it.effect("no file means no preference", () =>
    Effect.gen(function* () {
      const preferences = yield* Preferences
      expect(yield* preferences.theme).toBeUndefined()
    }),
  )

  it.effect("setTheme creates the directory and the theme reads back", () =>
    Effect.gen(function* () {
      const preferences = yield* Preferences
      const { preferencesFile } = yield* Paths
      const fs = yield* FileSystem.FileSystem
      yield* preferences.setTheme(nord)
      expect(yield* preferences.theme).toEqual(nord)
      expect(JSON.parse(yield* fs.readFileString(preferencesFile))).toEqual({
        version: 1,
        theme: { id: "nord", configTheme: "terminal" },
      })
    }),
  )

  it.effect(
    "a corrupt file is moved aside, not overwritten, and reads as no preference",
    () =>
      Effect.gen(function* () {
        const preferences = yield* Preferences
        const { preferencesFile } = yield* Paths
        const fs = yield* FileSystem.FileSystem
        const path = yield* Path.Path
        const dir = path.dirname(preferencesFile)
        yield* fs.makeDirectory(dir, { recursive: true })
        yield* fs.writeFileString(preferencesFile, "{ not json")
        expect(yield* preferences.theme).toBeUndefined()

        const aside = (yield* fs.readDirectory(dir)).find(f =>
          f.startsWith("preferences.json.corrupt-"),
        )

        expect(aside).toBeDefined()
        expect(yield* fs.readFileString(path.join(dir, aside ?? ""))).toBe(
          "{ not json",
        )
      }),
  )
})
