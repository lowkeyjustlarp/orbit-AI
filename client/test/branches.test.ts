import { describe, expect, it } from "vitest";
import { forkAt, switchBranchAt } from "../src/hooks/useChat";
import type { Message } from "../src/types";

const msg = (id: string, role: Message["role"], content: string): Message => ({ id, role, content, createdAt: 0 });

describe("message branches", () => {
  const start = [msg("u1", "user", "hi"), msg("a1", "assistant", "hello v1")];

  it("keeps the old reply when regenerating", () => {
    const forked = forkAt(start, 1, msg("a2", "assistant", "hello v2"));
    expect(forked.map((m) => m.id)).toEqual(["u1", "a2"]);
    expect(forked[1].branchSet?.tails.length).toBe(2);
    expect(forked[1].branchSet?.active).toBe(1);
  });

  it("switches back and forth without losing either version", () => {
    const forked = forkAt(start, 1, msg("a2", "assistant", "hello v2"));
    const back = switchBranchAt(forked, 1, 0);
    expect(back[1].content).toBe("hello v1");
    expect(back[1].branchSet?.active).toBe(0);
    const again = switchBranchAt(back, 1, 1);
    expect(again[1].content).toBe("hello v2");
  });

  it("keeps everything after an edited message in the old branch", () => {
    const chat = [...start, msg("u2", "user", "more"), msg("a3", "assistant", "sure")];
    const edited = [...forkAt(chat, 0, msg("u1b", "user", "hey")), msg("a4", "assistant", "hey!")];
    expect(edited.map((m) => m.id)).toEqual(["u1b", "a4"]);
    const old = switchBranchAt(edited, 0, 0);
    expect(old.map((m) => m.id)).toEqual(["u1", "a1", "u2", "a3"]);
  });

  it("ignores switching to a missing branch", () => {
    expect(switchBranchAt(start, 1, 3)).toBe(start);
  });
});
