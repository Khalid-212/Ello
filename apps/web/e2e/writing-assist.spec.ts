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

test("owner can draft and fix an offering description with AI", async ({
  page,
}) => {
  const email = uniqueEmail("e2e-writing");
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Writing Owner");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible({
    timeout: 15_000,
  });
  const verify = await capturedEmail(page, email, "verification");
  await page.goto(verify.url!);

  await page.goto("/onboarding");
  await page.getByLabel("Business name").fill("Harbor Cuts");
  await page.getByRole("button", { name: "Draft with AI" }).click();
  await expect(page.getByLabel("About")).toHaveValue(
    "Harbor Cuts. Ask us for the details.",
  );
  await page.getByLabel("Phone").fill("5125550177");
  await page.getByLabel("Street").fill("12 Harbor");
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
  await page.getByRole("button", { name: "Draft with AI" }).click();
  await expect(page.getByLabel("Description")).toHaveValue(
    "Kids cut. Ask us for the details.",
  );
  await page.getByLabel("Description").fill("Haircut for children");
  await page.getByRole("button", { name: "Fix with AI" }).click();
  await expect(page.getByLabel("Description")).toHaveValue("Haircut for children");
  await page.getByLabel("Starting price (USD)").fill("35");
  await page.getByRole("button", { name: "Add offering" }).click();
  await expect(page.getByRole("heading", { name: "Booking settings" })).toBeVisible();
});
