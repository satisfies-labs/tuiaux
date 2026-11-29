import { expect, test } from "bun:test"

import { InvalidTheme } from "../../src/platform"
import { describeIssue } from "../../src/ui/describe"

test("an invalid user theme names its file and says it is skipped", () => {
  expect(
    describeIssue(
      new InvalidTheme({ file: "x.toml", message: "colors.idle: Missing key" }),
    ),
  ).toBe("themes/x.toml: colors.idle: Missing key; skipped")
})
