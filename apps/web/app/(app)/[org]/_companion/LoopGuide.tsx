"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Mail, Pause, Play, Settings2 } from "lucide-react";
import { LoopMascot } from "../../../_components/loop/LoopMascot";
import { guideFor } from "../../../../lib/loop/pages";
import { pullLoopPrefs, useLoopPrefs } from "../../../../lib/loop/prefs";
import { clearLoopOutcomes, settleLoop, sleepLoop, useLoopMachine, wakeLoop } from "../../../../lib/loop/bus";
import { isEventful, request } from "../../../../lib/loop/machine";
import { loopStatus } from "../../../../lib/loop/status";

/** Whether work the person started is running, and how to say it: the dot on the assistant's button. */
export function useLoopStatus(): { busy: boolean; text: string } {
  const machine = useLoopMachine();
  return { busy: machine.tasks.length > 0, text: loopStatus(machine) };
}

/** Quiet this long and Loop dozes. Only while the tab is visible. */
const DOZE_MS = 3 * 60_000;

/**
 * Loop, at the top of the assistant: what is running, what this page is for,
 * and the questions people ask about it (design/calm/PLAN.md; it used to sit
 * in the corner of every page). Settings → You → Loop still says how Loop
 * appears: Hidden leaves the help and takes the picture away.
 */
export function LoopGuide({ org }: { org: string }) {
  const pathname = usePathname();
  const guide = guideFor(pathname);
  const [prefs, setPrefs] = useLoopPrefs();
  const machine = useLoopMachine();
  const req = request(machine);
  const status = loopStatus(machine);

  /* The account's copy of the settings, once per load. */
  useEffect(() => {
    void pullLoopPrefs();
  }, []);
  /* A new page: outcomes still waiting belong to the page that left. */
  useEffect(() => {
    clearLoopOutcomes();
  }, [pathname]);
  /* Doze after a long quiet; wake on the person's return. Off while paused or static, where nothing moves anyway. */
  const moving = prefs?.mode === "full" || prefs?.mode === "reduced";
  useEffect(() => {
    if (!moving) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      if (t) clearTimeout(t);
      if (!document.hidden) t = setTimeout(sleepLoop, DOZE_MS);
    };
    const back = () => {
      wakeLoop();
      arm();
    };
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    for (const e of events) window.addEventListener(e, back, { passive: true });
    document.addEventListener("visibilitychange", arm);
    arm();
    return () => {
      if (t) clearTimeout(t);
      for (const e of events) window.removeEventListener(e, back);
      document.removeEventListener("visibilitychange", arm);
    };
  }, [moving]);

  if (!prefs) return null;
  const eventful = isEventful(machine);
  const drawn = prefs.mode !== "hidden" && (prefs.presence === "always" || eventful);
  const paused = prefs.mode === "paused";
  const helpHref = process.env.NEXT_PUBLIC_HELP_URL;
  const contactHref = process.env.NEXT_PUBLIC_SUPPORT_URL ?? process.env.NEXT_PUBLIC_FEEDBACK_URL ?? helpHref;
  const togglePause = () =>
    setPrefs(paused ? { mode: prefs.resume } : { mode: "paused", resume: prefs.mode === "hidden" ? "full" : (prefs.mode as typeof prefs.resume) });

  return (
    <section aria-label={`Help for ${guide.label}`} className="pb-5">
      <div className="flex items-center gap-4">
        {drawn && (
          <LoopMascot action={req.action} outcome={req.outcome} taskId={req.taskId} dozing={req.dozing} size={96} direction="right" onComplete={settleLoop} className="-ml-2 block shrink-0" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-ui font-semibold text-fg">{guide.label}</p>
          {prefs.tips && <p className="mt-0.5 text-ui leading-[1.45] text-fg-secondary">{guide.about}</p>}
          {/* The art is never the only signal. */}
          <p role="status" className={eventful ? "mt-1 text-caption font-medium text-brand-text" : "sr-only"}>
            {status}
          </p>
        </div>
      </div>
      <details className="group/help mt-3">
        <summary className="hl-focusable flex min-h-10 cursor-pointer list-none items-center gap-1.5 rounded-control text-ui font-medium text-brand-text [&::-webkit-details-marker]:hidden">
          <ChevronRight aria-hidden className="size-4 shrink-0 transition-transform group-open/help:rotate-90 motion-reduce:transition-none" />
          Help with this page
        </summary>
        <div className="mt-1 rounded-callout bg-(--hl-btn-neutral) p-2">
          {guide.faqs.map((f) => (
            <details key={f.q} className="group/faq px-2 py-1.5">
              <summary className="hl-focusable flex min-h-8 cursor-pointer list-none items-center gap-1.5 rounded-sm text-ui font-medium text-fg [&::-webkit-details-marker]:hidden">
                <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-muted transition-transform group-open/faq:rotate-90 motion-reduce:transition-none" />
                {f.q}
              </summary>
              <p className="mt-1 pl-5 text-ui leading-[1.45] text-fg-secondary">{f.a}</p>
            </details>
          ))}
          {contactHref && (
            <a href={contactHref} target="_blank" rel="noreferrer" className={ROW}>
              <Mail aria-hidden className="size-4 text-fg-muted" /> Contact us
            </a>
          )}
          {helpHref && helpHref !== contactHref && (
            <a href={helpHref} target="_blank" rel="noreferrer" className={ROW}>
              <ChevronRight aria-hidden className="size-4 text-fg-muted" /> Help & docs
            </a>
          )}
          {prefs.mode !== "hidden" && (
            <button type="button" onClick={togglePause} className={ROW}>
              {paused ? <Play aria-hidden className="size-4 text-fg-muted" /> : <Pause aria-hidden className="size-4 text-fg-muted" />}
              {paused ? "Resume Loop" : "Pause Loop"}
            </button>
          )}
          <Link href={`/${org}/settings/you#loop`} className={ROW}>
            <Settings2 aria-hidden className="size-4 text-fg-muted" /> Loop settings
          </Link>
        </div>
      </details>
    </section>
  );
}

const ROW =
  "hl-focusable flex min-h-10 w-full items-center gap-2 rounded-control px-2 text-left text-ui font-medium text-fg transition-colors duration-(--hl-duration-fast) hover:bg-hover";
