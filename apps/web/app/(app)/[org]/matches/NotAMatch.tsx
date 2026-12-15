"use client";

import { useState, useTransition } from "react";
import { ConfirmButton } from "@huntloop/ui";
import { ThumbsDown } from "lucide-react";
import { disqualifyAction } from "../opportunities/[id]/activity-actions";

/** "Not a match": the opportunity page's own "Not a fit", one click from here. */
export function NotAMatch({ org, id, company }: { org: string; id: string; company: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <ConfirmButton
        icon={ThumbsDown}
        size="sm"
        label={`${company} is not a match`}
        confirmLabel="Not a match"
        pending={pending}
        onConfirm={() =>
          start(async () => {
            const res = await disqualifyAction(org, id, { category: "not_a_fit" });
            setError(res.ok ? null : res.error);
          })
        }
      />
      {error && (
        <p role="alert" className="text-caption text-danger">
          {error}
        </p>
      )}
    </>
  );
}
