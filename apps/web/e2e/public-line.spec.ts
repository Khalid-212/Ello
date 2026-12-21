import { expect, test, type APIRequestContext } from "@playwright/test";

async function makeBusiness(
  request: APIRequestContext,
  status: "DRAFT" | "LIVE",
) {
  const response = await request.post("/api/test/public-line", {
    data: { status },
  });
  if (!response.ok()) {
    throw new Error(
      `Public line fixture failed (${response.status()}): ${await response.text()}`,
    );
  }
  return response.json() as Promise<{ slug: string; name: string }>;
}

test("signed-out visitors can open a LIVE public line", async ({
  page,
  request,
}) => {
  const business = await makeBusiness(request, "LIVE");
  await page.goto(`/call/${business.slug}`);
  await expect(page.getByRole("heading", { name: "Line" })).toBeVisible();
  await expect(page.getByText(business.name)).toBeVisible();
  await expect(page.getByRole("button", { name: "Answer call" })).toBeVisible();
  await expect(page.getByRole("button", { name: "EN" })).toHaveCount(0);
  await expect(page.getByText("Voice", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Workspace" })).toHaveCount(0);
});

test("draft and unknown public lines stay closed", async ({ page, request }) => {
  const business = await makeBusiness(request, "DRAFT");
  await page.goto(`/call/${business.slug}`);
  await expect(
    page.getByRole("heading", { name: "This line is not available" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Answer call" })).toHaveCount(0);

  const draftStart = await request.post(`/api/call/${business.slug}/web-call`);
  expect(draftStart.status()).toBe(404);

  await page.goto("/call/missing-shop");
  await expect(
    page.getByRole("heading", { name: "This line is not available" }),
  ).toBeVisible();
});
