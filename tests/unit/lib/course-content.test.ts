import { describe, expect, it } from "vitest";
import { embedUrl, parseLessonBody, validateDraft } from "@/lib/courses/content";

describe("parseLessonBody", () => {
  it("turns the two conventions into headings and lists, everything else into paragraphs", () => {
    expect(parseLessonBody("## The OLQs\n\nThere are fifteen.\nGrouped in four.\n\n- Effective intelligence\n- Courage")).toEqual([
      { kind: "heading", text: "The OLQs" },
      { kind: "paragraph", text: "There are fifteen. Grouped in four." },
      { kind: "list", items: ["Effective intelligence", "Courage"] },
    ]);
  });

  it("keeps markup as text", () => {
    expect(parseLessonBody("<script>alert(1)</script>")).toEqual([{ kind: "paragraph", text: "<script>alert(1)</script>" }]);
  });

  it("ignores blank chunks and Windows line endings", () => {
    expect(parseLessonBody("\r\n\r\n\r\nOne\r\n\r\n")).toEqual([{ kind: "paragraph", text: "One" }]);
  });
});

describe("embedUrl", () => {
  it("embeds YouTube privately and Vimeo without tracking", () => {
    expect(embedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(embedUrl("https://youtu.be/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(embedUrl("https://youtube.com/shorts/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(embedUrl("https://vimeo.com/123456789")).toBe("https://player.vimeo.com/video/123456789?dnt=1");
  });

  it("refuses anything else", () => {
    for (const u of [null, "", "not a url", "http://youtube.com/watch?v=dQw4w9WgXcQ", "https://evil.example/watch?v=dQw4w9WgXcQ", "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ", "https://youtube.com/watch?v=<x>", "javascript:alert(1)"]) {
      expect(embedUrl(u)).toBeNull();
    }
  });
});

describe("validateDraft", () => {
  it("accepts a reading and a video lesson", () => {
    expect(validateDraft({ title: "The OLQs", format: "text", body: "Text", durationMinutes: "5" })).toEqual({ ok: true, value: { title: "The OLQs", format: "text", body: "Text", videoUrl: null, durationMinutes: 5 } });
    const v = validateDraft({ title: "Watch", format: "video", body: "", videoUrl: " https://youtu.be/dQw4w9WgXcQ ", durationMinutes: "" });
    expect(v.ok && v.value.videoUrl).toBe("https://youtu.be/dQw4w9WgXcQ");
  });

  it("explains every problem at once", () => {
    const r = validateDraft({ title: "x", format: "video", body: "a".repeat(20001), videoUrl: "https://evil.example", durationMinutes: "0" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["body", "durationMinutes", "title", "videoUrl"]);
    const f = validateDraft({ title: "Fine title", format: "pdf" });
    expect(!f.ok && f.errors.format).toBeTruthy();
  });
});
