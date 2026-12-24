import { test, expect } from "@playwright/test";

test.describe("Landing page", () => {
  test("every section, nav link and CTA points at a real route or section", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Your SSB journey, with the right guidance" })).toBeVisible();
    for (const id of ["who", "how-it-works"]) {
      await expect(page.locator(`#${id}`)).toHaveCount(1);
    }

    const nav = page.getByRole("navigation", { name: "Primary" });
    for (const [name, href] of [["How it works", "/#how-it-works"], ["Who it's for", "/#who"]]) {
      await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
    }

    const main = page.getByRole("main");
    // The one filled call to action on the page body.
    await expect(main.getByRole("link", { name: "Get started", exact: true })).toHaveAttribute("href", "/signup");
    const ctas: [string, string, number][] = [
      ["Request a demo", "/request-demo", 2],
      ["Log in", "/login", 2],
      ["Sign up as a student", "/signup", 1],
      ["Join as a mentor", "/request-demo?interest=mentor", 1],
      ["Set up your academy", "/signup?as=academy", 1],
      ["Create an account", "/signup", 1],
    ];
    for (const [name, href, count] of ctas) {
      const links = main.getByRole("link", { name, exact: true });
      await expect(links).toHaveCount(count);
      for (let i = 0; i < count; i++) await expect(links.nth(i)).toHaveAttribute("href", href);
    }
    // No invented usage statistics on the page.
    await expect(page.getByText(/\d+K\+|\d+%|\d\.\d\/5/)).toHaveCount(0);
  });

  test("Set up your academy preselects the academy signup", async ({ page }) => {
    await page.goto("/signup?as=academy");
    await expect(page.getByLabel("Academy name")).toBeVisible();
  });

  test("mobile menu opens and links to login", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "How it works" }).isVisible();
    await page.locator("#site-mobile-menu").getByRole("link", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("request demo form validates, then submits", async ({ page }) => {
    test.skip(!process.env.E2E_MAILPIT_URL, "writes a row — local Supabase stack only (set E2E_MAILPIT_URL)");
    await page.goto("/request-demo?interest=academy");
    await expect(page.getByLabel("I run an academy or institution")).toBeChecked();
    await page.getByRole("button", { name: "Request demo", exact: true }).click();
    await expect(page.getByText("Please check the highlighted fields.")).toBeVisible();
    await expect(page.getByText("Enter your academy or institution's name.")).toBeVisible();
    await page.getByLabel("Full name").fill("E2E Demo");
    await page.getByLabel("Email").fill(`demo.${Date.now()}@example.test`);
    await page.getByRole("textbox", { name: "Academy or institution" }).fill("E2E Academy");
    await page.getByRole("button", { name: "Request demo", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("your request has been sent");
  });
});
