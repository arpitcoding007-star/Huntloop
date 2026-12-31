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
 * Loop, in the middle of an empty assistant: hello, and what is running
 * (design/calm/mock/3). With `help`, the questions people ask about the page
 * instead. Settings → You → Loop still says how Loop appears: Hidden leaves
 * the words and takes the picture away.
 */
export function LoopGuide({ org, workspace, help, quiet }: { org: string; workspace: string; /** Show the page's help. */ help: boolean; /** A conversation is open: only what is running. */ quiet: boolean }) {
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

  /* The art is never the only signal. */
  const said = (
    <p role="status" className={eventful ? "c-sm font-semibold text-brand-text" : "sr-only"}>
      {status}
    </p>
  );

  if (help) {
    return (
      <section aria-label={`Help for ${guide.label}`} className="flex flex-col gap-3">
        <div>
          <h3 className="c-t3">{guide.label}</h3>
          <p className="c-body c-sec mt-1">{guide.about}</p>
        </div>
        <div className="c-list">
          {guide.faqs.map((f) => (
            <details key={f.q} className="group/faq">
              <summary className="c-li hl-focusable !min-h-[52px] cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-muted transition-transform group-open/faq:rotate-90 motion-reduce:transition-none" />
                {f.q}
              </summary>
              <p className="c-sm c-sec px-[18px] pb-3.5">{f.a}</p>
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
        {said}
      </section>
    );
  }
  if (quiet) return said;
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-2.5 text-center">
      {drawn && <LoopMascot action={req.action} outcome={req.outcome} taskId={req.taskId} dozing={req.dozing} size={112} framing="figure" direction="right" onComplete={settleLoop} className="block shrink-0" />}
      <h3 className="c-t2">What would help?</h3>
      <p className="c-body c-sec max-w-[26ch]">I can read everything in {workspace}. I can’t send anything without you.</p>
      {prefs.tips && <p className="c-sm c-sec max-w-[34ch]">{guide.about}</p>}
      {said}
    </section>
  );
}

const ROW =
  "c-li hl-focusable !min-h-[52px]";
