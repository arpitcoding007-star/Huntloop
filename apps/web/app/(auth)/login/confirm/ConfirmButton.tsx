"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@huntloop/ui";

/** Inside the form, because `useFormStatus` only reports from there. */
export function ConfirmButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="lg" className="w-full" disabled={pending}>
      {pending ? "One moment…" : label}
    </Button>
  );
}
