import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ResourceListsHeader } from "@/components/student/resources/resource-lists";
import { choiceClass } from "@/components/student/resources/resource-ui";
import { StartVideo, VideoPlayer } from "@/components/student/resources/video-player";
import { CATEGORY_SLUGS, categoryFromSlug, getVideos, VIDEOS_VERIFIED_ON } from "@/lib/api/resources";
import { formatDay } from "@/lib/utils/format-date";
import { RESOURCE_CATEGORIES } from "@/types/resources";
import { resourcesBase, type ResourceAudience } from "@/lib/resources/paths";

// SSB preparation videos (Field Manual, T123): the first curated video as the
// one "start here", then a topic-filtered list that plays inside EliteCadet,
// each paired with the library guide to read next.
export async function VideosView({ audience = "student", searchParams }: { audience?: ResourceAudience; searchParams: Promise<{ category?: string }> }) {
  const home = resourcesBase(audience);
  const category = categoryFromSlug((await searchParams).category);
  const all = getVideos();
  const start = category ? null : (all[0] ?? null);
  const videos = getVideos(category).filter((v) => v !== start);
  const topics = RESOURCE_CATEGORIES.filter((c) => all.some((v) => v.category === c));

  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <ResourceListsHeader
        audience={audience}
        current="videos"
        eyebrow="Videos"
        title="SSB preparation videos"
        intro="Short explainers on the procedure, psychology tests, GTO and the interview — each paired with a guide to read next."
      />

      {start && <StartVideo youtubeId={start.youtubeId} title={start.title} meta={`${start.category} · ${start.duration}`} note={start.note} />}

      <nav aria-label="Video topics" className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 sm:pb-0">
        <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          <Link href={`${home}/videos`} data-active={!category} aria-current={!category ? "page" : undefined} className={choiceClass}>
            All ({all.length})
          </Link>
          {topics.map((c) => (
            <Link
              key={c}
              href={`${home}/videos?category=${CATEGORY_SLUGS[c]}`}
              data-active={category === c}
              aria-current={category === c ? "page" : undefined}
              className={choiceClass}
            >
              {c} ({all.filter((v) => v.category === c).length})
            </Link>
          ))}
        </div>
      </nav>

      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 sm:gap-5 xl:grid-cols-3">
        {videos.map((v) => (
          <li key={v.youtubeId} className="flex flex-col overflow-hidden rounded-card border border-hairline bg-white">
            <VideoPlayer youtubeId={v.youtubeId} title={v.title} />
            <div className="flex flex-1 flex-col gap-1.5 p-4 sm:p-[18px]">
              <span className="label-muted">
                {v.category} · {v.duration}
              </span>
              <h2 className="text-[15px] leading-snug font-bold text-ink sm:text-[16px]">{v.title}</h2>
              <p className="text-[13px] text-ink-secondary">{v.channel} · YouTube</p>
              <p className="flex-1 text-[14px] leading-normal text-ink-secondary">{v.note}</p>
              {v.relatedSlug && (
                <Link href={`${home}/${v.relatedSlug}`} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[14px] font-semibold text-brand-accent no-underline hover:underline">
                  Read the related guide
                  <ArrowRight aria-hidden="true" size={15} />
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>

      <p className="max-w-[760px] text-[13px] leading-normal text-ink-secondary">
        Videos are by independent creators on YouTube, checked as available on {formatDay(VIDEOS_VERIFIED_ON)}. They are a starting point, not official guidance, and no
        video can promise an SSB outcome. Confirm exam details in official notifications.
      </p>
    </div>
  );
}
