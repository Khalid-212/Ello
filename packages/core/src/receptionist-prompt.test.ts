import { describe, expect, it } from "vitest";
import { afterAll, beforeEach } from "vitest";
import { createBusinessWithDefaults } from "./business";
import {
  buildReceptionistPrompt,
  receptionistSystemPrompt,
} from "./receptionist-prompt";
import { prisma } from "@ello/db";
import { resetAppDatabase } from "./test/db";

describe("receptionist prompt builder", () => {
  it("embeds the configured greeting, disclosure, and knowledge", () => {
    const prompt = buildReceptionistPrompt(
      {
        name: "Cedar Hill Dental",
        timezone: "America/Chicago",
        city: "Austin",
        region: "TX",
        about: "Family dentistry.",
        greeting: "Hi, Cedar Hill Dental, this is Ello.",
        disclosure: "I'm an AI assistant.",
        knowledge: "We are on South Lamar. No walk-ins after 4.",
        openingHours: ["Mon 09:00–17:00"],
      },
      "en",
    );

    expect(prompt).toMatchSnapshot();
    expect(prompt).toContain("Cedar Hill Dental");
    expect(prompt).toContain("Hi, Cedar Hill Dental, this is Ello.");
    expect(prompt).toContain("I'm an AI assistant.");
    expect(prompt).toContain("We are on South Lamar. No walk-ins after 4.");
    expect(prompt).toContain("take_message");
  });

  it("switches language instructions for Amharic", () => {
    const prompt = buildReceptionistPrompt(
      {
        name: "Cedar Hill Dental",
        timezone: "America/Chicago",
        greeting: "ሰላም",
      },
      "am",
    );
    expect(prompt).toContain("አማርኛ");
    expect(prompt).toContain("ሰላም");
  });
});

describe("receptionistSystemPrompt from AgentConfig", () => {
  beforeEach(async () => {
    await resetAppDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("loads greeting from the tenant agent config, not a hardcoded shop", async () => {
    const created = await createBusinessWithDefaults({
      name: "Oak Street Vet",
      slug: "oak-street-vet",
      timezone: "America/Chicago",
      phone: "+15125550199",
      addressLine1: "12 Oak St",
      city: "Austin",
      region: "TX",
      postalCode: "78702",
    });
    await prisma.agentConfig.updateMany({
      where: { businessId: created.business.id },
      data: {
        greeting: "Hi, Oak Street Vet, Ello speaking.",
        knowledge: "We treat cats and dogs only.",
      },
    });

    const prompt = await receptionistSystemPrompt("en", created.context);
    expect(prompt).toContain("Oak Street Vet");
    expect(prompt).toContain("Hi, Oak Street Vet, Ello speaking.");
    expect(prompt).toContain("We treat cats and dogs only.");
    expect(prompt).not.toContain("Riverside Auto Care");
  });
});
