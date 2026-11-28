import { describe, expect, test } from "bun:test"
import { Result } from "effect"
import { readFile } from "node:fs/promises"
import { join } from "node:path"

import { decodeThemeFile, isThemeId } from "../../src/platform"

const fixture = (kind: "valid" | "invalid", id: string) =>
  readFile(
    join(import.meta.dir, "../fixtures/themes", kind, `${id}.toml`),
    "utf8",
  )

const failureOf = async (id: string) => {
  const decoded = decodeThemeFile(id, await fixture("invalid", id))

  return Result.isFailure(decoded) ? decoded.failure : "decoded"
}

describe("isThemeId", () => {
  test("kebab-case ids only", () => {
    expect(isThemeId("tuiaux-dark")).toBe(true)
    expect(isThemeId("nord2")).toBe(true)
    expect(isThemeId("Bad_Id")).toBe(false)
    expect(isThemeId("-nord")).toBe(false)
    expect(isThemeId("nord-")).toBe(false)
    expect(isThemeId("")).toBe(false)
  })
})

describe("decodeThemeFile", () => {
  test("valid file → spec", async () => {
    expect(decodeThemeFile("nord", await fixture("valid", "nord"))).toEqual(
      Result.succeed({
        name: "Nord",
        author: "satisfies-labs",
        variant: "dark",
        colors: {
          bg: "#2e3440",
          surface: "#3b4252",
          selection: "#434c5e",
          line: "#4c566a",
          text: "#eceff4",
          muted: "#d8dee9",
          accent: "#88c0d0",
          success: "#a3be8c",
          running: "#ebcb8b",
          failure: "#bf616a",
          idle: "#616e88",
        },
      }),
    )
  })

  test("missing token → names it", async () => {
    expect(await failureOf("missing-token")).toContain("idle")
  })

  test("invalid id → says so", async () => {
    expect(await failureOf("Bad_Id")).toContain('invalid id "Bad_Id"')
  })

  test("bad color → names the token", async () => {
    expect(await failureOf("bad-color")).toContain("accent")
  })

  test("unknown key → names it", async () => {
    expect(await failureOf("extra-key")).toContain("homepage")
  })

  test("TOML syntax error → one line with the position", () => {
    const decoded = decodeThemeFile("broken", "name = =")

    expect(decoded).toEqual(
      Result.fail("invalid TOML at line 1, column 9: Invalid value '='"),
    )
  })

  test("failures are one line", async () => {
    for (const id of ["missing-token", "bad-color", "extra-key"]) {
      expect(await failureOf(id)).not.toContain("\n")
    }
  })
})
