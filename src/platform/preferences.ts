import {
  Context,
  Effect,
  FileSystem,
  Layer,
  Option,
  Path,
  Schema,
  Semaphore,
} from "effect"

import { readFileIfExists, writeFileAtomic } from "./files"
import { Paths } from "./paths"

/** A theme picked in the app, with the config's `theme.name` at that moment. */
export class ThemePreference extends Schema.Class<
  ThemePreference,
  { readonly brand: unique symbol }
>("ThemePreference")({
  id: Schema.String,
  /** `theme.name` when the pick was made: a later config edit wins over the pick. */
  configTheme: Schema.String,
}) {}

const PreferencesFile = Schema.toCodecJson(
  Schema.Struct({
    version: Schema.Literal(1),
    theme: Schema.NullOr(ThemePreference),
  }),
)

/**
 * Choices made in the app, in `~/.local/state/tuiaux/preferences.json`. Never fails: I/O problems are
 * logged and the preferences behave as empty. Writes re-read the file first and are atomic. A corrupt
 * file is moved aside, never overwritten blindly.
 */
export class Preferences extends Context.Service<
  Preferences,
  {
    readonly theme: Effect.Effect<ThemePreference | undefined>
    readonly setTheme: (preference: ThemePreference) => Effect.Effect<void>
  }
>()("tuiaux/Preferences") {
  static readonly layer = Layer.effect(
    Preferences,
    Effect.gen(function* () {
      const { preferencesFile } = yield* Paths
      const fs = yield* FileSystem.FileSystem
      const path = yield* Path.Path
      const lock = yield* Semaphore.make(1)

      const provide = <A, E>(
        self: Effect.Effect<A, E, FileSystem.FileSystem | Path.Path>,
      ) =>
        self.pipe(
          Effect.provideService(FileSystem.FileSystem, fs),
          Effect.provideService(Path.Path, path),
        )

      const read = Effect.gen(function* () {
        const content = yield* readFileIfExists(preferencesFile)

        if (Option.isNone(content)) return undefined

        const decoded = yield* Schema.decodeEffect(
          Schema.fromJsonString(PreferencesFile),
        )(content.value).pipe(Effect.option)

        if (Option.isSome(decoded)) return decoded.value
        const aside = `${preferencesFile}.corrupt-${Date.now()}`
        yield* Effect.logWarning(
          "preferences: unreadable file moved aside",
          aside,
        )
        yield* fs.rename(preferencesFile, aside)

        return undefined
      })

      return {
        theme: lock.withPermit(read).pipe(
          provide,
          Effect.map(file => file?.theme ?? undefined),
          Effect.catchCause(cause =>
            Effect.logWarning("preferences: read failed", cause).pipe(
              Effect.as(undefined),
            ),
          ),
        ),

        setTheme: Effect.fn("Preferences.setTheme")(function* (
          preference: ThemePreference,
        ) {
          yield* lock
            .withPermit(
              // Re-read so fields another process wrote survive, once there are more than one.
              read.pipe(
                Effect.flatMap(() =>
                  Schema.encodeEffect(PreferencesFile)({
                    version: 1,
                    theme: preference,
                  }),
                ),
                Effect.flatMap(json =>
                  writeFileAtomic(
                    preferencesFile,
                    `${JSON.stringify(json, null, 2)}\n`,
                  ),
                ),
              ),
            )
            .pipe(
              provide,
              Effect.catchCause(cause =>
                Effect.logWarning("preferences: setTheme failed", cause),
              ),
            )
        }),
      }
    }),
  )
}
