"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Button, ChoiceRow, FormMessage, Group, Modal } from "@huntloop/ui";
import type { ResearchDepth } from "@huntloop/db/depth";
import { trackLoop } from "../../../lib/loop/bus";
import { huntNowAction } from "./dashboard/actions";
import { getHuntPlanAction, type HuntPlan } from "./hunt-actions";
import { saveDepthAction } from "./sources/depth-actions";

/**
 * New hunt: who it looks for, where, and how closely, with what that costs
 * said before it is spent. It follows the workspace's own customer profile,
 * so what is shown here is a fact with a way to change it, not a second form.
 */
export function HuntSheet({ org, open, onClose }: { org: string; open: boolean; onClose: () => void }) {
  const [plan, setPlan] = useState<HuntPlan | null>(null);
  const [failed, setFailed] = useState(false);
  const [depth, setDepth] = useState<ResearchDepth | null>(null);
  const [result, setResult] = useState<{ ok: true; message?: string } | { ok: false; error: string } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!open) return;
    let live = true;
    setResult(null);
    setFailed(false);
    getHuntPlanAction(org)
      .then((p) => {
        if (!live) return;
        if (!p) return setFailed(true);
        setPlan(p);
        setDepth(p.current);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [open, org]);

  const go = () =>
    start(async () => {
      if (plan && depth && depth !== plan.current) {
        const saved = await saveDepthAction(org, { depth });
        if (!saved.ok) return setResult({ ok: false, error: saved.error });
      }
      const res = await trackLoop("discovering", huntNowAction(org), (r) => (r.ok ? "queued" : "error"));
      setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
    });
  const done = result?.ok === true;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New hunt"
      closeLabel={done ? "Close" : "Cancel"}
      action={
        done ? undefined : (
          <Button variant="primary" disabled={pending || !plan?.profile} onClick={go}>
            {pending ? "Starting…" : "Start"}
          </Button>
        )
      }
    >
      <FormMessage result={result} />
      {failed && <p className="c-body c-sec">This couldn’t be loaded. Close it and try again.</p>}
      {!plan && !failed && <div aria-busy="true" className="hl-skeleton h-72 rounded-callout" />}
      {plan && !plan.profile && (
        <p className="c-body">
          There is nobody to look for yet.{" "}
          <Link href={`/${org}/settings/icp`} onClick={onClose} className="font-semibold text-brand-text hover:underline">
            Say who buys it
          </Link>{" "}
          first.
        </p>
      )}
      {plan?.profile && (
        <>
          <div className="c-list">
            <div className="c-fld">
              <span className="c-l">Looking for</span>
              <span className="min-w-0 flex-1 px-2">{plan.profile.name}</span>
            </div>
            <div className="c-fld">
              <span className="c-l">Where</span>
              <span className="min-w-0 flex-1 px-2">{plan.profile.regions.length ? plan.profile.regions.join(", ") : "Anywhere"}</span>
            </div>
            <Link href={`/${org}/settings/icp`} onClick={onClose} className="c-li hl-focusable !min-h-[52px] text-brand-text">
              Change who it looks for
            </Link>
          </div>
          <Group title="How closely to look" note={`${plan.depths.find((d) => d.value === depth)?.cost ?? ""}${plan.canChange ? "" : " An owner or admin can change this."}`}>
            <div role="radiogroup" aria-label="How closely to look">
              {plan.depths.map((d) => (
                <ChoiceRow key={d.value} name="hunt-depth" value={d.value} label={d.label} hint={d.what} checked={depth === d.value} disabled={!plan.canChange || pending || done} onChange={() => setDepth(d.value)} />
              ))}
            </div>
          </Group>
          {/* Not a switch: the daily look is the engine's own, for every search. */}
          <div className="c-list">
            <div className="c-fld">
              <span className="min-w-0 flex-1">Repeats every day</span>
              <span className="c-sec">Always on</span>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}
