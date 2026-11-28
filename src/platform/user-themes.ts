import { Context, Effect, FileSystem, Layer, Order, Path, Result } from "effect"

import { InvalidTheme } from "./config"
import { isNotFound } from "./files"
import { Paths } from "./paths"
import { decodeThemeFile } from "./theme-file"
import type { ThemeSpec } from "./theme-file"

export interface UserTheme {
  readonly id: string
  readonly spec: ThemeSpec
}

/**
 * Theme files in `~/.config/tuiaux/themes/<id>.toml`, read once at startup. Never fails: a missing or
 * unreadable directory means no user themes; a bad file is skipped and becomes an issue.
 */
export class UserThemes extends Context.Service<
  UserThemes,
  {
    /** Sorted by id. */
    readonly themes: ReadonlyArray<UserTheme>
    readonly issues: ReadonlyArray<InvalidTheme>
  }
>()("tuiaux/UserThemes") {
  static readonly layer = Layer.effect(
    UserThemes,
    Effect.gen(function* () {
      const { themesDir } = yield* Paths
      const fs = yield* FileSystem.FileSystem
      const path = yield* Path.Path

      const entries = yield* fs.readDirectory(themesDir).pipe(
        Effect.catchIf(isNotFound, () => Effect.succeed([])),
        Effect.catch(error =>
          Effect.logWarning("themes: unreadable directory", error).pipe(
            Effect.as([]),
          ),
        ),
      )

      const ids = entries
        .filter(name => name.endsWith(".toml"))
        .map(name => name.slice(0, -".toml".length))
        .toSorted(Order.String)

      const themes: Array<UserTheme> = []
      const issues: Array<InvalidTheme> = []

      for (const id of ids) {
        const file = `${id}.toml`

        const decoded = yield* fs
          .readFileString(path.join(themesDir, file))
          .pipe(
            Effect.map(source => decodeThemeFile(id, source)),
            Effect.catch(error =>
              Effect.succeed(Result.fail<string>(error.message)),
            ),
          )

        if (Result.isSuccess(decoded))
          themes.push({ id, spec: decoded.success })
        else issues.push(new InvalidTheme({ file, message: decoded.failure }))
      }

      if (issues.length > 0) yield* Effect.logWarning("themes: issues", issues)

      return { themes, issues }
    }),
  )
}
