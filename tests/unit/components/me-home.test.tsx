import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MeHome, type MeHomeProps } from "@/components/student/me-home";

const NOW = "2026-12-24T10:00:00.000Z";
const prefs = { fullName: "Arjun Singh", entryScheme: "nda", targetSsbDate: "2027-02-05", preparationStage: null, preferredLanguage: "en", dailyStudyMinutes: 90, goals: "", onboarded: true } as const;
const dims = ["gto", "psychology", "interview"].map((id, i) => ({ id, name: id.toUpperCase(), state: ["not_enough_evidence", "strong", "needs_attention"][i], confidence: "low", evidence: [], next: null }));
const base = { fullName: "Arjun Singh", hasAcademy: true, nowIso: NOW, readiness: null, signOut: vi.fn() } as unknown as MeHomeProps;

describe("MeHome", () => {
  it("shows the countdown and one real fact per tile, each linking to its page", () => {
    render(
      <MeHome
        {...base}
        prefs={{ ...prefs }}
        roadmap={{ daysToTarget: 43, weekPlan: [{ label: "Interview", minutes: 50 }, { label: "GTO", minutes: 40 }] } as never}
        readiness={{ dimensions: dims } as never}
        diagnostic={{ baseline: { submittedAt: "2026-11-12T05:00:00Z" }, latest: null, nextAllowedAt: "2026-12-30T05:00:00Z" } as never}
        assessments={{ count: 2, nextDueAt: "2026-12-28T05:00:00Z" }}
        notifications={{ unread: 1, items: [{ id: "n1", title: "Feedback on TAT", readAt: null }] as never }}
      />,
    );
    expect(screen.getByText("43")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Daily time: Interview 50 minutes, GTO 40 minutes/ })).toBeInTheDocument();
    expect(screen.getByText("1 of 3 areas strong or improving")).toBeInTheDocument();
    expect(screen.getByText(/Next due Mon 28 Dec/)).toBeInTheDocument();
    expect(screen.getByText("Re-check 30 Dec")).toBeInTheDocument();
    expect(screen.getByText("Target 5 Feb 2027")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "1 unread" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Your plan/ })).toHaveAttribute("href", "/student/roadmap");
    expect(screen.getByRole("link", { name: /Profile and preferences/ })).toHaveAttribute("href", "/student/profile");
  });

  it("guides a new student: no date, do the check first, no evidence yet", () => {
    render(<MeHome {...base} hasAcademy={false} prefs={{ ...prefs, targetSsbDate: null, dailyStudyMinutes: null, entryScheme: null }} roadmap={{ daysToTarget: null, weekPlan: [] } as never} readiness={{ dimensions: dims.map((d) => ({ ...d, state: "not_enough_evidence" })) } as never} diagnostic={{ baseline: null, latest: null, nextAllowedAt: null }} assessments={{ count: 0, nextDueAt: null }} notifications={{ unread: 0, items: [] }} />);
    expect(screen.getByText("Preparing on your own")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set a date" })).toHaveAttribute("href", "/student/profile");
    expect(screen.getByText("Do this first")).toBeInTheDocument();
    expect(screen.getByText(/No evidence yet/)).toBeInTheDocument();
    expect(screen.getByText("None open.")).toBeInTheDocument();
  });

  it("keeps every tile linking when its data failed", () => {
    render(<MeHome {...base} />);
    expect(screen.getByText("We couldn't load your plan.")).toBeInTheDocument();
    expect(screen.getByText("We couldn't load your readiness.")).toBeInTheDocument();
    expect(screen.getByText("We couldn't load your assessments.")).toBeInTheDocument();
    expect(screen.getByText("We couldn't load your notifications.")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Open/ }).length).toBe(6);
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });
});
