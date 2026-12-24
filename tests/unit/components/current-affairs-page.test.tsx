// Daily current affairs (/student/resources/current-affairs): the newest release leads with the one
// filled action into the in-app reader, the rest are grouped by publication date, filters and Load more
// stay in the URL, and an outage or a partly reachable feed is said plainly.
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { NewsArticle } from "@/types/news";

vi.mock("@/lib/api/news", async (importActual) => ({ ...(await importActual<typeof import("@/lib/api/news")>()), getNewsFeed: vi.fn() }));

import { getNewsFeed } from "@/lib/api/news";
import CurrentAffairsPage from "@/app/student/resources/current-affairs/page";

const item = (i: number, date: string | null, category: NewsArticle["category"] = "Defence News"): NewsArticle => ({
  id: i.toString(16).padStart(16, "0"),
  title: `Release number ${i}`,
  url: `https://pib.gov.in/release/${i}`,
  date,
  source: "PIB · Ministry of Defence",
  category,
  summary: `Summary of release ${i}.`,
  excerpt: null,
  lang: "en",
  image: null,
});

const feed = [
  item(1, "2026-12-24"),
  item(2, "2026-12-24", "Exam Update"),
  item(3, "2026-12-23"),
  ...Array.from({ length: 10 }, (_, i) => item(10 + i, "2026-12-22")),
];
const open = async (params: Record<string, string> = {}) => render(await CurrentAffairsPage({ searchParams: Promise.resolve(params) }));

describe("Daily current affairs", () => {
  it("leads with the newest release and one filled action into the in-app reader, then groups the rest by date", async () => {
    vi.mocked(getNewsFeed).mockResolvedValue({ feed, failedSources: [], fetchedAt: "2026-12-24T12:30:00Z" });
    await open();
    expect(screen.getByRole("heading", { level: 1, name: "Daily current affairs" })).toBeInTheDocument();
    const lead = screen.getByRole("article", { name: "Release number 1" });
    expect(within(lead).getByRole("link", { name: /Read the summary/ })).toHaveAttribute("href", `/student/news/${item(1, null).id}`);
    expect(screen.getByRole("region", { name: /24 December 2026/ })).toHaveTextContent("Release number 2");
    expect(screen.getByRole("region", { name: /23 December 2026/ })).toHaveTextContent("Release number 3");
    expect(screen.getByText("Showing 10 of 13")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Load more" })).toHaveAttribute("href", "/student/resources/current-affairs?page=2");
    expect(screen.getAllByText("All sources reached on the last check.").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /Resources/ })).toHaveAttribute("href", "/student/resources");
  });

  it("filters by category through the URL and keeps the filter when searching", async () => {
    vi.mocked(getNewsFeed).mockResolvedValue({ feed, failedSources: [], fetchedAt: "2026-12-24T12:30:00Z" });
    await open({ category: "Exam Update" });
    expect(screen.getByRole("article", { name: "Release number 2" })).toBeInTheDocument();
    expect(screen.queryByText("Release number 1")).not.toBeInTheDocument();
    const search = screen.getByRole("search", { name: "Search news" });
    expect(search.querySelector('input[type="hidden"][name="category"]')).toHaveAttribute("value", "Exam Update");
    const current = screen.getAllByRole("link", { current: "page" });
    expect(current.length).toBeGreaterThan(0);
    for (const c of current) expect(c).toHaveTextContent(/Exam Updates/);
  });

  it("explains an outage and a partly reachable feed", async () => {
    vi.mocked(getNewsFeed).mockResolvedValue({ feed: [], failedSources: ["PIB", "UPSC"], fetchedAt: "2026-12-24T12:30:00Z" });
    const { unmount } = await open();
    expect(screen.getByText("News sources are unavailable")).toBeInTheDocument();
    unmount();
    vi.mocked(getNewsFeed).mockResolvedValue({ feed: feed.slice(0, 3), failedSources: ["UPSC"], fetchedAt: "2026-12-24T12:30:00Z" });
    await open();
    expect(screen.getAllByText("Couldn't reach UPSC just now; showing the rest.").length).toBeGreaterThan(0);
  });
});
