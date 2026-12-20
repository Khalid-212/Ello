import { APIError } from "better-auth/api";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { organization } from "better-auth/plugins";
import { haveIBeenPwned } from "better-auth/plugins/haveibeenpwned";
import { prisma } from "@ello/db";
import { appBaseUrl, trustedAppOrigins } from "./base-url";
import { sendAuthEmail } from "./mailbox";
import { allocateBusinessSlug, countOwners } from "./membership";
import { createBusinessWithDefaults } from "./business";
import { parseUsE164 } from "./phone";
import { isUsTimeZone } from "./time";

export const AUTH_COOKIE_PREFIX = "better-auth";

type AuthPlugin = NonNullable<
  NonNullable<Parameters<typeof betterAuth>[0]>["plugins"]
>[number];

export type CreateElloAuthOptions = {
  extraPlugins?: AuthPlugin[];
  baseURL?: string;
  secret?: string;
};

function googleProviders() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return undefined;
  return {
    google: { clientId, clientSecret },
  };
}

function invitationUrl(invitationId: string) {
  return `${appBaseUrl()}/invite/accept?id=${encodeURIComponent(invitationId)}`;
}

export function createElloAuth(options: CreateElloAuthOptions = {}) {
  const secret = options.secret ?? process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must be at least 32 characters.");
  }

  const plugins: AuthPlugin[] = [
    organization({
      creatorRole: "owner",
      invitationExpiresIn: 60 * 60 * 24 * 7,
      allowUserToCreateOrganization: (user) => Boolean(user.emailVerified),
      sendInvitationEmail: async (data) => {
        const url = invitationUrl(data.id);
        await sendAuthEmail({
          to: data.email,
          subject: `Join ${data.organization.name} on Ello`,
          url,
          kind: "invitation",
          text: `${data.inviter.user.name} invited you to join ${data.organization.name} as ${data.role === "member" ? "staff" : data.role}. Open ${url} to accept.`,
        });
      },
      organizationHooks: {
        beforeCreateInvitation: async ({ invitation }) => {
          if (invitation.role === "owner") {
            throw new APIError("FORBIDDEN", {
              message: "Owners cannot be invited. Transfer ownership instead.",
            });
          }
          const role = invitation.role === "staff" ? "member" : invitation.role;
          if (role !== "admin" && role !== "member") {
            throw new APIError("BAD_REQUEST", {
              message: "Invite role must be admin or staff.",
            });
          }
          return { data: { ...invitation, role } };
        },
        beforeRemoveMember: async ({ member, organization: org }) => {
          if (!member.role.split(",").some((part) => part.trim() === "owner")) {
            return;
          }
          const owners = await countOwners(org.id);
          if (owners <= 1) {
            throw new APIError("BAD_REQUEST", {
              message: "The last owner cannot be removed.",
            });
          }
        },
        beforeUpdateMemberRole: async ({ member, newRole, organization: org }) => {
          const wasOwner = member.role
            .split(",")
            .some((part) => part.trim() === "owner");
          const staysOwner = newRole
            .split(",")
            .some((part) => part.trim() === "owner");
          if (wasOwner && !staysOwner) {
            const owners = await countOwners(org.id);
            if (owners <= 1) {
              throw new APIError("BAD_REQUEST", {
                message: "The last owner cannot be removed.",
              });
            }
          }
        },
        afterDeleteOrganization: async ({ organization: org }) => {
          await prisma.business.deleteMany({ where: { id: org.id } });
        },
      },
    }),
  ];

  if (process.env.NODE_ENV !== "test" && process.env.AUTH_MAILBOX !== "1") {
    plugins.push(haveIBeenPwned());
  }
  if (options.extraPlugins?.length) {
    plugins.push(...options.extraPlugins);
  }

  return betterAuth({
    appName: "Ello",
    secret,
    baseURL: options.baseURL ?? appBaseUrl(),
    trustedOrigins: options.baseURL ? [options.baseURL] : trustedAppOrigins(),
    database: prismaAdapter(prisma, {
      provider: "postgresql",
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      requireEmailVerification: false,
      sendResetPassword: async ({ user, url }) => {
        await sendAuthEmail({
          to: user.email,
          subject: "Reset your Ello password",
          url,
          kind: "reset",
          text: `Reset your password: ${url}`,
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        await sendAuthEmail({
          to: user.email,
          subject: "Verify your Ello email",
          url,
          kind: "verification",
          text: `Confirm your email: ${url}`,
        });
      },
    },
    socialProviders: googleProviders(),
    plugins,
  });
}

export type ElloAuth = ReturnType<typeof createElloAuth>;

type OrganizationApi = {
  createOrganization: (args: {
    headers: Headers;
    body: { name: string; slug: string };
  }) => Promise<{ id: string; name: string; slug: string }>;
  setActiveOrganization: (args: {
    headers: Headers;
    body: { organizationId: string };
  }) => Promise<unknown>;
  deleteOrganization: (args: {
    headers: Headers;
    body: { organizationId: string };
  }) => Promise<unknown>;
  createInvitation: (args: {
    headers: Headers;
    body: { email: string; role: string; organizationId: string };
  }) => Promise<{ id: string; role: string; expiresAt: Date } | null>;
  acceptInvitation: (args: {
    headers: Headers;
    body: { invitationId: string };
  }) => Promise<{ member?: { userId: string; role: string } } | null>;
  removeMember: (args: {
    headers: Headers;
    body: { memberIdOrEmail: string; organizationId: string };
  }) => Promise<unknown>;
  updateMemberRole: (args: {
    headers: Headers;
    body: { memberId: string; role: string; organizationId: string };
  }) => Promise<unknown>;
  listOrganizations: (args: { headers: Headers }) => Promise<
    Array<{ id: string; name: string }> | null
  >;
};

export function orgApi(auth: ElloAuth) {
  return auth.api as typeof auth.api & OrganizationApi;
}

export function activeOrganizationId(session: unknown) {
  if (!session || typeof session !== "object" || !("session" in session)) {
    return null;
  }
  const inner = (session as { session?: { activeOrganizationId?: unknown } })
    .session;
  const value = inner?.activeOrganizationId;
  return typeof value === "string" && value.length > 0 ? value : null;
}

export type CreateBusinessFormInput = {
  name: string;
  timezone: string;
  phone: string;
  addressLine1: string;
  city: string;
  region?: string;
  postalCode: string;
  email?: string;
  about?: string;
};

export async function createBusinessForOwner(
  auth: ElloAuth,
  headers: Headers,
  input: CreateBusinessFormInput,
) {
  const session = await auth.api.getSession({ headers });
  if (!session?.user) {
    throw new APIError("UNAUTHORIZED", { message: "Sign in to continue." });
  }
  if (!session.user.emailVerified) {
    throw new APIError("FORBIDDEN", {
      message: "Verify your email before creating a business.",
    });
  }

  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) {
    throw new Error("Business name must be 2–80 characters.");
  }
  if (!isUsTimeZone(input.timezone)) {
    throw new Error("Timezone must be a US IANA zone.");
  }
  const phone = parseUsE164(input.phone);
  if (!phone.ok) throw new Error(phone.error);
  const addressLine1 = input.addressLine1.trim();
  const city = input.city.trim();
  const postalCode = input.postalCode.trim();
  if (!addressLine1 || !city || !postalCode) {
    throw new Error("Street, city, and ZIP are required.");
  }

  const slug = await allocateBusinessSlug(name);

  const api = orgApi(auth);
  const organization = await api.createOrganization({
    headers,
    body: { name, slug },
  });
  if (!organization) {
    throw new Error("Unable to create the business workspace.");
  }

  await api.setActiveOrganization({
    headers,
    body: { organizationId: organization.id },
  });

  try {
    const created = await createBusinessWithDefaults({
      id: organization.id,
      name,
      slug,
      timezone: input.timezone,
      phone: phone.e164,
      addressLine1,
      city,
      region: input.region?.trim() || undefined,
      postalCode,
      email: input.email?.trim() || session.user.email,
      about: input.about?.trim() || undefined,
    });
    return { organization, ...created };
  } catch (error) {
    await api.deleteOrganization({
      headers,
      body: { organizationId: organization.id },
    });
    throw error;
  }
}
