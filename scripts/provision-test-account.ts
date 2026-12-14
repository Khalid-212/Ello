/**
 * Local-only helper. Credentials come from the environment, never from git.
 *
 *   DATABASE_URL=postgresql://ello:ello@127.0.0.1:5439/ello \
 *   TEST_ACCOUNT_EMAIL=... TEST_ACCOUNT_PASSWORD=... npx tsx scripts/provision-test-account.ts
 */
import path from "node:path";
import { randomUUID } from "node:crypto";
import dotenv from "dotenv";
import { prisma } from "@ello/db";
import {
  createElloAuth,
  orgApi,
  DEFAULT_ENABLED_TOOLS,
} from "@ello/core";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const email = process.env.TEST_ACCOUNT_EMAIL?.trim().toLowerCase();
const password = process.env.TEST_ACCOUNT_PASSWORD;
const name = process.env.TEST_ACCOUNT_NAME?.trim() || "Ello Owner";

if (!email || !password) {
  throw new Error("TEST_ACCOUNT_EMAIL and TEST_ACCOUNT_PASSWORD are required.");
}
if (password.length < 10) {
  throw new Error("TEST_ACCOUNT_PASSWORD must be at least 10 characters.");
}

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

async function main() {
  process.env.AUTH_MAILBOX = process.env.AUTH_MAILBOX || "1";
  const auth = createElloAuth();

  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    const signUp = await auth.api.signUpEmail({
      body: { email, password, name },
      asResponse: true,
    });
    if (!signUp.ok) {
      throw new Error(`Sign up failed: ${signUp.status} ${await signUp.text()}`);
    }
    user = await prisma.user.findUnique({ where: { email } });
  }
  if (!user) throw new Error("User was not created.");

  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: true, name },
  });

  const signIn = await auth.api.signInEmail({
    body: { email, password },
    asResponse: true,
  });
  if (!signIn.ok) {
    throw new Error(
      `Sign-in failed (${signIn.status}). If this email already existed, the password may not match. ${await signIn.text()}`,
    );
  }
  const headers = new Headers({ cookie: cookieHeader(signIn) });

  const riverside = await prisma.business.findUnique({
    where: { slug: "riverside-auto" },
  });

  let organizationId: string | null = null;
  if (riverside) {
    const existingOrg = await prisma.organization.findUnique({
      where: { id: riverside.id },
    });
    if (!existingOrg) {
      await prisma.organization.create({
        data: {
          id: riverside.id,
          name: riverside.name,
          slug: riverside.slug,
          createdAt: new Date(),
        },
      });
    }
    const member = await prisma.member.findUnique({
      where: {
        organizationId_userId: {
          organizationId: riverside.id,
          userId: user.id,
        },
      },
    });
    if (!member) {
      await prisma.member.create({
        data: {
          id: randomUUID(),
          organizationId: riverside.id,
          userId: user.id,
          role: "owner",
          createdAt: new Date(),
        },
      });
    }
    organizationId = riverside.id;
    await prisma.agentConfig.updateMany({
      where: { businessId: riverside.id },
      data: { enabledTools: [...DEFAULT_ENABLED_TOOLS] },
    });
  } else {
    const api = orgApi(auth);
    const orgs = await api.listOrganizations({ headers });
    if (orgs && orgs.length > 0) {
      organizationId = orgs[0].id;
    } else {
      const created = await api.createOrganization({
        headers,
        body: { name: "Riverside Auto Care", slug: `riverside-${Date.now()}` },
      });
      organizationId = created.id;
    }
  }

  if (organizationId) {
    await orgApi(auth).setActiveOrganization({
      headers,
      body: { organizationId },
    });
  }

  const business = organizationId
    ? await prisma.business.findUnique({ where: { id: organizationId } })
    : null;

  console.log("Test account ready.");
  console.log(`  email:    ${email}`);
  console.log(`  name:     ${name}`);
  console.log(`  business: ${business?.name ?? "(none — finish onboarding)"}`);
  console.log("  password: (the TEST_ACCOUNT_PASSWORD you passed)");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
