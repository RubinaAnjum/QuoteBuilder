import { test, expect } from "@playwright/test";

// End-to-end happy path: create a product with tiers + features + an add-on,
// build a quote that uses that add-on, save, open the public share URL in a
// fresh context, and verify the line items + total render correctly.

test("create catalog, build quote, view share URL", async ({ page, browser }) => {
  const stamp = Date.now();
  const productName = `E2E Product ${stamp}`;
  const quoteName = `E2E Quote ${stamp}`;
  const customer = `E2E Customer ${stamp}`;

  // --- Create product ---
  await page.goto("/");
  await page.getByRole("link", { name: "New product" }).first().click();
  await page.getByLabel("Product name").fill(productName);
  await page.getByRole("button", { name: "Create product" }).click();

  // --- Edit product: set tier prices + one add-on feature ---
  await expect(page.getByRole("heading", { name: productName })).toBeVisible();

  // Set Growth tier base price to $50 (second tier by default seed).
  const tierInputs = page.locator("section >> nth=0").locator("input[type='number']");
  // 3 numeric inputs: Starter, Growth, Enterprise prices.
  await tierInputs.nth(0).fill("25");
  await tierInputs.nth(1).fill("50");
  await tierInputs.nth(2).fill("100");

  // Add a feature.
  await page.getByRole("button", { name: "+ Add feature" }).click();
  // Rename it.
  const featureNameInput = page.locator("table input").first();
  await featureNameInput.fill("E2E Add-on");

  // Make Growth column an ADDON, PER_SEAT, $50.
  const row = page.locator("table tbody tr").first();
  const selects = row.locator("select");
  await selects.nth(1).selectOption("ADDON"); // Growth availability
  await row.locator("select").nth(2).selectOption("PER_SEAT"); // pricing model
  await row.locator("input[type='number']").first().fill("50");

  await page.getByRole("button", { name: /^Save catalog$/ }).click();
  // Page reloads after save; wait for the saved state.
  await expect(page.getByRole("heading", { name: productName })).toBeVisible();

  // --- Build quote ---
  await page.getByRole("link", { name: "Build a quote" }).click();
  await page.getByLabel("Quote name").fill(quoteName);
  await page.getByLabel("Customer name").fill(customer);
  // Pick Growth tier.
  await page.getByRole("button", { name: /^Growth/ }).click();
  await page.getByLabel("Seats").fill("10");
  // Annual is default.
  // Select the add-on.
  await page.getByRole("checkbox").first().check();

  // Verify live preview shows a total.
  await expect(page.locator("text=Total").last()).toBeVisible();

  await page.getByRole("button", { name: /^Save quote$/ }).click();

  // --- Public quote view ---
  await page.waitForURL(/\/q\//);
  const shareUrl = page.url();
  await expect(page.getByText(quoteName)).toBeVisible();
  await expect(page.getByText(customer)).toBeVisible();
  await expect(page.getByText("E2E Add-on")).toBeVisible();
  // Base: 10 × 50 × 12 × 0.85 = 5100; addon: 10 × 50 × 12 = 6000; total = 11100
  await expect(page.getByText("$11,100.00")).toBeVisible();

  // --- Open in fresh context (no login required) ---
  const fresh = await browser.newContext();
  const freshPage = await fresh.newPage();
  await freshPage.goto(shareUrl);
  await expect(freshPage.getByText(quoteName)).toBeVisible();
  await expect(freshPage.getByText("$11,100.00")).toBeVisible();
  await fresh.close();
});
