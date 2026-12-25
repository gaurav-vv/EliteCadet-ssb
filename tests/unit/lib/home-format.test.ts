import { describe, expect, it } from "vitest";
import { ago, dateWithYear, greeting, inDays, longDay, sessionWhen } from "@/lib/student/home-format";

// 26 Dec 2026, 10:00 in IST
const NOW = "2026-12-26T04:30:00.000Z";

describe("home formatters (IST)", () => {
  it("greets by the hour in IST", () => {
    expect(greeting("2026-12-26T02:00:00.000Z")).toBe("Good morning"); // 07:30
    expect(greeting("2026-12-26T08:00:00.000Z")).toBe("Good afternoon"); // 13:30
    expect(greeting("2026-12-26T13:00:00.000Z")).toBe("Good evening"); // 18:30
  });

  it("writes the day and dates plainly", () => {
    expect(longDay(NOW)).toBe("Saturday 26 December");
    expect(dateWithYear("2027-02-05")).toBe("Fri 5 February 2027");
    expect(sessionWhen("2026-12-28T12:30:00.000Z", "2026-12-28T13:30:00.000Z")).toBe("Mon 28 Dec · 6:00–7:00 pm");
    expect(sessionWhen("2026-12-28T05:30:00.000Z", "2026-12-28T07:00:00.000Z")).toBe("Mon 28 Dec · 11:00 am–12:30 pm");
  });

  it("says how many days away a session is, by IST calendar day", () => {
    expect(inDays("2026-12-26T12:30:00.000Z", NOW)).toBe("Today");
    expect(inDays("2026-12-27T01:00:00.000Z", NOW)).toBe("Tomorrow");
    expect(inDays("2026-12-29T12:00:00.000Z", NOW)).toBe("In 3 days");
    expect(inDays("2026-12-25T12:00:00.000Z", NOW)).toBe("");
    // 19:00 UTC is already the next day in IST
    expect(inDays("2026-12-26T19:00:00.000Z", NOW)).toBe("Tomorrow");
  });

  it("says how long ago something happened", () => {
    expect(ago("2026-12-26T04:29:40.000Z", NOW)).toBe("Just now");
    expect(ago("2026-12-26T04:00:00.000Z", NOW)).toBe("30 minutes ago");
    expect(ago("2026-12-26T02:30:00.000Z", NOW)).toBe("2 hours ago");
    expect(ago("2026-12-25T10:00:00.000Z", NOW)).toBe("Yesterday");
    expect(ago("2026-12-23T10:00:00.000Z", NOW)).toBe("3 days ago");
    expect(ago("2026-12-10T10:00:00.000Z", NOW)).toBe("10 December");
  });
});

import { dayMonth, shortDay } from "@/lib/student/home-format";
describe("short dates (IST)", () => {
  it("writes a weekday-day-month and a day-month", () => {
    expect(shortDay("2026-12-28T12:00:00.000Z")).toBe("Mon 28 Dec");
    expect(dayMonth("2026-11-12T08:00:00.000Z")).toBe("12 Nov");
  });
});
