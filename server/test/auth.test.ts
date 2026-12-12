import { describe, expect, it } from "vitest";
import { createSessionToken, readSessionToken } from "../src/lib/auth.js";

describe("login cookies", () => {
  it("reads back a token it made", () => {
    const session = readSessionToken(createSessionToken("guest"));
    expect(session?.user).toBe("guest");
  });

  it("rejects a tampered token", () => {
    const [payload, sig] = createSessionToken("guest").split(".");
    const forged = Buffer.from(JSON.stringify({ user: "admin", exp: Date.now() + 1e9 })).toString("base64url");
    expect(readSessionToken(`${forged}.${sig}`)).toBeNull();
    expect(readSessionToken(`${payload}.AAAA`)).toBeNull();
    expect(readSessionToken("garbage")).toBeNull();
    expect(readSessionToken(undefined)).toBeNull();
  });
});

import { issueCode, useCode } from "../src/lib/auth.js";

describe("email codes", () => {
  it("accepts the right code once", () => {
    const code = issueCode("a@b.com", "verify");
    expect(code).toMatch(/^\d{6}$/);
    expect(useCode("A@B.com", "verify", code)).toBe(true);
    expect(useCode("a@b.com", "verify", code)).toBe(false);
  });
  it("keeps verify and reset codes apart", () => {
    const code = issueCode("c@d.com", "reset");
    expect(useCode("c@d.com", "verify", code)).toBe(false);
    expect(useCode("c@d.com", "reset", code)).toBe(true);
  });
  it("locks after 5 wrong tries", () => {
    const code = issueCode("e@f.com", "verify");
    const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) useCode("e@f.com", "verify", wrong);
    expect(useCode("e@f.com", "verify", code)).toBe(false);
  });
});

import { passwordProblem } from "../src/lib/auth.js";

describe("password rules", () => {
  it("refuses short, common or name-based passwords", () => {
    expect(passwordProblem("short")).not.toBeNull();
    expect(passwordProblem("password123")).not.toBeNull();
    expect(passwordProblem("aaaaaaaaaa")).not.toBeNull();
    expect(passwordProblem("ave-rocks-2026", "ave@example.com")).not.toBeNull();
  });
  it("accepts a decent password", () => {
    expect(passwordProblem("purple-otter-skates-7", "carol@example.com")).toBeNull();
  });
});
