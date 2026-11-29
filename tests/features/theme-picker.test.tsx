import { expect, test } from "bun:test"

import { renderApp, stateOf } from "../support/app"

const open = async () => {
  const app = await renderApp(stateOf(), { height: 40 })

  await app.interact(() => app.setup.mockInput.pressKey("k", { ctrl: true }))
  await app.press(..."theme")
  await app.interact(() => app.setup.mockInput.pressEnter())

  return app
}

test("the palette opens the theme picker with every theme", async () => {
  const app = await open()
  const frame = app.frame()

  expect(frame).toContain("─ Theme ─")
  expect(frame).toContain("Tokyo Night")
  expect(frame).toContain("satisfies-labs")
  expect(frame).toContain("✓")
})

test("typing filters on the name", async () => {
  const app = await open()

  await app.press(..."nord")

  expect(app.frame()).toContain("Nord")
  expect(app.frame()).not.toContain("Tokyo Night")
})

test("moving the cursor previews the theme without saving it", async () => {
  const app = await open()

  expect(app.active()).toBe("tuiaux-dark")

  await app.press("ARROW_DOWN")

  expect(app.active()).toBe("tuiaux-light")
  expect(app.saved()).toEqual([])
})

test("esc restores the theme active at open and saves nothing", async () => {
  const app = await open()

  await app.press(
    "ARROW_DOWN",
    "ARROW_DOWN",
    "ARROW_UP",
    "ARROW_UP",
    "ARROW_UP",
  )
  expect(app.active()).not.toBe("tuiaux-dark")

  await app.interact(() => app.setup.mockInput.pressEscape())

  expect(app.frame()).not.toContain("─ Theme ─")
  expect(app.active()).toBe("tuiaux-dark")
  expect(app.saved()).toEqual([])
})

test("enter keeps the theme, saves it and confirms", async () => {
  const app = await open()

  await app.press(..."nord")
  await app.interact(() => app.setup.mockInput.pressEnter())

  expect(app.frame()).not.toContain("─ Theme ─")
  expect(app.active()).toBe("nord")
  expect(app.saved()).toEqual(["nord"])
  expect(app.frame()).toContain("theme: Nord")
})

test("clearing the filter goes back to the theme active at open", async () => {
  const app = await open()

  await app.press(..."nord")
  expect(app.active()).toBe("nord")

  await app.press("BACKSPACE", "BACKSPACE", "BACKSPACE", "BACKSPACE")

  expect(app.active()).toBe("tuiaux-dark")
})

test("no match shows the theme active at open and enter does nothing", async () => {
  const app = await open()

  await app.press(..."xqxq")
  expect(app.frame()).toContain("No matches")
  expect(app.active()).toBe("tuiaux-dark")

  await app.interact(() => app.setup.mockInput.pressEnter())

  expect(app.frame()).toContain("─ Theme ─")
  expect(app.saved()).toEqual([])
})

test("a narrow terminal keeps the name and the ✓, drops the details", async () => {
  const app = await renderApp(stateOf(), { width: 44, height: 40 })

  await app.interact(() => app.setup.mockInput.pressKey("k", { ctrl: true }))
  await app.press(..."theme")
  await app.interact(() => app.setup.mockInput.pressEnter())

  const row = app
    .frame()
    .split("\n")
    .find(line => line.includes("tuiaux Dark"))

  expect(row).toContain("✓")
  expect(row).not.toContain("satisfies-labs")
})
