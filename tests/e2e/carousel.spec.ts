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

test("selected index persists through mouse wheel scrolling", async ({ page }) => {
  await openBoosterModal(page);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 2, focused: 2 });

  const track = page.locator(".depth-blur-overlay-track");
  const box = await track.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.mouse.wheel(420, 0);
  }

  await expect.poll(async () => getIndices(page)).toEqual({ selected: 2, focused: 2 });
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
