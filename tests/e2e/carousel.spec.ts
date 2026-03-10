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
    const focused = cards.findIndex((card) => card.classList.contains("is-focused"));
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

test("hover temporarily overrides focused card and selected border dims", async ({ page }) => {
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
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 1, focused: 3 });

  const secondBorder = await page
    .locator(".depth-highlight-card")
    .nth(1)
    .evaluate((el) => getComputedStyle(el).borderTopColor);
  expect(secondBorder).not.toBe("rgb(235, 181, 10)");

  await page.mouse.move(1, 1);
  await expect.poll(async () => getIndices(page)).toEqual({ selected: 1, focused: 1 });
});

test("selected index persists when card scrolls out of initial viewport", async ({ page }) => {
  await openBoosterModal(page);

  for (let i = 0; i < 4; i += 1) {
    await page.keyboard.press("ArrowRight");
  }

  await expect.poll(async () => getIndices(page)).toEqual({ selected: 4, focused: 4 });
});
