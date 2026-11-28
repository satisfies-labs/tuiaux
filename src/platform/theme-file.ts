import { Result, Schema, SchemaIssue } from "effect"
import { Toml } from "effect/encoding"

import { ColorValue } from "./config"
import type { ColorToken } from "./config"

export const THEME_VARIANTS = ["dark", "light", "auto"] as const

// Spelled out so the keys stay literal; `satisfies` checks they are exactly `COLOR_TOKENS`.
const Colors = Schema.Struct({
  bg: ColorValue,
  surface: ColorValue,
  selection: ColorValue,
  line: ColorValue,
  text: ColorValue,
  muted: ColorValue,
  accent: ColorValue,
  success: ColorValue,
  running: ColorValue,
  failure: ColorValue,
  idle: ColorValue,
} satisfies Record<ColorToken, typeof ColorValue>)

/** One `<id>.toml` theme file: the catalog, user themes and the themes repo CI all decode it. */
export const ThemeFile = Schema.Struct({
  name: Schema.NonEmptyString,
  author: Schema.NonEmptyString,
  variant: Schema.Literals(THEME_VARIANTS),
  colors: Colors,
})

export type ThemeSpec = typeof ThemeFile.Type

export const isThemeId = (id: string): boolean =>
  /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)

const formatIssue = SchemaIssue.makeFormatterDefault()

/** Pure: theme id + TOML text → spec, or a one-line reason. */
export const decodeThemeFile = (
  id: string,
  source: string,
): Result.Result<ThemeSpec, string> => {
  if (!isThemeId(id)) {
    return Result.fail(
      `invalid id "${id}": use lowercase letters, digits and dashes`,
    )
  }

  const parsed = Toml.parse(source)

  if (Result.isFailure(parsed)) {
    // The parser ends its message with the position: "Invalid value '=' at line 1, column 9".
    const match = /^(.*) (at line \d+, column \d+)$/s.exec(
      parsed.failure.message,
    )

    return Result.fail(
      match?.[1] !== undefined && match[2] !== undefined
        ? `invalid TOML ${match[2]}: ${match[1]}`
        : `invalid TOML: ${parsed.failure.message}`,
    )
  }

  return Schema.decodeUnknownResult(ThemeFile)(parsed.success, {
    onExcessProperty: "error",
  }).pipe(
    Result.mapError(error =>
      formatIssue(error.issue).replace(/\s*\n\s*/g, " "),
    ),
  )
}
