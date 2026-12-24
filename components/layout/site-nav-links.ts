// Public site navigation. Section links point at anchors on the landing page
// (app/(public)/page.tsx), so they work from every public page.
export const SITE_NAV_LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#who", label: "Who it's for" },
] as const;
