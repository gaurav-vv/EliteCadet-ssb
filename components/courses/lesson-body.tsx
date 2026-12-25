import { embedUrl, parseLessonBody } from "@/lib/courses/content";

// Lesson content as React elements only (never raw HTML); videos only from
// YouTube (privacy-enhanced) or Vimeo (do-not-track).
export function LessonBody({ title, format, body, videoUrl }: { title: string; format: "text" | "video"; body: string; videoUrl: string | null }) {
  const src = format === "video" ? embedUrl(videoUrl) : null;
  return (
    <article className="flex flex-col gap-4">
      {src && (
        <div className="aspect-video w-full overflow-hidden rounded-card bg-black/5">
          <iframe src={src} title={title} className="size-full" allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" loading="lazy" />
        </div>
      )}
      {format === "video" && !src && <p className="text-sm text-ink-secondary">This video isn&apos;t available.</p>}
      {parseLessonBody(body).map((b, i) =>
        b.kind === "heading" ? (
          <h2 key={i} className="text-[18px] font-semibold text-ink">
            {b.text}
          </h2>
        ) : b.kind === "list" ? (
          <ul key={i} className="flex list-disc flex-col gap-1 pl-5 text-[15px] text-ink">
            {b.items.map((it, j) => (
              <li key={j}>{it}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="text-[15px] leading-relaxed text-ink">
            {b.text}
          </p>
        ),
      )}
    </article>
  );
}
