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

test("signed-out landing still offers sign in and get started", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Get started" }).first(),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Open desk" })).toHaveCount(0);
});

test("unauthenticated writes and dashboard are rejected", async ({ request, page }) => {
  const tools = await request.post("/api/voice/session", {
    data: { language: "en" },
  });
  expect(tools.status()).toBe(401);

  const calls = await request.post("/api/calls", { data: {} });
  expect(calls.status()).toBe(401);

  const webhook = await request.post("/api/telephony/webhook", {
    data: { data: { event_type: "call.initiated" } },
  });
  expect(webhook.status()).toBe(401);

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/sign-in/);

  await page.goto("/receptionist");
  await expect(page).toHaveURL(/\/sign-in/);

  const memberCall = await request.post("/api/retell/web-call");
  expect(memberCall.status()).toBe(401);

  const writing = await request.post("/api/writing/assist", {
    data: { field: "offering_description", name: "Checkup" },
  });
  expect(writing.status()).toBe(401);
});

test("sign up, verify, create business, invite, staff login", async ({
  page,
  browser,
}) => {
  const ownerEmail = uniqueEmail("e2e-owner");
  const staffEmail = uniqueEmail("e2e-staff");

  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Pat Owner");
  await page.getByLabel("Email").fill(ownerEmail);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page).toHaveURL(new RegExp(`/verify-email\\?email=${encodeURIComponent(ownerEmail)}`));

  const firstVerify = await capturedEmail(page, ownerEmail, "verification");
  expect(firstVerify.url).toBeTruthy();
  await page.getByRole("button", { name: "Resend verification email" }).click();
  await expect(
    page.getByText("If that address still needs verification, we sent another link."),
  ).toBeVisible();
  const verify = await capturedEmail(page, ownerEmail, "verification");
  expect(verify.url).toBeTruthy();
  await page.goto(verify.url!);

  await page.goto("/onboarding");
  await page.getByLabel("Business name").fill("Cedar Hill Dental");
  await page.getByLabel("Phone").fill("5125550144");
  await page.getByLabel("Street").fill("44 Cedar Hill");
  await page.getByLabel("City").fill("Austin");
  await page.getByLabel("State").fill("TX");
  await page.getByLabel("ZIP").fill("78704");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Confirm opening hours" })).toBeVisible();
  await page.getByRole("button", { name: "Save opening hours" }).click();
  await expect(
    page.getByRole("heading", { name: "Add what callers can ask about" }),
  ).toBeVisible();
  await page.getByLabel("Name").fill("Checkup");
  await page.getByLabel("Description").fill("Routine visit");
  await page.getByLabel("Starting price (USD)").fill("89");
  await page.getByRole("button", { name: "Add offering" }).click();
  await expect(page.getByRole("heading", { name: "Booking settings" })).toBeVisible();
  await page.getByRole("button", { name: "Save booking settings" }).click();
  await expect(page.getByRole("heading", { name: "Phone number" })).toBeVisible();
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Place a test call" })).toBeVisible();
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Go live" })).toBeVisible();
  await page.getByRole("button", { name: "Go live" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: "Cedar Hill Dental" })).toBeVisible();
  await expect(page.getByText("Finish setup")).toHaveCount(0);

  await page.goto("/");
  await expect(page.getByRole("link", { name: "Open desk" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveCount(0);
  await page.goto("/sign-in");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/dashboard");

  await page.getByRole("link", { name: "Line" }).click();
  await expect(page).toHaveURL(/\/receptionist/);
  await expect(page.getByRole("heading", { name: "Line" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Workspace" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Answer call" })).toBeVisible();

  await page.getByRole("link", { name: "Team" }).click();
  await page.getByLabel("Email").fill(staffEmail);
  await page.getByLabel("Role").selectOption("staff");
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByText(`Invite sent to ${staffEmail}`)).toBeVisible();

  const invite = await capturedEmail(page, staffEmail, "invitation");
  expect(invite.url).toBeTruthy();

  const staffPage = await browser.newPage();
  await staffPage.goto("/sign-up");
  await staffPage.getByLabel("Name").fill("Sam Staff");
  await staffPage.getByLabel("Email").fill(staffEmail);
  await staffPage.getByLabel("Password").fill(PASSWORD);
  await staffPage.getByRole("button", { name: "Create account" }).click();
  await expect(staffPage.getByRole("heading", { name: "Check your email" })).toBeVisible({
    timeout: 15_000,
  });
  const staffVerify = await capturedEmail(staffPage, staffEmail, "verification");
  await staffPage.goto(staffVerify.url!);
  await staffPage.goto(invite.url!);
  await staffPage.getByRole("button", { name: "Accept invite" }).click();
  await expect(
    staffPage.getByRole("heading", { name: "Cedar Hill Dental" }),
  ).toBeVisible();
  await expect(staffPage.getByText("staff", { exact: true })).toBeVisible();
  const staffWriting = await staffPage.request.post("/api/writing/assist", {
    data: { field: "offering_description", name: "Checkup" },
  });
  expect(staffWriting.status()).toBe(403);
  await staffPage.close();
});

test("signed-in visitors skip login and see Open desk", async ({ page }) => {
  const email = uniqueEmail("e2e-signed-in");

  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Riley Signed");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible({
    timeout: 15_000,
  });
  const verify = await capturedEmail(page, email, "verification");
  expect(verify.url).toBeTruthy();
  await page.goto(verify.url!);

  await page.goto("/");
  await expect(page.getByRole("link", { name: "Open desk" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Get started" })).toHaveCount(0);

  await page.goto("/sign-in");
  await expect(page).toHaveURL(/\/onboarding/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toHaveCount(0);

  await page.goto("/sign-up");
  await expect(page).toHaveURL(/\/onboarding/);
  await expect(page.getByRole("heading", { name: "Create account" })).toHaveCount(0);

  await page.goto("/sign-in?next=//evil.example");
  await expect(page).toHaveURL(/\/onboarding/);
});
