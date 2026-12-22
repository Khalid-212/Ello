import { expect, test, type Page } from "@playwright/test";

const PASSWORD = "ElloTest-9xQv2m!";

function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
}

function slugify(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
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

async function createOwnerBusiness(page: Page, businessName: string) {
  const email = uniqueEmail("e2e-share");
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Share Owner");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible({
    timeout: 15_000,
  });
  const verify = await capturedEmail(page, email, "verification");
  await page.goto(verify.url!);

  await page.goto("/onboarding");
  await page.getByLabel("Business name").fill(businessName);
  await page.getByLabel("Phone").fill("5125550199");
  await page.getByLabel("Street").fill("9 Share St");
  await page.getByLabel("City").fill("Austin");
  await page.getByLabel("State").fill("TX");
  await page.getByLabel("ZIP").fill("78704");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Confirm opening hours" })).toBeVisible();
}

test("draft Line says the public link is not ready", async ({ page }) => {
  const businessName = `Share Draft ${Date.now()}`;
  await createOwnerBusiness(page, businessName);
  await page.goto("/receptionist");
  await expect(page.getByRole("heading", { name: "Line" })).toBeVisible();
  await expect(
    page.getByText("The public link is not ready yet. Callers can use it after this business is live."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy link" })).toHaveCount(0);
  await expect(page.getByText("/call/")).toHaveCount(0);

  await page.goto("/dashboard");
  await expect(page.getByRole("button", { name: "Copy link" })).toHaveCount(0);
  await page.goto("/dashboard/settings");
  await expect(page.getByRole("button", { name: "Copy link" })).toHaveCount(0);
});

test("LIVE Line copies a public URL that opens signed out", async ({
  page,
  browser,
}) => {
  const businessName = `Share Live ${Date.now()}`;
  const slug = slugify(businessName);
  await createOwnerBusiness(page, businessName);

  const live = await page.request.post("/api/test/business-status", {
    data: { slug, status: "LIVE" },
  });
  expect(live.ok()).toBeTruthy();

  await page.goto("/receptionist");
  await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();
  const publicUrl = page.locator(".line-share-url");
  await expect(publicUrl).toContainText(`/call/${slug}`);

  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByText("Link copied.")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(`/call/${slug}`);

  const visitor = await browser.newPage();
  await visitor.goto(copied);
  await expect(visitor.getByRole("heading", { name: "Line" })).toBeVisible();
  await expect(visitor.getByText(businessName)).toBeVisible();
  await expect(visitor.getByRole("button", { name: "Copy link" })).toHaveCount(0);
  await visitor.close();

  const suspended = await page.request.post("/api/test/business-status", {
    data: { slug, status: "SUSPENDED" },
  });
  expect(suspended.ok()).toBeTruthy();
  await page.goto("/receptionist");
  await expect(
    page.getByText("The public link is not ready yet. Callers can use it after this business is live."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy link" })).toHaveCount(0);
});
