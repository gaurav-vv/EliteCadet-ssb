// Student Resources pages: every visible link leads somewhere real, search and
// category filters change the list, articles render their full structure, and
// videos play inside the app only when the student asks.
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({ notFound: vi.fn(() => { throw new Error("NEXT_NOT_FOUND"); }) }));

import ResourcesPage from "@/app/student/resources/page";
import ResourceDetailPage from "@/app/student/resources/[slug]/page";
import ResourceCategoryPage from "@/app/student/resources/category/[category]/page";
import DownloadsPage from "@/app/student/resources/downloads/page";
import VideosPage from "@/app/student/resources/videos/page";
import ReadingPage from "@/app/student/resources/reading/page";
import { getResources } from "@/lib/api/resources";

const main = async (params: Record<string, string> = {}) => render(await ResourcesPage({ searchParams: Promise.resolve(params) }));
const hrefs = (root: HTMLElement) => within(root).getAllByRole("link").map((l) => l.getAttribute("href"));

describe("/student/resources", () => {
  it("opens with its heading and search, then the one start-here card, then Featured, then the library with its topic chips", async () => {
    const { container } = await main();
    // One "Resources" h1 at the top of the page (the simple header has no search or title).
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Resources"]);
    const search = screen.getByRole("search", { name: "Search resources" });
    const start = screen.getByRole("region", { name: "SSB Interview day checklist" });
    const featured = screen.getByRole("region", { name: "The four written tests" });
    const library = screen.getByRole("region", { name: "All guides" });
    const chips = screen.getByRole("navigation", { name: "Filter by topic" });
    expect(search.compareDocumentPosition(start) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(start.compareDocumentPosition(featured) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(featured.compareDocumentPosition(library) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(library.contains(chips)).toBe(true);
    expect(within(start).getByText(/Start here · Editor's pick 1 of 5/)).toBeInTheDocument();
    expect(within(start).getByRole("link", { name: /Read it/ })).toHaveAttribute("href", "/student/resources/interview-day-checklist");
    expect(container.querySelector('img[src*="hero-cadets"]')).toBeNull();
    expect(screen.queryByText(/prepare better/i)).not.toBeInTheDocument();
  });

  it("keeps the category and sort when searching, and hides the start-here card while filtered", async () => {
    await main({ q: "tat", category: "psychology-tests", sort: "title" });
    const search = screen.getByRole("search", { name: "Search resources" });
    const chips = screen.getByRole("navigation", { name: "Filter by topic" });
    expect(within(chips).getAllByRole("link")[0]).toHaveTextContent("All");
    expect(search).toHaveAttribute("action", "/student/resources");
    expect(within(search).getByRole("searchbox", { name: "Search resources" })).toHaveValue("tat");
    const hidden = Object.fromEntries([...search.querySelectorAll('input[type="hidden"]')].map((i) => [i.getAttribute("name"), i.getAttribute("value")]));
    expect(hidden).toEqual({ category: "psychology-tests", sort: "title" });
    expect(screen.queryByText(/Start here/)).not.toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Sort" })).getByRole("link", { current: true })).toHaveTextContent("A–Z");
  });

  it("offers every topic as a chip and keeps the shortcuts beside the main column", async () => {
    await main();
    const chips = screen.getByRole("navigation", { name: "Filter by topic" });
    const sidebar = screen.getByRole("complementary", { name: "Resource shortcuts" });
    const grid = sidebar.parentElement!;
    expect(grid.contains(screen.getByRole("search", { name: "Search resources" }))).toBe(false);
    expect(grid.contains(screen.getByRole("region", { name: "The four written tests" }))).toBe(true);
    expect(sidebar.contains(chips)).toBe(false);
    const names = within(chips).getAllByRole("link").map((l) => l.textContent?.trim());
    expect(names).toEqual(["All", "Psychology Tests", "Interview Preparation", "Group Tasks", "Current Affairs", "Exam Guidance", "Tips & Strategies"]);
    expect(within(chips).getByRole("link", { name: "Exam Guidance" })).toHaveAttribute("href", "/student/resources?category=exam-guidance");
  });

  it("never shows a resource twice in the main column: start-here, Featured and the list below are disjoint, and Featured is not in Editor's picks", async () => {
    await main();
    const hrefsIn = (name: string) => within(screen.getByRole("region", { name })).getAllByRole("link").map((l) => l.getAttribute("href"));
    const start = hrefsIn("SSB Interview day checklist");
    const featured = hrefsIn("The four written tests");
    const list = hrefsIn("All guides").filter((h) => h?.startsWith("/student/resources/") && !h.includes("?"));
    const popular = hrefsIn("Editor's picks");
    expect(featured).toHaveLength(4);
    for (const h of [...featured, ...start]) expect(list).not.toContain(h);
    for (const h of featured) expect(popular).not.toContain(h);
    expect(screen.getByText(/plus 5 above/)).toBeInTheDocument();
  });

  it("uses real photos with attribution, never the old illustrations", async () => {
    const { container } = await main();
    const imgs = [...container.querySelectorAll("img")].map((i) => decodeURIComponent(i.getAttribute("src") ?? ""));
    expect(imgs.length).toBeGreaterThan(0);
    for (const src of imgs) expect(src).toMatch(/\/images\/resources\/[a-z0-9-]+\.jpg/);
    expect(container.querySelector('svg[viewBox="0 0 320 180"]')).toBeNull();
    expect(screen.getByText("Photo credits")).toBeInTheDocument();
  });

  it("shows the replacement (people-free) thumbnails for the TAT and Self Description cards, never the old files", async () => {
    // Page 3 lists the whole library (Featured + every remaining card).
    const { container } = await main({ page: "3" });
    const srcOf = (slug: string) => {
      const card = container.querySelector(`li a[href="/student/resources/${slug}"]`)?.closest("li");
      return decodeURIComponent(card?.querySelector("img")?.getAttribute("src") ?? "");
    };
    expect(srcOf("understanding-tat")).toContain("/images/resources/understanding-tat-story-notebook.jpg");
    expect(srcOf("sdt-honest-self-description")).toContain("/images/resources/sdt-self-description-journal.jpg");
    const all = [...container.querySelectorAll("img")].map((i) => decodeURIComponent(i.getAttribute("src") ?? ""));
    expect(all.some((s) => /\/understanding-tat\.jpg|\/sdt-honest-self-description\.jpg/.test(s))).toBe(false);
  });

  it("shows More ways to study, Browse by topic and Editor's picks, each pointing at a working page", async () => {
    await main();
    const shortcuts = screen.getByRole("complementary", { name: "Resource shortcuts" });
    const links = hrefs(shortcuts);
    for (const href of ["/student/resources/downloads", "/student/resources/videos", "/student/resources/reading", "/student/resources/current-affairs", "/student/resources/day-2"]) {
      expect(links).toContain(href);
    }
    expect(links.filter((h) => h?.startsWith("/student/resources/category/"))).toHaveLength(6);
    const slugs = new Set(((await getResources()).data ?? []).map((r) => `/student/resources/${r.slug}`));
    const popular = within(screen.getByRole("region", { name: "Editor's picks" })).getAllByRole("link");
    expect(popular).toHaveLength(5);
    for (const l of popular) expect(slugs.has(l.getAttribute("href")!)).toBe(true);
  });

  it("shows four featured articles and the first page of the library with Load more", async () => {
    await main();
    const featured = within(screen.getByRole("region", { name: "The four written tests" })).getAllByRole("listitem");
    expect(featured).toHaveLength(4);
    expect(within(screen.getByRole("region", { name: "The four written tests" })).getByRole("link", { name: /Understanding the TAT/ })).toHaveAttribute("href", "/student/resources/understanding-tat");
    expect(screen.getByRole("link", { name: "Load more" })).toHaveAttribute("href", "/student/resources?page=2");
  });

  it("filters by category chip and by search, and explains an empty search", async () => {
    const { unmount } = await main({ category: "group-tasks" });
    expect(screen.getByRole("link", { name: "Group Tasks", current: "page" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "The four written tests" })).not.toBeInTheDocument();
    const list = within(screen.getByRole("region", { name: "Group Tasks" })).getAllByText("Group Tasks", { selector: "span" });
    expect(list.length).toBeGreaterThan(0);
    unmount();
    await main({ q: "qwertyuiop" });
    expect(screen.getByText("No resources match “qwertyuiop”")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Show all resources" })).toHaveAttribute("href", "/student/resources");
  });
});

describe("article page", () => {
  it("renders breadcrumb, objectives, table of contents, exercises, takeaways, PDF and related links", async () => {
    render(await ResourceDetailPage({ params: Promise.resolve({ slug: "understanding-tat" }) }));
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(hrefs(crumbs)).toEqual(["/student/resources", "/student/resources/category/psychology-tests"]);
    expect(screen.getByRole("heading", { level: 1, name: "Understanding the TAT" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "What you will learn" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Practice exercises" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Key takeaways" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "On this page" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Download as PDF/ })).toHaveAttribute("href", "/student/resources/downloads/understanding-tat");
    expect(within(screen.getByRole("navigation", { name: "Previous and next resources" })).getAllByRole("link").length).toBeGreaterThan(0);
  });

  it("404s an unknown slug", async () => {
    await expect(ResourceDetailPage({ params: Promise.resolve({ slug: "does-not-exist" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("category pages", () => {
  it("lists that category's articles with a way back", async () => {
    render(await ResourceCategoryPage({ params: Promise.resolve({ category: "current-affairs" }), searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("heading", { level: 1, name: "Current Affairs" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /All resources/ })).toHaveAttribute("href", "/student/resources");
    // Daily Current Affairs is reached through its Quick Link only (no duplicate banner).
    const toAffairs = screen.getAllByRole("link", { name: /Daily current affairs/i });
    expect(toAffairs).toHaveLength(1);
    expect(toAffairs[0]).toHaveAttribute("href", "/student/resources/current-affairs");
  });

  it("404s an unknown category", async () => {
    await expect(ResourceCategoryPage({ params: Promise.resolve({ category: "nope" }), searchParams: Promise.resolve({}) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("Quick Link pages", () => {
  it("Downloadable PDFs: every download points at the PDF route", async () => {
    render(await DownloadsPage());
    const downloads = screen.getAllByRole("link").filter((l) => l.hasAttribute("download"));
    expect(downloads.length).toBeGreaterThanOrEqual(6 + PRESERVED_MIN);
    for (const d of downloads) expect(d.getAttribute("href")).toMatch(/^\/student\/resources\/downloads\/[a-z0-9-]+$/);
  });

  it("Videos: filters by topic and loads the player only on click", async () => {
    render(await VideosPage({ searchParams: Promise.resolve({ category: "group-tasks" }) }));
    expect(document.querySelector("iframe")).toBeNull();
    const play = screen.getAllByRole("button", { name: /^Play video:/ });
    expect(play.length).toBeGreaterThan(0);
    fireEvent.click(play[0]);
    const iframe = document.querySelector("iframe")!;
    expect(iframe.getAttribute("src")).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}\?autoplay=1/);
  });

  it("Recommended Reading: explains each item and links official sources, without re-listing library articles", () => {
    render(ReadingPage());
    expect(screen.queryByRole("heading", { name: "Read in EliteCadet" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Official sources" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /upsc\.gov\.in/ })).toHaveAttribute("target", "_blank");
  });
});

const PRESERVED_MIN = 6;
