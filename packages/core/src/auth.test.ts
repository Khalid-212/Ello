import { prisma } from "@ello/db";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createElloAuth, createBusinessForOwner } from "./auth";
import { lastAuthEmailTo } from "./mailbox";
import { countOwners, getTenantContextForUser } from "./membership";
import { resetAppDatabase } from "./test/db";

const TEST_PASSWORD = "CorrectHorse1";

function cookieHeader(response: Response) {
  const cookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie") ?? ""];
  return cookies
    .filter(Boolean)
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

function headersFrom(response: Response) {
  return new Headers({ cookie: cookieHeader(response) });
}

async function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
}

async function signUp(auth: ReturnType<typeof createElloAuth>, email: string, name = "Pat Owner") {
  const response = await auth.api.signUpEmail({
    body: { email, password: TEST_PASSWORD, name },
    asResponse: true,
  });
  expect(response.ok).toBe(true);
  return headersFrom(response);
}

async function signIn(auth: ReturnType<typeof createElloAuth>, email: string) {
  const response = await auth.api.signInEmail({
    body: { email, password: TEST_PASSWORD },
    asResponse: true,
  });
  expect(response.ok).toBe(true);
  return headersFrom(response);
}

async function verifyEmail(auth: ReturnType<typeof createElloAuth>, email: string) {
  const mail = lastAuthEmailTo(email, "verification");
  expect(mail?.url).toBeTruthy();
  const url = new URL(mail!.url!);
  const token =
    url.searchParams.get("token") ?? url.searchParams.get("verificationId");
  expect(token).toBeTruthy();
  const response = await auth.api.verifyEmail({
    query: { token: token! },
    asResponse: true,
  });
  expect(response.ok).toBe(true);
  return headersFrom(response);
}

const shopInput = {
  name: "Oak Street Clinic",
  timezone: "America/Chicago",
  phone: "5125550100",
  addressLine1: "100 Oak St",
  city: "Austin",
  region: "TX",
  postalCode: "78701",
};

