"use client";

import { useState } from "react";
import { Button, Field, Input, Select } from "@huntloop/ui";
import type { CompetitorOption } from "../../../../lib/data/competitors";

const LOSS_REASONS = [
  { value: "no_response", label: "They stopped responding" },
  { value: "chose_competitor", label: "Chose a competitor" },
  { value: "no_budget", label: "No budget" },
  { value: "timing", label: "Wrong time" },
  { value: "no_need", label: "No real need" },
  { value: "missing_capability", label: "Needed something we do not offer" },
  { value: "not_a_fit", label: "Not a fit after all" },
  { value: "wrong_contact", label: "Never reached the right person" },
  { value: "other", label: "Something else" },
];

/**
 * Why a deal was lost — asked at the moment it is lost, when the answer is
 * still remembered. Skippable, because a forced field gets "other".
 */
export function LostReason({
  competitors,
  pending,
  onCommit,
  onSkip,
  onCancel,
}: {
  competitors: CompetitorOption[];
  pending: boolean;
  onCommit: (why: { category: string | null; competitorId: string | null; reason: string }) => void;
  onSkip: () => void;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState("no_response");
  const [competitorId, setCompetitorId] = useState("");
  const [reason, setReason] = useState("");

  return (
    <div className="space-y-4">
      <Field label="Reason">
        {(field) => (
          <Select {...field} value={category} disabled={pending} onChange={(e) => setCategory(e.target.value)}>
            {LOSS_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {category === "chose_competitor" && competitors.length > 0 && (
        <Field label="To whom">
          {(field) => (
            <Select {...field} value={competitorId} disabled={pending} onChange={(e) => setCompetitorId(e.target.value)}>
              <option value="">Not sure</option>
              {competitors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <Field label={category === "missing_capability" ? "What did they need?" : "Detail (optional)"}>
        {(field) => (
          <Input {...field} value={reason} maxLength={1000} disabled={pending} onChange={(e) => setReason(e.target.value)} />
        )}
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="primary"
          disabled={pending}
          onClick={() => onCommit({ category, competitorId: competitorId || null, reason })}
        >
          {pending ? "Saving…" : "Mark lost"}
        </Button>
        <Button variant="ghost" disabled={pending} onClick={onSkip}>
          Skip
        </Button>
        <Button variant="ghost" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
