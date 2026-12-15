"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AssistantIcon, Button, FormMessage } from "@huntloop/ui";
import { challengeIcp, type BusinessForChallenge } from "@huntloop/db/icp-challenge";
import { IcpChallenges } from "../../settings/icp/IcpChallenges";
import { createDraftedProfileAction, draftProfileAction, type ProfileDraft } from "./actions";

/** "Who buys it", drafted from the saved brief: shown first, created on a click. */
export function DraftProfile({ org, business }: { org: string; business: BusinessForChallenge }) {
  const router = useRouter();
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = () =>
    start(async () => {
      setError(null);
      const res = await draftProfileAction(org);
      if (res.ok) setDraft(res.data);
      else setError(res.error);
    });

  const create = () =>
    start(async () => {
      if (!draft) return;
      const res = await createDraftedProfileAction(org, draft);
      if (res.ok) router.refresh();
      else setError(res.error);
    });

  return (
    <div className="space-y-3">
      {draft ? (
        <>
          <p className="text-ui font-medium text-fg">{draft.name}</p>
          <ProfileFacts {...draft} />
          <IcpChallenges org={org} challenges={challengeIcp({ ...draft, exampleCompanies: [], personas: null }, business)} />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={create} disabled={pending}>
              {pending ? "Creating…" : "Create this profile"}
            </Button>
            <Button variant="ghost" href={`/${org}/settings/icp`}>
              Write my own
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-ui text-fg-secondary">No customer profile in this project yet. Huntloop can draft one from the saved brief for you to check.</p>
          <Button variant="secondary" icon={AssistantIcon} onClick={run} disabled={pending}>
            {pending ? "Drafting…" : "Draft who buys it"}
          </Button>
        </>
      )}
      <FormMessage result={error ? { ok: false, error } : null} />
    </div>
  );
}

export function ProfileFacts(p: { segments: string[]; sizes: string[]; regions: string[]; triggers: string[]; exclusions?: string[]; roles?: string[] }) {
  const rows: [string, string[]][] = [
    ["Markets", p.segments],
    ["Size", p.sizes],
    ["Regions", p.regions],
    ["Buying signals", p.triggers],
    ["Roles", p.roles ?? []],
    ["Not a fit", p.exclusions ?? []],
  ];
  return (
    <dl className="mt-1 grid gap-x-4 gap-y-0.5 text-caption @2xl:grid-cols-[auto_1fr]">
      {rows
        .filter(([, v]) => v.length > 0)
        .map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-fg-muted">{k}</dt>
            <dd className="text-fg-secondary">{v.join(", ")}</dd>
          </div>
        ))}
    </dl>
  );
}
