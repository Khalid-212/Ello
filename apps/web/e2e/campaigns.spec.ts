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
    throw new Error(`Mailbox lookup failed (${response.status()}): ${await response.text()}`);
  }
  return response.json() as Promise<{ url?: string }>;
}

test("campaign wizard checks consent and does not dial", async ({ page }) => {
  const ownerEmail = uniqueEmail("e2e-campaign");
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Campaign Owner");
  await page.getByLabel("Email").fill(ownerEmail);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible({
    timeout: 15_000,
  });
  const verify = await capturedEmail(page, ownerEmail, "verification");
  await page.goto(verify.url!);

  await page.goto("/onboarding");
  await page.getByLabel("Business name").fill("Little Cuts");
  await page.getByLabel("Phone").fill("5125550188");
  await page.getByLabel("Street").fill("18 Main");
  await page.getByLabel("City").fill("Austin");
  await page.getByLabel("State").fill("TX");
  await page.getByLabel("ZIP").fill("78704");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Confirm opening hours" })).toBeVisible();
  await page.getByRole("button", { name: "Save opening hours" }).click();
  await expect(
    page.getByRole("heading", { name: "Add what callers can ask about" }),
  ).toBeVisible();
  await page.getByLabel("Name").fill("Kids cut");
  await page.getByLabel("Description").fill("Haircut for children");
  await page.getByLabel("Starting price (USD)").fill("35");
  await page.getByRole("button", { name: "Add offering" }).click();
  await expect(page.getByRole("heading", { name: "Booking settings" })).toBeVisible();
  await page.getByRole("button", { name: "Save booking settings" }).click();
  await expect(page.getByRole("heading", { name: "Phone number" })).toBeVisible();
  await page.getByRole("link", { name: "Finish later" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: "Little Cuts" })).toBeVisible();

  await page.getByRole("link", { name: "Contacts" }).click();
  await page.getByLabel("Texta CSV").fill(
    ["phone,name,consent_outbound_voice", "5125550142,Jane,yes", "5125550199,Sam,no"].join("\n"),
  );
  await page.getByRole("button", { name: "Import contacts" }).click();
  await expect(page.getByText(/Imported 2/)).toBeVisible();

  await page.getByRole("link", { name: "Campaigns" }).click();
  await expect(page.getByRole("heading", { name: "New campaign" })).toBeVisible();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Spring cut");
  await page.getByLabel("Offer").fill("20% off a first cut");
  await page.getByRole("button", { name: "Create campaign" }).click();
  await expect(page.getByRole("heading", { name: "Spring cut" })).toBeVisible();
  await expect(page.getByRole("cell", { name: /Jane/ })).toBeVisible();
  await expect(page.getByRole("cell", { name: /Sam/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Check who can be called" }).click();
  await expect(page.getByText(/1 can be called/)).toBeVisible();

  await page.getByRole("button", { name: "Start calling" }).click();
  await expect(page.getByText(/No numbers were called/)).toBeVisible();
});
