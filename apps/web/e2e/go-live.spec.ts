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

async function createReadyBusiness(page: Page, businessName: string) {
  const email = uniqueEmail("e2e-live");
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Live Owner");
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
  await page.getByLabel("Phone").fill("5125550177");
  await page.getByLabel("Street").fill("17 Live St");
  await page.getByLabel("City").fill("Austin");
  await page.getByLabel("State").fill("TX");
  await page.getByLabel("ZIP").fill("78704");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Confirm opening hours" })).toBeVisible();
  await page.getByRole("button", { name: "Save opening hours" }).click();
  await expect(
    page.getByRole("heading", { name: "Add what callers can ask about" }),
  ).toBeVisible();
  await page.getByLabel("Name").fill("Consult");
  await page.getByLabel("Description").fill("A short visit");
  await page.getByLabel("Starting price (USD)").fill("40");
  await page.getByRole("button", { name: "Add offering" }).click();
  await expect(page.getByRole("heading", { name: "Booking settings" })).toBeVisible();
  await page.getByRole("button", { name: "Save booking settings" }).click();
  await expect(page.getByRole("heading", { name: "Phone number" })).toBeVisible();
}

test("owner can assign a number, place a test call token, and go live", async ({
  page,
}) => {
  const businessName = `Live Shop ${Date.now()}`;
  await createReadyBusiness(page, businessName);

  await page.getByLabel("Area code").fill("512");
  await page.getByRole("button", { name: "Search numbers" }).click();
  await expect(page.getByRole("button", { name: "Use this number" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Use this number" }).first().click();
  await expect(page.getByText("Assigned number")).toBeVisible();

  const token = await page.request.post("/api/voice/session", {
    data: { language: "en" },
  });
  expect(token.ok()).toBeTruthy();
  const body = (await token.json()) as { callId?: string; wsUrl?: string };
  expect(body.callId).toBeTruthy();
  expect(body.wsUrl).toBeTruthy();

  await page.goto("/onboarding?step=live");
  await page.getByRole("button", { name: "Go live" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByText("Finish setup")).toHaveCount(0);

  await page.goto("/receptionist");
  await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();
});

test("go live works without a number and take offline closes the public link", async ({
  page,
}) => {
  const businessName = `Web Live ${Date.now()}`;
  await createReadyBusiness(page, businessName);
  await page.goto("/dashboard/numbers");
  await expect(page.getByText("Finish setup")).toBeVisible();
  await page.getByRole("button", { name: "Go live" }).click();
  await expect(page.getByText("This business is live.")).toBeVisible();

  await page.goto("/receptionist");
  await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();

  await page.goto("/dashboard/numbers");
  await page.getByRole("button", { name: "Take offline" }).click();
  await expect(page.getByText("This business is offline.")).toBeVisible();
  await page.goto("/receptionist");
  await expect(
    page.getByText(
      "The public link is not ready yet. Callers can use it after this business is live.",
    ),
  ).toBeVisible();
});