describe("authentication and teams", () => {
  const auth = createElloAuth();

  beforeEach(async () => {
    await resetAppDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("O1 rejects passwords shorter than 10 characters", async () => {
    const result = await auth.api.signUpEmail({
      body: {
        email: await uniqueEmail("short"),
        password: "shortpass",
        name: "Short",
      },
      asResponse: true,
    });
    expect(result.ok).toBe(false);
  });

  it("O1 resends a verification email for an unverified account", async () => {
    const email = await uniqueEmail("resend");
    await signUp(auth, email);
    const first = lastAuthEmailTo(email, "verification");
    expect(first?.url).toBeTruthy();

    const response = await auth.api.sendVerificationEmail({
      body: { email, callbackURL: "/dashboard" },
      asResponse: true,
    });
    expect(response.ok).toBe(true);

    const second = lastAuthEmailTo(email, "verification");
    expect(second?.url).toBeTruthy();
    expect(second?.sentAt.getTime()).toBeGreaterThanOrEqual(
      first!.sentAt.getTime(),
    );
  });

  it("O1 lets unverified users sign in but not create a business", async () => {
    const email = await uniqueEmail("unverified");
    const headers = await signUp(auth, email);
    const created = createBusinessForOwner(auth, headers, shopInput);
    await expect(created).rejects.toThrow(/verify your email/i);
  });

  it("does not create a business without street, city, and ZIP", async () => {
    const email = await uniqueEmail("nolocation");
    await signUp(auth, email);
    const headers = await verifyEmail(auth, email);
    await expect(
      createBusinessForOwner(auth, headers, {
        ...shopInput,
        addressLine1: "  ",
        city: "",
        postalCode: "",
      }),
    ).rejects.toThrow(/Street, city, and ZIP/);
    expect(await prisma.business.count()).toBe(0);
  });

  it("O1–O2 verifies email, creates a business as owner, and seeds hours plus agent", async () => {
    const email = await uniqueEmail("owner");
    await signUp(auth, email);
    const headers = await verifyEmail(auth, email);
    const result = await createBusinessForOwner(auth, headers, shopInput);

    expect(result.business.id).toBe(result.organization.id);
    expect(result.business.name).toBe("Oak Street Clinic");
    expect(result.business.timezone).toBe("America/Chicago");
    expect(result.business.phone).toBe("+15125550100");
    expect(result.context.role).toBe("system");

    const weekdayHours = result.business.openingHours.filter(
      (hour) => hour.dayOfWeek >= 1 && hour.dayOfWeek <= 5,
    );
    expect(weekdayHours.every((hour) => hour.openTime === "09:00")).toBe(true);
    expect(weekdayHours.every((hour) => hour.closeTime === "17:00")).toBe(true);
    expect(result.business.agentConfigs[0]?.greeting).toBe(
      "Hello, you've reached Oak Street Clinic. How can I help you today?",
    );

    const member = await prisma.member.findFirst({
      where: { organizationId: result.organization.id },
    });
    expect(member?.role).toBe("owner");

    const ctx = await getTenantContextForUser(
      member!.userId,
      result.organization.id,
    );
    expect(ctx).toMatchObject({
      businessId: result.organization.id,
      role: "owner",
      actor: "user",
    });
  });

  it("O3 invites staff as Better Auth member and expires invites after 7 days", async () => {
    const ownerEmail = await uniqueEmail("invite-owner");
    await signUp(auth, ownerEmail);
    const ownerHeaders = await verifyEmail(auth, ownerEmail);
    const shop = await createBusinessForOwner(auth, ownerHeaders, shopInput);

    const staffEmail = await uniqueEmail("staff");
    const invite = await auth.api.createInvitation({
      headers: ownerHeaders,
      body: {
        email: staffEmail,
        role: "member",
        organizationId: shop.organization.id,
      },
    });
    expect(invite?.role).toBe("member");
    const expiresInDays =
      (new Date(invite!.expiresAt).getTime() - Date.now()) / 86_400_000;
    expect(expiresInDays).toBeGreaterThan(6);
    expect(expiresInDays).toBeLessThan(8);

    const mail = lastAuthEmailTo(staffEmail, "invitation");
    expect(mail?.url).toContain("/invite/accept");

    await signUp(auth, staffEmail, "Sam Staff");
    const staffHeaders = await verifyEmail(auth, staffEmail);
    const accepted = await auth.api.acceptInvitation({
      headers: staffHeaders,
      body: { invitationId: invite!.id },
    });
    expect(accepted?.member?.role).toBe("member");

    const ctx = await getTenantContextForUser(
      accepted!.member!.userId,
      shop.organization.id,
    );
    expect(ctx?.role).toBe("staff");
  });

  it("O3 keeps the last owner in place", async () => {
    const ownerEmail = await uniqueEmail("last-owner");
    await signUp(auth, ownerEmail);
    const headers = await verifyEmail(auth, ownerEmail);
    const shop = await createBusinessForOwner(auth, headers, shopInput);
    expect(await countOwners(shop.organization.id)).toBe(1);

    const member = await prisma.member.findFirst({
      where: { organizationId: shop.organization.id },
    });
    const removed = auth.api.removeMember({
      headers,
      body: {
        memberIdOrEmail: member!.id,
        organizationId: shop.organization.id,
      },
    });
    await expect(removed).rejects.toThrow(/last owner|only owner/i);
  });

  it("O3/O4 staff cannot invite members", async () => {
    const ownerEmail = await uniqueEmail("perm-owner");
    await signUp(auth, ownerEmail);
    const ownerHeaders = await verifyEmail(auth, ownerEmail);
    const shop = await createBusinessForOwner(auth, ownerHeaders, shopInput);

    const staffEmail = await uniqueEmail("perm-staff");
    const invite = await auth.api.createInvitation({
      headers: ownerHeaders,
      body: {
        email: staffEmail,
        role: "member",
        organizationId: shop.organization.id,
      },
    });
    await signUp(auth, staffEmail, "Sam Staff");
    const staffHeaders = await verifyEmail(auth, staffEmail);
    await auth.api.acceptInvitation({
      headers: staffHeaders,
      body: { invitationId: invite!.id },
    });
    await auth.api.setActiveOrganization({
      headers: staffHeaders,
      body: { organizationId: shop.organization.id },
    });

    const extra = auth.api.createInvitation({
      headers: staffHeaders,
      body: {
        email: await uniqueEmail("blocked"),
        role: "member",
        organizationId: shop.organization.id,
      },
    });
    await expect(extra).rejects.toThrow();
  });

  it("O5/D1 membership does not resolve another business", async () => {
    const firstEmail = await uniqueEmail("iso-a");
    await signUp(auth, firstEmail);
    const firstHeaders = await verifyEmail(auth, firstEmail);
    const shopA = await createBusinessForOwner(auth, firstHeaders, {
      ...shopInput,
      name: "Shop A",
    });

    const secondEmail = await uniqueEmail("iso-b");
    await signUp(auth, secondEmail);
    const secondHeaders = await verifyEmail(auth, secondEmail);
    const shopB = await createBusinessForOwner(auth, secondHeaders, {
      ...shopInput,
      name: "Shop B",
      phone: "5125550199",
    });

    const memberA = await prisma.member.findFirst({
      where: { organizationId: shopA.organization.id },
    });
    const leaked = await getTenantContextForUser(
      memberA!.userId,
      shopB.organization.id,
    );
    expect(leaked).toBeNull();

    const own = await getTenantContextForUser(
      memberA!.userId,
      shopA.organization.id,
    );
    expect(own?.businessId).toBe(shopA.organization.id);
  });

  it("O1 sends a password reset email", async () => {
    const email = await uniqueEmail("reset");
    await signUp(auth, email);
    const response = await auth.api.requestPasswordReset({
      body: { email, redirectTo: "/reset-password" },
      asResponse: true,
    });
    expect(response.ok).toBe(true);
    const mail = lastAuthEmailTo(email, "reset");
    expect(mail?.url).toBeTruthy();
  });

  it("O1 signs the user out by clearing the session", async () => {
    const email = await uniqueEmail("logout");
    await signUp(auth, email);
    const headers = await signIn(auth, email);
    const before = await auth.api.getSession({ headers });
    expect(before?.user.email).toBe(email);

    await auth.api.signOut({ headers });
    const after = await auth.api.getSession({ headers });
    expect(after).toBeNull();
  });
});
