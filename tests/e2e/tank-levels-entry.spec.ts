import { expect, test, type Page } from "@playwright/test";

// The e2e server runs without a database, so mount the day form directly
// through the Vite dev server.
const fixturePath = "/__e2e/tank-levels-day-form";

async function openForm(page: Page) {
  await page.route(`**${fixturePath}`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><head><meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <script type="module">
          import "/@id/__x00__virtual:react-router/inject-hmr-runtime";
        </script></head><body><div id="root"></div>
        <script type="module" src="/tests/e2e/fixtures/tank-levels-day-form.tsx"></script>
      </body></html>`,
    }),
  );
  await page.goto(fixturePath);
  await expect(level(page, "T1")).toBeVisible({ timeout: 30_000 });
}

function level(page: Page, code: string) {
  return page.getByLabel(`${code} level kg`);
}

function card(page: Page, code: string) {
  return page.locator("article").filter({ has: level(page, code) });
}

test.describe("tank level entry", () => {
  test.skip(
    Boolean(process.env.E2E_BASE_URL),
    "Needs the local Vite dev server to load the fixture",
  );
  test.setTimeout(60_000);

  test.beforeEach(async ({ page }) => {
    await openForm(page);
  });

  test("Tab moves straight to the next level input", async ({ page }) => {
    await level(page, "T1").focus();
    await page.keyboard.press("Tab");
    await expect(level(page, "T2")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(level(page, "T3")).toBeFocused();

    const summary = card(page, "T1").getByText("Note & photo (optional)");
    await summary.click();
    await expect(card(page, "T1").getByLabel("Note")).toBeVisible();
  });

  test("Enter advances to the next level without submitting", async ({
    page,
  }) => {
    await expect(level(page, "T1")).toHaveAttribute("enterkeyhint", "next");
    await expect(level(page, "T2")).toHaveAttribute("enterkeyhint", "next");
    await expect(level(page, "T3")).toHaveAttribute("enterkeyhint", "done");

    await level(page, "T1").fill("10000");
    await page.keyboard.press("Enter");
    await expect(level(page, "T2")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(level(page, "T3")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(level(page, "T3")).not.toBeFocused();
    await expect(page.getByText("Submitted")).toHaveCount(0);
  });

  test("shows hard validation errors on blur and clears them", async ({
    page,
  }) => {
    const input = level(page, "T1");
    const errors = page.locator("#level-error-cmtankone");

    await input.fill("-5");
    await expect(errors).toHaveCount(0);
    await page.keyboard.press("Tab");
    await expect(errors).toHaveText("Level cannot be negative.");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#level-error-cmtanktwo")).toHaveCount(0);

    await input.fill("10.5");
    await expect(errors).toHaveText("Level must be a whole number of kg.");
    await input.fill("10000");
    await expect(errors).toHaveCount(0);

    const second = level(page, "T2");
    await second.focus();
    await page.keyboard.type("e");
    await page.keyboard.press("Enter");
    await expect(page.locator("#level-error-cmtanktwo")).toHaveText(
      "Enter a valid level (kg).",
    );

    await page.getByRole("button", { name: "Save progress" }).click();
    await expect(page.getByText("Submitted")).toHaveCount(0);
  });

  test("shows soft warnings on blur and still submits", async ({ page }) => {
    const first = card(page, "T1");
    await level(page, "T1").fill("50000");
    await expect(first.getByText(/Over capacity/)).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(first.getByText(/Over capacity/)).toBeVisible();
    await expect(first.getByText(/Above high limit/)).toBeVisible();
    await expect(first.getByText(/Big jump from yesterday/)).toBeVisible();

    await level(page, "T2").fill("1000");
    await page.keyboard.press("Tab");
    await expect(card(page, "T2").getByText(/Below low limit/)).toBeVisible();

    await level(page, "T2").fill("10000");
    await page.keyboard.press("Tab");
    await expect(card(page, "T2").getByText(/Below low limit/)).toHaveCount(0);

    const before = await page.locator("#warn-cmtankone li").allTextContents();
    await page.getByRole("button", { name: "Save progress" }).click();
    await expect(page.getByText("Submitted")).toBeVisible();
    await expect(page.locator("#warn-cmtankone li")).toHaveText(before);

    await level(page, "T1").fill("10000");
    await page.keyboard.press("Tab");
    await expect(page.locator("#warn-cmtankone")).toHaveCount(0);
  });
});
