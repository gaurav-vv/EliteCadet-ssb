"use client";

import Image from "next/image";
import { useState } from "react";
import { Play } from "lucide-react";
import { filledActionClass, PanelLabel, panelClass } from "@/components/student/resources/resource-ui";

// Click-to-play YouTube embed: shows YouTube's thumbnail until the student
// chooses to play, so the list doesn't load 17 players (or YouTube cookies)
// up front. Plays from youtube-nocookie.com inside EliteCadet.

function Embed({ youtubeId, title, className }: { youtubeId: string; title: string; className?: string }) {
  return (
    <iframe
      src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?autoplay=1&rel=0`}
      title={title}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
      className={className ?? "aspect-video w-full rounded-t-[inherit] border-0 bg-black"}
    />
  );
}

export function VideoPlayer({ youtubeId, title }: { youtubeId: string; title: string }) {
  const [playing, setPlaying] = useState(false);

  if (playing) return <Embed youtubeId={youtubeId} title={title} />;

  return (
    <button type="button" onClick={() => setPlaying(true)} className="group relative block aspect-video w-full overflow-hidden rounded-t-[inherit] bg-(--rule)">
      <Image
        src={`https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg`}
        alt=""
        fill
        sizes="(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw"
        className="object-cover"
      />
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="flex size-14 items-center justify-center rounded-full border border-hairline bg-white text-ink transition-transform group-hover:scale-105 motion-reduce:transform-none">
          <Play aria-hidden="true" size={22} className="translate-x-0.5" fill="currentColor" />
        </span>
      </span>
      <span className="sr-only">Play video: {title}</span>
    </button>
  );
}

// The list's "Start here" video: the card's one filled button plays it in place.
export function StartVideo({ youtubeId, title, meta, note }: { youtubeId: string; title: string; meta: string; note: string }) {
  const [playing, setPlaying] = useState(false);

  return (
    <section aria-labelledby="start-title" className={`${panelClass} flex flex-col gap-4 p-4 sm:px-7 sm:py-6`}>
      <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-6">
        <div className="flex flex-col gap-1.5">
          <PanelLabel as="p">Start here · {meta}</PanelLabel>
          <h2 id="start-title" className="text-[19px] leading-snug font-bold text-ink sm:text-[22px]">
            {title}
          </h2>
          <p className="text-[15px] leading-relaxed text-ink-secondary">{note}</p>
        </div>
        {!playing && (
          <button type="button" onClick={() => setPlaying(true)} className={`${filledActionClass} w-full sm:w-auto`}>
            <Play aria-hidden="true" size={16} fill="currentColor" />
            Play video<span className="sr-only">: {title}</span>
          </button>
        )}
      </div>
      {playing && <Embed youtubeId={youtubeId} title={title} className="aspect-video w-full rounded-card border-0 bg-black" />}
    </section>
  );
}
