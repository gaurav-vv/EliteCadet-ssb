import { ExternalLink } from "lucide-react";
import { ResourceListsHeader, StartHereCard } from "@/components/student/resources/resource-lists";
import { filledActionClass } from "@/components/student/resources/resource-ui";
import { getReadingList } from "@/lib/api/resources";
import type { ReadingItem } from "@/types/resources";
import type { ResourceAudience } from "@/lib/resources/paths";

const GROUPS: ReadingItem["group"][] = ["Officer qualities & military history", "Written exam (NDA/CDS)", "English & communication", "Official sources"];

const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

// Recommended reading (Field Manual, T123): the free textbook as the one
// "start here", then books, free textbooks and official sources, each with why
// it helps. EliteCadet's own guides live in the library, not repeated here.
export function ReadingView({ audience = "student" }: { audience?: ResourceAudience }) {
  const items = getReadingList();
  const start = items.find((i) => i.kind === "Free textbook" && i.url) ?? null;

  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <ResourceListsHeader
        audience={audience}
        current="reading"
        eyebrow="Reading"
        title="Recommended reading"
        intro="Books, free textbooks and official sources for the written exam, the interview and officer-like thinking — with why each helps."
      />

      {start?.url && (
        <StartHereCard
          meta={`${start.kind} · ${start.by}`}
          title={start.title}
          text={start.why}
          action={
            <a href={start.url} target="_blank" rel="noopener noreferrer" className={`${filledActionClass} w-full sm:w-auto`}>
              Open {host(start.url)}
              <ExternalLink aria-hidden="true" size={16} />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          }
        />
      )}

      {GROUPS.map((group, gi) => {
        const inGroup = items.filter((i) => i.group === group && i !== start);
        if (inGroup.length === 0) return null;
        return (
          <section key={group} aria-labelledby={`reading-group-${gi}`} className="flex flex-col gap-2.5 sm:gap-3">
            <h2 id={`reading-group-${gi}`} className="text-[19px] font-bold text-ink sm:text-[22px]">
              {group}
            </h2>
            <ul className="grid grid-cols-1 gap-2.5 sm:gap-4 md:grid-cols-2">
              {inGroup.map((item) => (
                <li key={item.title} className="flex flex-col gap-1.5 rounded-card border border-hairline bg-white p-4 sm:px-[22px] sm:py-5">
                  <span className="label-muted">{item.kind}</span>
                  <h3 className="text-[16px] leading-snug font-semibold text-ink sm:text-[17px]">{item.title}</h3>
                  <p className="text-[14px] text-ink-secondary">{item.by}</p>
                  <p className="text-[14px] leading-normal text-ink-secondary">{item.why}</p>
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[14px] font-semibold text-brand-accent no-underline hover:underline"
                    >
                      {host(item.url)}
                      <ExternalLink aria-hidden="true" size={14} />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
