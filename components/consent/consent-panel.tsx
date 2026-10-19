"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/academy/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { correctDateOfBirthAction, recordConsentAction, withdrawConsentAction } from "@/lib/actions/consent";
import { CONSENT_METHODS, RELATIONSHIPS, type StudentConsentRecord } from "@/types/consent";

type Result = { ok: boolean; error?: { message: string } };
const select = "min-h-11 rounded-control border border-hairline bg-transparent px-3 text-sm text-ink";

// Academy Admin: record the signed guardian consent for an under-18 student,
// withdraw it, or correct a date of birth. Every change is audited.
export function ConsentPanel({ studentId, record, formattedDob }: { studentId: string; record: StudentConsentRecord; formattedDob: string | null }) {
  const router = useRouter();
  const [mode, setMode] = useState<"none" | "record" | "withdraw" | "dob">(record.status === "needs_consent" ? "record" : "none");
  const [v, setV] = useState({ guardianName: "", relationship: "mother", method: "signed_paper_form", reason: "", dob: record.dateOfBirth ?? "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function run(fn: () => Promise<Result>, done: string) {
    setPending(true);
    setMsg(null);
    try {
      const r = await fn();
      if (!r.ok) return setMsg({ ok: false, text: r.error?.message ?? "That didn't work. Please try again." });
      setMsg({ ok: true, text: done });
      setMode("none");
      router.refresh();
    } catch {
      setMsg({ ok: false, text: "We couldn't reach the server. Check your connection and try again." });
    } finally {
      setPending(false);
    }
  }

  const badge =
    record.status === "ok" ? (
      <StatusBadge label={record.minor ? "Guardian consent recorded" : "Adult — no guardian needed"} tone="success" />
    ) : record.status === "needs_consent" ? (
      <StatusBadge label={record.withdrawnAt ? "Consent withdrawn — paused" : "Consent needed — paused"} tone="warning" />
    ) : (
      <StatusBadge label="Date of birth not given yet" tone="neutral" />
    );

  return (
    <section aria-labelledby="consent-heading" className="glass-regular flex flex-col gap-4 rounded-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="consent-heading" className="text-[18px] font-semibold text-ink">Guardian consent</h2>
        {badge}
      </div>
      <ul className="flex flex-col gap-1 text-sm text-ink">
        <li>Date of birth: {formattedDob ?? <span className="text-ink-secondary">not given yet — the student is asked when they sign in</span>}</li>
        {record.recordedAt && record.guardianName && (
          <li>
            Consent from {record.guardianName} ({record.relationship ? RELATIONSHIPS[record.relationship] : "guardian"}), {record.method ? CONSENT_METHODS[record.method].toLowerCase() : "signed form"}
          </li>
        )}
        {record.withdrawnAt && <li className="text-ink-secondary">Withdrawn: {record.withdrawnReason}</li>}
      </ul>
      {record.status === "needs_consent" && <p className="text-[13px] text-ink-secondary">Until you record a parent&apos;s or guardian&apos;s signed consent, this student can sign in but can&apos;t practise or use AI features. Keep the signed form with your records.</p>}

      {mode === "record" && (
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="g-name">Guardian&apos;s full name</Label>
              <Input id="g-name" value={v.guardianName} onChange={(e) => setV((s) => ({ ...s, guardianName: e.target.value }))} className="min-h-11" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="g-rel">Relationship</Label>
              <select id="g-rel" className={select} value={v.relationship} onChange={(e) => setV((s) => ({ ...s, relationship: e.target.value }))}>
                {Object.entries(RELATIONSHIPS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="g-method">Consent given by</Label>
              <select id="g-method" className={select} value={v.method} onChange={(e) => setV((s) => ({ ...s, method: e.target.value }))}>
                {Object.entries(CONSENT_METHODS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <Button type="button" className="min-h-11 w-fit" disabled={pending || v.guardianName.trim().length < 2} onClick={() => void run(() => recordConsentAction(studentId, v), "Consent recorded. The student can start now.")}>
            Record signed consent
          </Button>
        </div>
      )}
      {mode === "withdraw" && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="w-reason">Reason for withdrawing</Label>
          <Textarea id="w-reason" rows={2} value={v.reason} onChange={(e) => setV((s) => ({ ...s, reason: e.target.value }))} />
          <Button type="button" variant="outline" className="min-h-11 w-fit" disabled={pending || v.reason.trim().length < 3} onClick={() => void run(() => withdrawConsentAction(studentId, v.reason), "Consent withdrawn. The student is paused.")}>
            Withdraw consent
          </Button>
        </div>
      )}
      {mode === "dob" && (
        <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="c-dob">Correct date of birth</Label>
            <Input id="c-dob" type="date" value={v.dob} onChange={(e) => setV((s) => ({ ...s, dob: e.target.value }))} className="min-h-11" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="c-reason">Reason</Label>
            <Input id="c-reason" value={v.reason} onChange={(e) => setV((s) => ({ ...s, reason: e.target.value }))} className="min-h-11" />
          </div>
          <Button type="button" variant="outline" className="min-h-11 w-fit" disabled={pending || !v.dob || v.reason.trim().length < 3} onClick={() => void run(() => correctDateOfBirthAction(studentId, v.dob, v.reason), "Date of birth corrected.")}>
            Save correction
          </Button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {record.status === "ok" && record.minor && mode !== "withdraw" && (
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setMode("withdraw")}>
            Withdraw consent
          </Button>
        )}
        {record.status === "needs_consent" && mode !== "record" && (
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setMode("record")}>
            Record consent
          </Button>
        )}
        {mode !== "dob" && (
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setMode("dob")}>
            Correct date of birth
          </Button>
        )}
      </div>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-[13px] text-ink" : "text-[13px] text-(--academy-danger-text)"}>
          {msg.text}
        </p>
      )}
    </section>
  );
}
