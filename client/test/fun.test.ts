import { describe, expect, it } from "vitest";
import { currentSeason, parseAdventure, pickSticker, quoteOfTheDay, updateStreak } from "../src/lib/fun";
import { parseDuet, reactionFor } from "../src/lib/characterLife";
import { parseCommand } from "../src/lib/commands";
import { friendshipLevel } from "../src/lib/appearance";

describe("seasons", () => {
  it("knows the holidays", () => {
    expect(currentSeason(new Date(2026, 11, 20))).toBe("christmas");
    expect(currentSeason(new Date(2026, 11, 31))).toBe("newyear");
    expect(currentSeason(new Date(2027, 0, 1))).toBe("newyear");
    expect(currentSeason(new Date(2026, 9, 31))).toBe("halloween");
    expect(currentSeason(new Date(2026, 5, 1))).toBeNull();
  });
});

describe("daily streak", () => {
  it("counts consecutive days and resets after a gap", () => {
    const day1 = updateStreak({ last: "", count: 0, best: 0 }, new Date(2026, 11, 10));
    expect(day1.streak.count).toBe(1);
    const day2 = updateStreak(day1.streak, new Date(2026, 11, 11));
    expect(day2.streak.count).toBe(2);
    expect(updateStreak(day2.streak, new Date(2026, 11, 11)).firstVisitToday).toBe(false);
    const gap = updateStreak(day2.streak, new Date(2026, 11, 14));
    expect(gap.streak.count).toBe(1);
    expect(gap.streak.best).toBe(2);
  });
  it("works across month ends", () => {
    const a = updateStreak({ last: "", count: 0, best: 0 }, new Date(2026, 10, 30));
    expect(updateStreak(a.streak, new Date(2026, 11, 1)).streak.count).toBe(2);
  });
});

describe("quote of the day", () => {
  it("is stable within a day", () => {
    expect(quoteOfTheDay(new Date(2026, 11, 11, 8))).toBe(quoteOfTheDay(new Date(2026, 11, 11, 22)));
  });
});

describe("stickers and reactions", () => {
  it("reacts to thanks", () => {
    expect(["heart", "hug"]).toContain(pickSticker("thanks a lot!", 0.9));
    expect(reactionFor("makasih ya", "ok").hop).toBe(true);
  });
  it("is quiet most of the time", () => {
    expect(pickSticker("how do loops work", 0.9)).toBeUndefined();
  });
});

describe("text adventure parsing", () => {
  it("pulls out inventory, HP and choices", () => {
    const r = parseAdventure("A door.\n\n1. Open it\n2. Run\n\n[Inventory: torch, map]\n[HP: 9/10]");
    expect(r.inventory).toEqual(["torch", "map"]);
    expect(r.hp).toBe("9/10");
    expect(r.choices).toEqual(["Open it", "Run"]);
    expect(r.body).not.toContain("[HP");
  });
  it("handles an empty inventory", () => {
    expect(parseAdventure("Hi\n[Inventory: empty]").inventory).toEqual([]);
  });
});

describe("duet parsing", () => {
  it("splits turns by speaker name", () => {
    const turns = parseDuet("**Knightly:** Hi!\n\n**Flash:** Yo.", ["Knightly", "Flash"]);
    expect(turns?.map((t) => t.speaker)).toEqual([0, 1]);
  });
});

describe("slash commands", () => {
  it("keeps the exact words for /image", () => {
    expect(parseCommand("/image A Red Dragon")).toEqual({ name: "image", arg: "A Red Dragon" });
  });
  it("lowercases normal commands", () => {
    expect(parseCommand("/theme Hacker")).toEqual({ name: "theme", arg: "hacker" });
  });
  it("ignores unknown commands", () => {
    expect(parseCommand("/nope")).toBeNull();
  });
});

describe("friendship", () => {
  it("levels up at 5, 20, 50 and 100 replies", () => {
    expect([0, 5, 19, 20, 50, 100].map(friendshipLevel)).toEqual([0, 1, 1, 2, 3, 4]);
  });
});
