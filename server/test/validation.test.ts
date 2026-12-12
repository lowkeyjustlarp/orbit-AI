import { describe, expect, it } from "vitest";
import { chatRequestSchema, imageRequestSchema } from "../src/lib/validation.js";

const base = { messages: [{ role: "user", content: "Hello" }], mode: "general" };

describe("chat request validation", () => {
  it("accepts a minimal request and fills defaults", () => {
    const r = chatRequestSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.personality).toBe("nexus");
      expect(r.data.adventure).toBe(false);
    }
  });

  it("rejects an unknown mode", () => {
    expect(chatRequestSchema.safeParse({ ...base, mode: "evil" }).success).toBe(false);
  });

  it("rejects a message that is too long", () => {
    expect(chatRequestSchema.safeParse({ messages: [{ role: "user", content: "x".repeat(13_000) }], mode: "general" }).success).toBe(false);
  });

  it("requires a custom character when personality is 'mine'", () => {
    expect(chatRequestSchema.safeParse({ ...base, personality: "mine" }).success).toBe(false);
    expect(chatRequestSchema.safeParse({ ...base, personality: "mine", customPersonality: { name: "Pip", description: "Kind" } }).success).toBe(true);
  });

  it("refuses a duet partner equal to the main character", () => {
    expect(chatRequestSchema.safeParse({ ...base, personality: "blitz", duetWith: "blitz" }).success).toBe(false);
    expect(chatRequestSchema.safeParse({ ...base, personality: "blitz", duetWith: "commentator" }).success).toBe(true);
  });

  it("limits memory notes", () => {
    const notes = Array.from({ length: 21 }, (_, i) => `note ${i}`);
    expect(chatRequestSchema.safeParse({ ...base, userNotes: notes }).success).toBe(false);
  });
});

describe("image request validation", () => {
  it("needs a prompt", () => {
    expect(imageRequestSchema.safeParse({ prompt: "   " }).success).toBe(false);
    expect(imageRequestSchema.safeParse({ prompt: "a cat" }).success).toBe(true);
  });
  it("only allows known aspect ratios", () => {
    expect(imageRequestSchema.safeParse({ prompt: "a cat", aspectRatio: "2:1" }).success).toBe(false);
    expect(imageRequestSchema.safeParse({ prompt: "a cat", aspectRatio: "16:9" }).success).toBe(true);
  });
});
