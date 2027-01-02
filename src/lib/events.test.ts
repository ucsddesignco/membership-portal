import { describe, expect, it } from "vitest";
import { badgeLabel, isUpcoming, totalPoints } from "./events";

const today = "2026-12-25";
const now = new Date("2026-12-25T20:00:00Z");

describe("isUpcoming", () => {
  it("is true for a future date, with or without an end time", () => {
    expect(isUpcoming({ event_date: "2027-01-05", active_end: null }, today, now)).toBe(true);
    expect(
      isUpcoming({ event_date: "2027-01-05", active_end: "2027-01-06T03:00:00Z" }, today, now),
    ).toBe(true);
  });

  it("is true while check-in is still open", () => {
    expect(isUpcoming({ event_date: today, active_end: "2026-12-25T21:00:00Z" }, today, now)).toBe(
      true,
    );
  });

  it("is false once check-in has closed", () => {
    expect(isUpcoming({ event_date: today, active_end: "2026-12-25T19:00:00Z" }, today, now)).toBe(
      false,
    );
  });

  it("is false for today or earlier without an end time", () => {
    expect(isUpcoming({ event_date: today, active_end: null }, today, now)).toBe(false);
    expect(isUpcoming({ event_date: "2026-10-07", active_end: null }, today, now)).toBe(false);
  });
});

describe("totalPoints", () => {
  it("adds check-in points, streak bonuses and feedback points", () => {
    expect(
      totalPoints(
        [
          { points_awarded: 100, bonus_points: 0 },
          { points_awarded: 100, bonus_points: 20 },
        ],
        [{ points_awarded: 20 }],
      ),
    ).toBe(240);
  });

  it("is 0 with nothing recorded", () => {
    expect(totalPoints([], [])).toBe(0);
  });
});

describe("badgeLabel", () => {
  it("matches a known category however it was typed", () => {
    expect(badgeLabel("GBM")).toBe("GBM");
    expect(badgeLabel(" social ")).toBe("Social");
  });

  it("is null for any other category and none", () => {
    expect(badgeLabel("workshop ")).toBe("Workshop");
    expect(badgeLabel("Gala")).toBeNull();
    expect(badgeLabel(null)).toBeNull();
  });
});
