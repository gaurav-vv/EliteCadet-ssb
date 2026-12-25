import Link from "next/link";
import {
  FILE_KINDS,
  formatBytes,
  kindFromMime,
} from "@/lib/server/content/files";
import { formatDay } from "@/lib/utils/format-date";
import {
  CONTENT_CATEGORIES,
  CONTENT_DIFFICULTIES,
  CONTENT_STATUSES,
  CONTENT_TYPES,
  type ContentRecord,
  type ContentStatus,
} from "@/types/content";

// The mentor's Content tab lists (Field Manual, T123): "My content" as a ruled table (cards on a
// phone) and the Library as ruled rows. The shared LibraryList (Student and Academy) is untouched.
const STATUS_COLOUR: Record<ContentStatus, string> = {
  published: "text-brand-accent",
  draft: "text-[#a14b05]",
  archived: "text-ink-secondary",
};
const STATUS_DOT: Record<ContentStatus, string> = {
  published: "bg-brand-accent",
  draft: "bg-[#a14b05]",
  archived: "bg-ink-secondary",
};

const Chip = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex rounded-full border border-hairline bg-(--surface-base) px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap text-ink">
    {children}
  </span>
);

function Status({ status }: { status: ContentStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[14px] font-semibold whitespace-nowrap ${STATUS_COLOUR[status]}`}
    >
      <span
        aria-hidden="true"
        className={`size-2 rounded-full ${STATUS_DOT[status]}`}
      />
      {CONTENT_STATUSES[status]}
    </span>
  );
}

const fileLabel = (f: { type: string; size: number }) => {
  const kind = kindFromMime(f.type);
  return `${kind ? FILE_KINDS[kind].label : "File"} · ${formatBytes(f.size)}`;
};

export function MyContentList({ rows }: { rows: ContentRecord[] }) {
  return (
    <>
      <table className="hidden w-full border-collapse md:table">
        <caption className="sr-only">My content</caption>
        <thead>
          <tr className="label-muted text-left">
            <th scope="col" className="pb-3 pl-1 font-normal">
              Title
            </th>
            <th scope="col" className="pb-3 font-normal">
              Category
            </th>
            <th scope="col" className="pb-3 font-normal">
              Type
            </th>
            <th scope="col" className="pb-3 font-normal">
              Difficulty
            </th>
            <th scope="col" className="pb-3 font-normal">
              Status
            </th>
            <th scope="col" className="pb-3 font-normal">
              Source
            </th>
            <th scope="col" className="pb-3 pr-1 font-normal">
              Updated
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr
              key={c.id}
              className="border-t border-(--rule) hover:bg-(--tint-selected)"
            >
              <td className="py-4 pl-1">
                <Link
                  href={`/mentor/content/${c.id}`}
                  className="text-[15.5px] font-semibold text-ink no-underline"
                >
                  {c.title}
                </Link>
              </td>
              <td>
                <Chip>{CONTENT_CATEGORIES[c.category]}</Chip>
              </td>
              <td className="text-[14.5px]">{CONTENT_TYPES[c.type]}</td>
              <td className="text-[14.5px]">
                {CONTENT_DIFFICULTIES[c.difficulty]}
              </td>
              <td>
                <Status status={c.status} />
              </td>
              <td className="text-[14px] text-ink-secondary">
                {c.templateSourceId ? "From template" : "Your own"}
              </td>
              <td className="pr-1 text-[14px] text-ink-secondary">
                {formatDay(c.updatedAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="flex flex-col gap-3 md:hidden" aria-label="My content">
        {rows.map((c) => (
          <li key={c.id}>
            <Link
              href={`/mentor/content/${c.id}`}
              className="flex flex-col gap-2.5 rounded-card border border-hairline bg-white p-4 no-underline"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="text-[16px] font-semibold text-ink">
                  {c.title}
                </span>
                <Status status={c.status} />
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <Chip>{CONTENT_CATEGORIES[c.category]}</Chip>
                <span className="text-[13.5px] text-ink-secondary">
                  {CONTENT_TYPES[c.type]} · {CONTENT_DIFFICULTIES[c.difficulty]}
                </span>
              </span>
              <span className="border-t border-(--rule) pt-2.5 text-[13px] text-ink-secondary">
                {c.templateSourceId ? "From template" : "Your own"} · updated{" "}
                {formatDay(c.updatedAt)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export function LibraryRows({
  rows,
  basePath,
}: {
  rows: ContentRecord[];
  basePath: string;
}) {
  return (
    <ul aria-label="Library">
      {rows.map((c, i) => (
        <li key={c.id} className={i > 0 ? "border-t border-(--rule)" : ""}>
          <Link
            href={`${basePath}/${c.id}`}
            className="flex items-center justify-between gap-4 py-4 no-underline hover:bg-(--tint-selected)"
          >
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[16px] font-semibold text-ink">
                {c.title}
              </span>
              <span className="text-[13.5px] text-ink-secondary">
                {CONTENT_TYPES[c.type]} · {CONTENT_DIFFICULTIES[c.difficulty]}
                {c.file ? ` · ${fileLabel(c.file)}` : ""}
                {c.description ? ` · ${c.description}` : ""}
              </span>
            </span>
            <Chip>{CONTENT_CATEGORIES[c.category]}</Chip>
          </Link>
        </li>
      ))}
    </ul>
  );
}
