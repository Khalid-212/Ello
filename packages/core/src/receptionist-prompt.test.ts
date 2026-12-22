import { describe, expect, it } from "vitest";
import { afterAll, beforeEach } from "vitest";
import {
  createBusinessWithDefaults,
  DEFAULT_DISCLOSURE,
  greetingFor,
  openingLine,
  spokenGreeting,
} from "./business";
import {
  buildReceptionistPrompt,
  receptionistSystemPrompt,
} from "./receptionist-prompt";
import { prisma } from "@ello/db";
import { resetAppDatabase } from "./test/db";

describe("spoken greeting", () => {
  it("opens with the company name and no personal or AI identity", () => {
    expect(greetingFor("Cedar Hill Dental")).toBe(
      "Hello, you've reached Cedar Hill Dental. How can I help you today?",
    );
    expect(greetingFor("Cedar Hill Dental", "Gentle care for every smile.")).toBe(
      "Hello. You've reached Cedar Hill Dental. Gentle care for every smile.",
    );
    expect(
      spokenGreeting(
        "Cedar Hill Dental",
        "Hello, I'm Ello, an AI assistant. You've reached Cedar Hill Dental. How can I help you today?",
      ),
    ).toBe("Hello, you've reached Cedar Hill Dental. How can I help you today?");
    expect(
      openingLine(
        "Cedar Hill Dental",
        "Hello, you've reached Cedar Hill Dental. How can I help you today?",
        null,
        DEFAULT_DISCLOSURE,
      ),
    ).toBe(
      "Hello, you've reached Cedar Hill Dental. How can I help you today? I'm an AI assistant for this business.",
    );
  });
});

describe("receptionist prompt builder", () => {
  it("embeds the configured greeting and knowledge", () => {
    const prompt = buildReceptionistPrompt(
      {
        name: "Cedar Hill Dental",
        timezone: "America/Chicago",
        city: "Austin",
        region: "TX",
        about: "Family dentistry.",
        greeting: "Hello, you've reached Cedar Hill Dental. How can I help you today?",
        knowledge: "We are on South Lamar. No walk-ins after 4.",
        openingHours: ["Mon 09:00–17:00"],
      },
      "en",
    );

    expect(prompt).toMatchSnapshot();
    expect(prompt).toContain("Cedar Hill Dental");
    expect(prompt).toContain(
      "Hello, you've reached Cedar Hill Dental. How can I help you today?",
    );
    expect(prompt).toContain("I'm not allowed to say my name.");
    expect(prompt).not.toMatch(/You are Ello|AI assistant|I'm an AI/i);
    expect(prompt).toContain("We are on South Lamar. No walk-ins after 4.");
    expect(prompt).toContain("take_message");
  });

  it("replaces an old identity greeting before the line opens", () => {
    const prompt = buildReceptionistPrompt(
      {
        name: "Cedar Hill Dental",
        timezone: "America/Chicago",
        greeting:
          "Hello, I'm Ello, an AI assistant. You've reached Cedar Hill Dental. How can I help you today?",
      },
      "en",
    );
    expect(prompt).toContain(
      "Hello, you've reached Cedar Hill Dental. How can I help you today?",
    );
    expect(prompt).not.toContain("I'm Ello");
  });

  it("keeps disclosure available when a business turns it on", () => {
    const prompt = buildReceptionistPrompt(
      {
        name: "Cedar Hill Dental",
        timezone: "America/Chicago",
        greeting:
          "Hello, you've reached Cedar Hill Dental. How can I help you today?",
        disclosure: DEFAULT_DISCLOSURE,
      },
      "en",
    );
    expect(prompt).toContain(DEFAULT_DISCLOSURE);
    expect(prompt).toContain(
      "If the caller asks whether you are a person or an AI, say the disclosure briefly.",
    );
    expect(prompt).not.toContain(
      "Do not describe yourself as an assistant, bot, or automated system.",
    );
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
    const defaultPrompt = await receptionistSystemPrompt("en", created.context);
    expect(defaultPrompt).toContain(
      "Hello, you've reached Oak Street Vet. How can I help you today?",
    );
    expect(defaultPrompt).not.toContain(DEFAULT_DISCLOSURE);

    await prisma.agentConfig.updateMany({
      where: { businessId: created.business.id },
      data: {
        greeting: "Hi, Oak Street Vet, how can I help?",
        disclosure: DEFAULT_DISCLOSURE,
        knowledge: "We treat cats and dogs only.",
      },
    });

    const prompt = await receptionistSystemPrompt("en", created.context);
    expect(prompt).toContain("Oak Street Vet");
    expect(prompt).toContain("Hi, Oak Street Vet, how can I help?");
    expect(prompt).toContain(DEFAULT_DISCLOSURE);
    expect(prompt).not.toMatch(/\bEllo\b/i);
    expect(prompt).toContain("We treat cats and dogs only.");
    expect(prompt).not.toContain("Riverside Auto Care");
  });
});
