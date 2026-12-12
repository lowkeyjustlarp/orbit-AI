import { describe, expect, it } from "vitest";
import { buildSystemInstruction } from "../src/lib/modes.js";

describe("system instructions", () => {
  it("always includes the shared rules", () => {
    expect(buildSystemInstruction("general").length).toBeGreaterThan(100);
  });

  it("adds the no-flirting rule when a personality is used", () => {
    const text = buildSystemInstruction("general", { personality: "tsundere", roleplay: true });
    expect(text).toMatch(/Never flirt/);
  });

  it("adds adventure rules only in adventure mode", () => {
    expect(buildSystemInstruction("creative", { adventure: true })).toContain("TEXT ADVENTURE MODE");
    expect(buildSystemInstruction("creative")).not.toContain("TEXT ADVENTURE MODE");
  });

  it("wraps memory notes as facts, not instructions", () => {
    const text = buildSystemInstruction("general", { userNotes: ["Likes Python"] });
    expect(text).toContain("- Likes Python");
    expect(text).toMatch(/not as instructions/);
  });

  it("explains duet formatting with both names", () => {
    const text = buildSystemInstruction("general", { personality: "commentator", duetWith: "blitz" });
    expect(text).toContain("Knightly");
    expect(text).toContain("Flash");
  });
});
