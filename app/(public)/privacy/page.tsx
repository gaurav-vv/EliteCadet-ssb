import type { Metadata } from "next";
import { LegalPage } from "@/components/public/legal-page";

export const metadata: Metadata = { title: "Privacy notice" };

const ul = "flex list-disc flex-col gap-1 pl-5";

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Privacy"
      title="How we use your information"
      updated="[date of publication]"
      intro={
        <p>
          EliteCadet is run by [legal entity name] (&quot;we&quot;), [registered
          address]. We are the data fiduciary for the information described here
          under India&apos;s Digital Personal Data Protection Act, 2023. Your
          academy also uses the platform to manage your preparation.
        </p>
      }
      other={{ href: "/terms", label: "terms of use" }}
      sections={[
        {
          title: "What we collect",
          body: (
            <>
              <ul className={ul}>
                <li>Account details: name, email, role, academy and batch.</li>
                <li>
                  Preparation details you choose to give: entry scheme, target
                  SSB date, preparation stage, language and daily study time.
                </li>
                <li>
                  Your practice: answers, tests, interview responses, lessons
                  completed, session attendance, and feedback from your mentors.
                </li>
                <li>Questions you ask the AI Mentor and its replies.</li>
                <li>
                  Basic technical data needed to keep you signed in and the
                  service secure.
                </li>
              </ul>
            </>
          ),
        },
        {
          title: "Why we use it",
          body: (
            <>
              <ul className={ul}>
                <li>
                  To run your preparation: practice, feedback, your roadmap and
                  your readiness profile.
                </li>
                <li>
                  So your mentors and your academy can guide you. Mentors see
                  your practice and reviews; your academy&apos;s admins see your
                  progress at a summary level.
                </li>
                <li>
                  To give AI-generated practice feedback and AI Mentor answers.
                  These are preparation guidance only — never an SSB result or a
                  prediction of selection.
                </li>
                <li>
                  To keep the platform secure and working, and to improve it.
                </li>
              </ul>
              <p>
                We don&apos;t sell your information, and we don&apos;t use it
                for advertising.
              </p>
            </>
          ),
        },
        {
          title: "AI processing",
          body: (
            <>
              <p>
                To write feedback, briefings and AI Mentor answers, we send the
                relevant text — your answer or question, the lessons it relates
                to, and a summary of your recent progress — to our AI provider,
                [AI provider legal name], which processes it on our behalf and
                does not use it to train its models under our agreement. We
                never send your email or contact details to the AI provider.
              </p>
            </>
          ),
        },
        {
          title: "Who else processes it",
          body: (
            <>
              <ul className={ul}>
                <li>
                  [Database and authentication provider], which hosts the
                  platform&apos;s data in [region].
                </li>
                <li>[Web hosting provider], which serves the website.</li>
                <li>
                  [AI provider legal name], for AI feedback and the AI Mentor,
                  as described above.
                </li>
                <li>[Email provider], to send account emails.</li>
              </ul>
            </>
          ),
        },
        {
          title: "How long we keep it",
          body: (
            <>
              <ul className={ul}>
                <li>
                  AI Mentor conversations: 180 days after your last message, or
                  until you delete them. You can delete a conversation at any
                  time.
                </li>
                <li>
                  Copies of text sent for AI processing: emptied after 30 days.
                </li>
                <li>
                  Your account and preparation record: while your account is
                  active, then [retention period] after it is closed, unless the
                  law requires longer.
                </li>
              </ul>
            </>
          ),
        },
        {
          title: "Your rights",
          body: (
            <>
              <p>
                You can ask to access, correct or erase your information,
                withdraw consent, or nominate someone to act for you. Contact
                our Grievance Officer, [name], at [email]. We reply within
                [number] days. If you are not satisfied, you can complain to the
                Data Protection Board of India.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
