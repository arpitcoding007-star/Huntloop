"use client";

import { useEffect, useRef, useState } from "react";
import { AssistantIcon } from "@huntloop/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Mail, Pause, Play, Settings2, X } from "lucide-react";
import { LoopMascot } from "../../../_components/loop/LoopMascot";
import { guideFor } from "../../../../lib/loop/pages";
import { pullLoopPrefs, useLoopPrefs, type Corner } from "../../../../lib/loop/prefs";
import { clearLoopOutcomes, settleLoop, sleepLoop, useLoopMachine, wakeLoop } from "../../../../lib/loop/bus";
import { isEventful, request } from "../../../../lib/loop/machine";
import { loopStatus } from "../../../../lib/loop/status";

/**
 * Loop in the corner of every workspace page: shows the work the person
 * started while it runs and how it ended, rests otherwise, dozes after a long
 * quiet and wakes when they come back. Click for help with the page.
 *
 * Where it sits: inside the content column, so it never covers the sidebar,
 * the top bar or the assistant panel. It steps aside while the page scrolls,
 * can be dragged to any corner or tucked into a tab, and Settings → You → Loop
 * sets how it appears. Hidden means not rendered: no space, no timers, no
 * listeners.
 */

/** Quiet this long and Loop dozes. Only while the tab is visible. */
const DOZE_MS = 3 * 60_000;

const POSITION: Record<Corner, string> = {
  "bottom-right": "right-3 bottom-2",
  "bottom-left": "left-3 bottom-2",
  "top-right": "right-3 top-2",
  "top-left": "left-3 top-2",
};

export function Companion({ org, onAsk }: { org: string; onAsk: () => void }) {
  const [prefs, setPrefs] = useLoopPrefs();
  if (!prefs || prefs.mode === "hidden") return null;
  return <LoopCorner org={org} onAsk={onAsk} prefs={prefs} setPrefs={setPrefs} />;
}

type Prefs = NonNullable<ReturnType<typeof useLoopPrefs>[0]>;

