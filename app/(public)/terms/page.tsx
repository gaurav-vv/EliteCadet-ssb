import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/public/legal-page";

export const metadata: Metadata = { title: "Terms of use" };

const ul = "flex list-disc flex-col gap-1 pl-5";

export default function TermsPage() {
  return (
    <LegalPage eyebrow="Terms" title="Terms of use" updated="[date of publication]">
      <p>These terms apply to everyone who uses EliteCadet, run by [legal entity name]. By creating an account you agree to them.</p>
      <LegalSection title="What the platform is">
        <p>
          EliteCadet helps you prepare for the Services Selection Board. It is not connected to the Indian Armed Forces or any selection board. Nothing on the platform —
          including mentor reviews, AI-generated feedback, readiness profiles or AI Mentor answers — is an official assessment, a score, or a prediction of selection.
        </p>
      </LegalSection>
      <LegalSection title="Your account">
        <ul className={ul}>
          <li>Give accurate details, including your date of birth, and keep your password private.</li>
          <li>If you are under 18, you need a parent&apos;s or guardian&apos;s consent, recorded by your academy, before you start.</li>
          <li>Your academy can manage your batch and access, and can pause your account.</li>
        </ul>
      </LegalSection>
      <LegalSection title="Fair use">
        <ul className={ul}>
          <li>Use the platform for your own preparation. Don&apos;t share accounts, copy the question banks or lessons elsewhere, or try to access other people&apos;s data.</li>
          <li>Be respectful in anything you write to mentors.</li>
          <li>AI features have daily limits so they stay available to everyone.</li>
        </ul>
      </LegalSection>
      <LegalSection title="AI-generated content">
        <p>
          AI feedback and AI Mentor answers can be wrong. Check important information against the approved lessons and with your mentor, who has the final word on any
          evaluation.
        </p>
      </LegalSection>
      <LegalSection title="Content">
        <p>Lessons, question banks and other platform content belong to [legal entity name] or its licensors. Your answers remain yours; you allow us to use them to run your preparation as described in the privacy notice.</p>
      </LegalSection>
      <LegalSection title="Changes and contact">
        <p>We will tell you about important changes to these terms. Questions: [email]. These terms are governed by the laws of India; courts at [city] have jurisdiction.</p>
      </LegalSection>
    </LegalPage>
  );
}
