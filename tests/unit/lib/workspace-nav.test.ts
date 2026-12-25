import { describe, expect, it } from "vitest";
import { isWorkspaceNavActive } from "@/lib/navigation/workspace";

describe("isWorkspaceNavActive", () => {
  it("marks the home tab only on the exact root", () => {
    expect(isWorkspaceNavActive("/student", "/student", "/student")).toBe(true);
    expect(isWorkspaceNavActive("/student/learn", "/student", "/student")).toBe(false);
  });

  it("marks a tab for its own pages", () => {
    expect(isWorkspaceNavActive("/student/learn/olq/1", "/student/learn", "/student")).toBe(true);
    expect(isWorkspaceNavActive("/student/learning", "/student/learn", "/student")).toBe(false);
  });

  it("marks a tab for the pages merged into it", () => {
    const match = ["/student/progress", "/student/roadmap"];
    expect(isWorkspaceNavActive("/student/roadmap", "/student/me", "/student", match)).toBe(true);
    expect(isWorkspaceNavActive("/student/progress/x", "/student/me", "/student", match)).toBe(true);
    expect(isWorkspaceNavActive("/student/practice", "/student/me", "/student", match)).toBe(false);
  });
});
