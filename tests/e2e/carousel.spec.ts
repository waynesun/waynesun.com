import { expect, test, type Page } from "@playwright/test";

const openBoosterModal = async (page: Page) => {
  await page.goto("/");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: /open booster pack/i }).first().click();
  await expect(page.locator(".depth-blur-overlay")).toHaveClass(/is-open/);
  await expect(page.locator(".depth-highlight-card")).toHaveCount(6);
};

const getIndices = async (page: Page) => {
  return await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll(".depth-highlight-card"));
    const selected = cards.findIndex((card) => card.classList.contains("is-selected"));
    const focused = cards.findIndex((card) => card === document.activeElement);
    return { selected, focused };
  });
};

test("keyboard navigation updates selected and focused index in order", async ({ page }) => {
  await openBoosterModal(page);

  await expect.poll(async () => getIndices(page)).toEqual({ selected: 0, focused: 0 });

  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 1, focused: 1 });

  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 2, focused: 2 });

  await page.keyboard.press("Home");
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 0, focused: 0 });

  await page.keyboard.press("End");
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 5, focused: 5 });
});

test("pointer hover does not override selected card state", async ({ page }) => {
  await openBoosterModal(page);
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 1, focused: 1 });

  const track = page.locator(".depth-blur-overlay-track");
  const box = await track.boundingBox();
  if (box) {
    await page.mouse.move(box.x + 8, box.y + 8);
  }

  const fourthCard = page.locator(".depth-highlight-card").nth(3);
  await fourthCard.hover();
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 1, focused: 1 });
});

test("selected index persists when card scrolls out of initial viewport", async ({ page }) => {
  await openBoosterModal(page);

  for (let i = 0; i < 4; i += 1) {
    await page.keyboard.press("ArrowRight");
  }

  await expect.poll(async () => getIndices(page)).toEqual({ selected: 4, focused: 4 });
});

test("horizontal wheel scrolling updates selected card continuously", async ({ page }) => {
  await openBoosterModal(page);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 2, focused: 2 });

  const track = page.locator(".depth-blur-overlay-track");
  const box = await track.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.mouse.wheel(520, 0);
  }

  await expect
    .poll(async () => {
      const { selected } = await getIndices(page);
      return selected;
    })
    .toBeGreaterThan(2);
});

test("selected index persists through drag scrolling", async ({ page }) => {
  await openBoosterModal(page);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 3, focused: 3 });

  const track = page.locator(".depth-blur-overlay-track");
  const box = await track.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5, { steps: 6 });
    await page.mouse.up();
  }

  const indices = await getIndices(page);
  expect(indices.selected).toBe(3);
});

test("tab order is deterministic across selected card, nav controls, and close", async ({ page }) => {
  await openBoosterModal(page);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".depth-highlight-card").nth(1)).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(page.locator(".depth-blur-overlay-nav-button").first()).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(page.locator(".depth-blur-overlay-nav-button").nth(1)).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(page.locator(".depth-blur-overlay-close")).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(page.locator(".depth-highlight-card").nth(1)).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await expect(page.locator(".depth-blur-overlay-close")).toBeFocused();
});

test("arrow keys clamp at bounds and never skip order", async ({ page }) => {
  await openBoosterModal(page);

  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 0, focused: 0 });

  for (let i = 0; i < 10; i += 1) {
    await page.keyboard.press("ArrowRight");
  }
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 5, focused: 5 });

  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 5, focused: 5 });
});

test("rapid directional input keeps deterministic selected index", async ({ page }) => {
  await openBoosterModal(page);

  const sequence = [
    "ArrowRight",
    "ArrowRight",
    "ArrowLeft",
    "ArrowRight",
    "ArrowRight",
    "ArrowRight",
    "ArrowLeft",
    "ArrowLeft",
    "ArrowRight",
  ] as const;

  let expected = 0;
  for (const key of sequence) {
    if (key === "ArrowRight") {
      expected = Math.min(5, expected + 1);
    } else {
      expected = Math.max(0, expected - 1);
    }
    await page.keyboard.press(key);
    await expect.poll(async () => getIndices(page)).toEqual({ selected: expected, focused: expected });
  }
});

test("vertical wheel does not remap to horizontal carousel movement", async ({ page }) => {
  await openBoosterModal(page);
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 0, focused: 0 });

  const track = page.locator(".depth-blur-overlay-track");
  const box = await track.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.mouse.wheel(0, 520);
  }

  await expect.poll(async () => getIndices(page)).toEqual({ selected: 0, focused: 0 });
});

test("closing and reopening resets to first selected card", async ({ page }) => {
  await openBoosterModal(page);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 2, focused: 2 });

  await page.keyboard.press("Escape");
  await expect(page.locator(".depth-blur-overlay")).not.toHaveClass(/is-open/);

  await page.getByRole("button", { name: /open booster pack/i }).first().click();
  await expect(page.locator(".depth-blur-overlay")).toHaveClass(/is-open/);
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 0, focused: 0 });
});

test("touch pointer does not activate desktop drag mode", async ({ page }) => {
  await openBoosterModal(page);
  const track = page.locator(".depth-blur-overlay-track");

  await track.dispatchEvent("pointerdown", {
    button: 0,
    pointerId: 11,
    pointerType: "touch",
    clientX: 320,
    clientY: 320,
    isPrimary: true,
  });

  await expect(track).not.toHaveClass(/is-dragging/);
});
