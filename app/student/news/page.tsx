import type { Metadata } from "next";
import { StudentNews } from "@/components/student/learn/student-news";
import type { NewsBrowserParams } from "@/components/student/news-browser";

export const metadata: Metadata = { title: "News" };

// All official news for students: categories, search and "Load more", all
// rendered on the server from the cached feed (lib/api/news.ts). Every item
// opens in the in-app reader.
export default async function StudentNewsListPage({ searchParams }: { searchParams: Promise<NewsBrowserParams> }) {
  // Called directly (an async server component), so the page resolves to plain JSX.
  return StudentNews({ params: await searchParams });
}
