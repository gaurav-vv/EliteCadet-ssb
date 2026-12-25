"use client";

import { useFormStatus } from "react-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

// The contest's Start button (audit item 9). It sits inside the server-rendered start form and
// shows "Starting…" while the form is sending, so a slow connection doesn't look like a dead tap
// (and a second tap can't send it again).
export function StartContestButton() {
  const { pending } = useFormStatus();
  return (
    <>
      <Button type="submit" size="primary" disabled={pending} aria-disabled={pending} className="w-fit">
        {pending ? "Starting…" : "Start the contest"}
        {!pending && <ArrowRight aria-hidden="true" size={16} />}
      </Button>
      <span role="status" className="sr-only">
        {pending ? "Starting the contest. Please wait." : ""}
      </span>
    </>
  );
}
