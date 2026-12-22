import { expect, test, type Page } from "@playwright/test";

const PASSWORD = "ElloTest-9xQv2m!";

function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
}

async function capturedEmail(page: Page, to: string, kind?: string) {
  const url = kind
    ? `/api/test/mailbox?to=${encodeURIComponent(to)}&kind=${kind}`
    : `/api/test/mailbox?to=${encodeURIComponent(to)}`;
  const response = await page.request.get(url);
  if (!response.ok()) {
    throw new Error(
      `Mailbox lookup failed (${response.status()}): ${await response.text()}`,
    );
  }
  return response.json() as Promise<{ url?: string }>;
}

test("owner can turn on a menu and add an information-only item", async ({
  page,
}) => {
  const email = uniqueEmail("e2e-menu");
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Menu Owner");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible({
    timeout: 15_000,
  });
  const verify = await capturedEmail(page, email, "verification");
  await page.goto(verify.url!);

  await page.goto("/onboarding");
  await page.getByLabel("Business name").fill("Harbor Cafe");
  await page.getByLabel("Phone").fill("5125550188");
  await page.getByLabel("Street").fill("8 Harbor");
  await page.getByLabel("City").fill("Austin");
  await page.getByLabel("State").fill("TX");
  await page.getByLabel("ZIP").fill("78704");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Confirm opening hours" })).toBeVisible();
  await page.getByRole("button", { name: "Save opening hours" }).click();
  await expect(
    page.getByRole("heading", { name: "Add what callers can ask about" }),
  ).toBeVisible();
  await page.getByLabel("Name").fill("Table for two");
  await page.getByLabel("Description").fill("Dinner seating");
  await page.getByLabel("Starting price (USD)").fill("0");
  await page.getByRole("button", { name: "Add offering" }).click();
  await expect(page.getByRole("heading", { name: "Booking settings" })).toBeVisible();

  await page.goto("/dashboard/settings");
  await expect(page.getByRole("heading", { name: "Opening hours" })).not.toBeVisible();
  await page.getByRole("tab", { name: "Catalog" }).click();
  await expect(page.getByRole("heading", { name: "Menu items" })).toHaveCount(0);
  await page.getByLabel("This business has a menu").check();
  await page.getByRole("button", { name: "Save menu setting" }).click();
  await expect(page.getByText("Menu setting saved.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Menu items" })).toBeVisible();

  const menu = page.locator("#menu");
  const menuAdd = menu.locator("form").filter({
    has: page.getByRole("button", { name: "Add menu item" }),
  });
  await menuAdd.getByLabel("Name").fill("Latte");
  await menuAdd.getByLabel("Description").fill("House latte");
  await menuAdd.getByLabel("Starting price (USD)").fill("4.50");
  await menuAdd.getByRole("button", { name: "Add menu item" }).click();
  await expect(menu.locator(".offering-card")).toContainText("Latte");
  await expect(menu.locator(".offering-card")).toContainText("House latte");
  await menu.getByRole("button", { name: "Add menu item" }).click();
  await expect(menuAdd.getByLabel("Name")).toHaveValue("");
  await expect(menuAdd.getByLabel("Description")).toHaveValue("");
  await expect(menuAdd.getByLabel("Starting price (USD)")).toHaveValue("");
  await expect(
    page.locator("#offerings .offering-card"),
  ).toContainText("Table for two");

  await menuAdd.getByLabel("Name").fill("Mocha");
  await menuAdd.getByLabel("Description").fill("Dark mocha");
  await menuAdd.getByLabel("Starting price (USD)").fill("5");
  await menuAdd.getByRole("button", { name: "Add menu item" }).click();
  await expect(menu.locator(".offering-card")).toHaveCount(2);
  await menu.getByRole("button", { name: "Add menu item" }).click();
  await expect(menuAdd.getByLabel("Name")).toHaveValue("");
  await expect(menuAdd.getByLabel("Description")).toHaveValue("");
  await expect(menuAdd.getByLabel("Starting price (USD)")).toHaveValue("");

  await page.getByLabel("This business has a menu").uncheck();
  await page.getByRole("button", { name: "Save menu setting" }).click();
  await expect(page.getByRole("heading", { name: "Menu items" })).toHaveCount(0);
  const mixedCards = page.locator("#offerings .offering-card");
  await expect(mixedCards).toHaveCount(3);
  await expect(mixedCards.nth(0)).toContainText("Table for two");
  await expect(mixedCards.nth(1)).toContainText("Latte");
  await expect(mixedCards.nth(2)).toContainText("Mocha");
});
