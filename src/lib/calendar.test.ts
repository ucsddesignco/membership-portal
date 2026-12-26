import { describe, expect, it } from "vitest";
import { googleCalendarUrl } from "./calendar";

const event = {
  name: "Portfolio Night & Mixer",
  event_date: "2027-01-05",
  active_start: "2027-01-05T18:00:00-08:00",
  active_end: "2027-01-05T20:00:00-08:00",
  description: "Bring your work.",
};

const params = (url: string) => new URL(url).searchParams;

describe("googleCalendarUrl", () => {
  it("fills in the name, UTC times and description", () => {
    const result = params(googleCalendarUrl(event));
    expect(result.get("action")).toBe("TEMPLATE");
    expect(result.get("text")).toBe("Portfolio Night & Mixer");
    expect(result.get("dates")).toBe("20270106T020000Z/20270106T040000Z");
    expect(result.get("details")).toBe("Bring your work.");
  });

  it("is all day when either time is missing, ending the next day", () => {
    const result = params(
      googleCalendarUrl({ ...event, event_date: "2026-12-31", active_end: null }),
    );
    expect(result.get("dates")).toBe("20261231/20270101");
  });

  it("leaves out a missing description", () => {
    expect(params(googleCalendarUrl({ ...event, description: null })).has("details")).toBe(false);
  });
});
