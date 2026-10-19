// Pure helpers for lesson content (tests/unit/lib/course-content.test.ts).

export type Block = { kind: "heading"; text: string } | { kind: "list"; items: string[] } | { kind: "paragraph"; text: string };

/**
 * Lesson text is plain text with two conventions: "## " starts a heading and
 * "- " starts a list item. Rendered as React elements — never as HTML — so
 * nothing in a lesson can inject markup.
 */
export function parseLessonBody(body: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of body.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    const lines = chunk.split("\n").map((l) => l.trimEnd()).filter((l) => l.trim() !== "");
    if (lines.length === 0) continue;
    if (lines.length === 1 && lines[0].startsWith("## ")) {
      blocks.push({ kind: "heading", text: lines[0].slice(3).trim() });
    } else if (lines.every((l) => l.trimStart().startsWith("- "))) {
      blocks.push({ kind: "list", items: lines.map((l) => l.trimStart().slice(2).trim()) });
    } else {
      blocks.push({ kind: "paragraph", text: lines.join(" ") });
    }
  }
  return blocks;
}

/**
 * A privacy-enhanced embed URL for an allowed YouTube or Vimeo link, or null.
 * Only these hosts are embedded; anything else is refused.
 */
export function embedUrl(raw: string | null): string | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^www\./, "");
  const id = (s: string | null | undefined) => (s && /^[A-Za-z0-9_-]{6,20}$/.test(s) ? s : null);
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const v = id(url.searchParams.get("v")) ?? id(url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1]);
    return v ? `https://www.youtube-nocookie.com/embed/${v}` : null;
  }
  if (host === "youtu.be") {
    const v = id(url.pathname.slice(1));
    return v ? `https://www.youtube-nocookie.com/embed/${v}` : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const v = url.pathname.match(/(\d{6,12})/)?.[1];
    return v ? `https://player.vimeo.com/video/${v}?dnt=1` : null;
  }
  return null;
}

export type DraftErrors = Partial<Record<"title" | "format" | "body" | "videoUrl" | "durationMinutes", string>>;

export function validateDraft(raw: { title?: unknown; format?: unknown; body?: unknown; videoUrl?: unknown; durationMinutes?: unknown }):
  | { ok: true; value: { title: string; format: "text" | "video"; body: string; videoUrl: string | null; durationMinutes: number | null } }
  | { ok: false; errors: DraftErrors } {
  const errors: DraftErrors = {};
  const title = String(raw.title ?? "").trim();
  if (title.length < 3 || title.length > 140) errors.title = "Give the lesson a title (3–140 characters).";
  const format = raw.format === "video" ? "video" : raw.format === "text" ? "text" : null;
  if (!format) errors.format = "Choose text or video.";
  const body = String(raw.body ?? "");
  if (body.length > 20000) errors.body = "Keep the lesson under 20,000 characters.";
  const videoRaw = String(raw.videoUrl ?? "").trim();
  if (format === "video" && !embedUrl(videoRaw)) errors.videoUrl = "Paste a YouTube or Vimeo link.";
  const d = String(raw.durationMinutes ?? "").trim();
  const durationMinutes = d === "" ? null : Number(d);
  if (durationMinutes !== null && (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 240)) errors.durationMinutes = "Minutes must be between 1 and 240.";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { title, format: format!, body, videoUrl: format === "video" ? videoRaw : null, durationMinutes } };
}
