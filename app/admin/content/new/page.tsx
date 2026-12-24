import type { Metadata } from "next";
import { ContentForm } from "@/components/admin/content/content-form";
import { BackLink, PageTitle } from "@/components/admin/people/people-parts";

export const metadata: Metadata = { title: "Add content" };

export default function NewContentPage() {
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <BackLink href="/admin/content">Library</BackLink>
      <PageTitle
        eyebrow="Library"
        title="Add content"
        sub="It's saved as a draft. Publish it when it's ready for students or mentors."
      />
      <ContentForm />
    </div>
  );
}
