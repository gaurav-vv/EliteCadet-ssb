import { describe, expect, it } from "vitest";
import { profileChips, recheckProgress, strongCount } from "@/lib/student/me";
import type { ReadinessDimension } from "@/types/readiness";
import type { StudentPreferences } from "@/types/student";

const dim = (state: string) => ({ id: "gto", name: "GTO", state, confidence: "low", evidence: [], next: null }) as unknown as ReadinessDimension;
const prefs = (over: Partial<StudentPreferences> = {}): StudentPreferences => ({ fullName: "A", entryScheme: "nda", targetSsbDate: "2027-02-05", preparationStage: null, preferredLanguage: "en", dailyStudyMinutes: 90, goals: "", onboarded: true, ...over });

describe("strongCount", () => {
  it("counts strong and improving areas only", () => {
    expect(strongCount([dim("strong"), dim("improving"), dim("developing"), dim("needs_attention"), dim("not_enough_evidence")])).toEqual({ good: 2, total: 5 });
  });
});

describe("recheckProgress", () => {
  it("is how far through the wait for the next attempt we are, clamped, and null when unknown", () => {
    expect(recheckProgress("2026-12-01T00:00:00Z", "2026-12-11T00:00:00Z", "2026-12-06T00:00:00Z")).toBe(50);
    expect(recheckProgress("2026-12-01T00:00:00Z", "2026-12-11T00:00:00Z", "2027-01-01T00:00:00Z")).toBe(100);
    expect(recheckProgress(null, "2026-12-11T00:00:00Z", "2026-12-06T00:00:00Z")).toBeNull();
    expect(recheckProgress("2026-12-01T00:00:00Z", null, "2026-12-06T00:00:00Z")).toBeNull();
  });
});

describe("profileChips", () => {
  it("lists only what is set", () => {
    expect(profileChips(prefs())).toEqual(["English", "90 min a day", "Target 5 Feb 2027", "Entry: NDA"]);
    expect(profileChips(prefs({ preferredLanguage: "hi", dailyStudyMinutes: null, targetSsbDate: null, entryScheme: null }))).toEqual(["Hindi"]);
  });
});