function LoopCorner({
  org,
  onAsk,
  prefs,
  setPrefs,
}: {
  org: string;
  onAsk: () => void;
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
}) {
  const pathname = usePathname();
  const guide = guideFor(pathname);
  const machine = useLoopMachine();
  const req = request(machine);
  const status = loopStatus(machine);

  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [tip, setTip] = useState(false);
  const [scrolling, setScrolling] = useState(false);

  /* The account's copy of the settings, once per load. */
  useEffect(() => {
    void pullLoopPrefs();
  }, []);

  /* A new page: outcomes still waiting belong to the page that left. */
  useEffect(() => {
    clearLoopOutcomes();
  }, [pathname]);

  /* Doze after a long quiet; wake on the person's return. Off while paused or static, where nothing moves anyway. */
  const moving = prefs.mode === "full" || prefs.mode === "reduced";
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

  /* Out of the way while the page scrolls; back once it settles. */
  useEffect(() => {
    const main = document.getElementById("main");
    if (!main) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      setScrolling(true);
      setTip(false);
      if (t) clearTimeout(t);
      t = setTimeout(() => setScrolling(false), 900);
    };
    main.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      main.removeEventListener("scroll", onScroll);
      if (t) clearTimeout(t);
    };
  }, []);

  /* A new page closes help, and shows its one-line tip once per session. */
  useEffect(() => {
    setOpen(false);
    setTip(false);
    if (prefs.tucked || !prefs.tips) return;
    const key = `hl:loop-tip:${guide.label}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      return;
    }
    const show = setTimeout(() => setTip(true), 1500);
    const hide = setTimeout(() => setTip(false), 7500);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [pathname, prefs.tucked, prefs.tips, guide.label]);

  /* Escape and a click elsewhere close help. */
  useEffect(() => {
    if (!open && !tip) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setTip(false);
      }
    };
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open, tip]);

  /* Dragging: release over any quarter of the column and it settles in that corner. */
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) d.moved = true;
  };
  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) {
      setTip(false);
      setOpen((o) => !o);
      return;
    }
    const box = root.current?.parentElement?.getBoundingClientRect();
    if (!box) return;
    const right = e.clientX > box.left + box.width / 2;
    const bottom = e.clientY > box.top + box.height / 2;
    setPrefs({ corner: `${bottom ? "bottom" : "top"}-${right ? "right" : "left"}` as Corner });
  };

  /* "Only when something is happening": nothing in the corner while all is quiet. */
  if (prefs.presence === "contextual" && !isEventful(machine) && !open) return null;

  const corner = prefs.corner;
  const onRight = corner.endsWith("right");
  const onTop = corner.startsWith("top");
  const contactHref =
    process.env.NEXT_PUBLIC_SUPPORT_URL ?? process.env.NEXT_PUBLIC_FEEDBACK_URL ?? process.env.NEXT_PUBLIC_HELP_URL;
  const helpHref = process.env.NEXT_PUBLIC_HELP_URL;
  const paused = prefs.mode === "paused";
  const togglePause = () =>
    paused ? setPrefs({ mode: prefs.resume }) : setPrefs({ mode: "paused", resume: prefs.mode === "paused" ? prefs.resume : (prefs.mode as Prefs["resume"]) });

  if (prefs.tucked) {
    return (
      <button
        type="button"
        onClick={() => setPrefs({ tucked: false })}
        title="Bring Loop back"
        aria-label="Bring Loop back"
        className={[
          "hl-focusable absolute z-(--hl-z-sticky) flex h-8 w-4 items-center justify-center border border-line-subtle bg-surface text-fg-muted shadow-sm hover:text-fg print:hidden",
          onTop ? "top-4" : "bottom-4",
          onRight ? "right-0 rounded-l-md border-r-0" : "left-0 rounded-r-md border-l-0",
        ].join(" ")}
      >
        <span aria-hidden className="size-1.5 rounded-full bg-brand" />
      </button>
    );
  }

  const bubbleSide = [onTop ? "top-full mt-2" : "bottom-full mb-2", onRight ? "right-0" : "left-0"].join(" ");

  return (
    <div
      ref={root}
      className={[
        "absolute z-(--hl-z-sticky) print:hidden",
        POSITION[corner],
        "transition-opacity duration-(--hl-duration-base) motion-reduce:transition-none",
        scrolling && !open ? "pointer-events-none opacity-0" : "opacity-100",
      ].join(" ")}
    >
      {/* What Loop is showing, for people who can't see it: the art is never the only signal. */}
      <p role="status" className="sr-only">
        {status}
      </p>

      {tip && !open && (
        <div
          role="note"
          className={["absolute w-56 rounded-md border border-line bg-surface px-3 py-2 text-caption text-fg-secondary shadow-md", bubbleSide].join(" ")}
        >
          {guide.about}
        </div>
      )}

      {open && (
        <div
          role="dialog"
          aria-label={`Help for ${guide.label}`}
          className={[
            "absolute flex max-h-[min(32rem,70dvh)] w-80 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-lg",
            bubbleSide,
          ].join(" ")}
        >
          <header className="flex items-start gap-2 px-4 pt-3 pb-2">
            <div className="min-w-0 flex-1">
              <p className="text-ui font-semibold text-fg">{guide.label}</p>
              <p className="mt-0.5 text-caption text-fg-muted">{guide.about}</p>
            </div>
            <button type="button" aria-label="Close help" onClick={() => setOpen(false)} className={ICON}>
              <X className="size-4" />
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {guide.faqs.length > 0 && (
              <section aria-label="Common questions" className="px-4 pt-1 pb-1">
                <h2 className="text-micro font-medium tracking-wide text-fg-muted uppercase">Common questions</h2>
                <ul className="mt-1">
                  {guide.faqs.map((f) => (
                    <li key={f.q}>
                      <details className="group py-2">
                        <summary className="hl-focusable flex cursor-pointer list-none items-center gap-1.5 rounded-sm text-ui text-fg [&::-webkit-details-marker]:hidden">
                          <ChevronRight aria-hidden className="size-3.5 shrink-0 text-fg-muted transition-transform group-open:rotate-90 motion-reduce:transition-none" />
                          {f.q}
                        </summary>
                        <p className="mt-1 pl-5 text-caption text-fg-secondary">{f.a}</p>
                      </details>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <div className="space-y-1 p-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onAsk();
              }}
              className={ROW}
            >
              <AssistantIcon aria-hidden className="size-4 text-ai-text" />
              <span className="flex-1">Ask the assistant</span>
              <kbd className="text-micro text-fg-muted">⌘J</kbd>
            </button>
            {contactHref && (
              <a href={contactHref} target="_blank" rel="noreferrer" className={ROW}>
                <Mail aria-hidden className="size-4 text-fg-muted" />
                <span className="flex-1">Contact us</span>
              </a>
            )}
            {helpHref && helpHref !== contactHref && (
              <a href={helpHref} target="_blank" rel="noreferrer" className={ROW}>
                <ChevronRight aria-hidden className="size-4 text-fg-muted" />
                <span className="flex-1">Help & docs</span>
              </a>
            )}
            <button type="button" onClick={togglePause} className={ROW}>
              {paused ? <Play aria-hidden className="size-4 text-fg-muted" /> : <Pause aria-hidden className="size-4 text-fg-muted" />}
              <span className="flex-1">{paused ? "Resume Loop" : "Pause Loop"}</span>
            </button>
            <div className="flex items-center gap-1 pt-1">
              <Link href={`/${org}/settings/you#loop`} onClick={() => setOpen(false)} className={`${ROW} flex-1 text-fg-muted`}>
                <Settings2 aria-hidden className="size-4" />
                <span className="whitespace-nowrap">Loop settings</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setPrefs({ tucked: true });
                }}
                className={`${ROW} w-auto shrink-0 whitespace-nowrap text-fg-muted`}
              >
                Tuck away
              </button>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        aria-label={`Loop: ${status}. Open help for this page.`}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={paused ? "Loop is paused — click for help or to resume" : "Help for this page — drag to move"}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setTip(false);
            setOpen((o) => !o);
          }
        }}
        className="hl-focusable block touch-none rounded-md select-none"
      >
        <LoopMascot
          action={req.action}
          outcome={req.outcome}
          taskId={req.taskId}
          dozing={req.dozing}
          size={96}
          /* Faces into the page: the art faces right, so it turns round on the right. */
          direction={onRight ? "left" : "right"}
          onComplete={settleLoop}
          className="block"
        />
      </button>
    </div>
  );
}

const ICON =
  "hl-focusable flex size-7 shrink-0 items-center justify-center rounded-tile text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:bg-hover hover:text-fg";
const ROW =
  "hl-focusable flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-ui text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:bg-hover hover:text-fg";
