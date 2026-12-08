"use client";

import { useEffect, useRef, useState } from "react";
import { AssistantIcon } from "@huntloop/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Mail, Settings2, X } from "lucide-react";
import { guideFor } from "../../../../lib/companion/pages";
import { useCompanionPrefs, type Corner } from "../../../../lib/companion/prefs";
import { ACTIVITIES, HOP, IDLE, STAGE_H, STAGE_W, paint, type Frame } from "../../../../lib/companion/sprites";

/**
 * The Huntloop companion: a small pixel-art character in a corner of the page
 * that does something fitting for the page it is on, and opens help when
 * clicked.
 *
 * Where it sits: inside the content column, not the window, so it can never
 * cover the sidebar, the top bar or the assistant panel — when the panel
 * opens, the column narrows and the companion moves with it. It steps aside
 * while the page scrolls, can be dragged to any corner or tucked into a tab,
 * and is turned off, switched or stilled from Settings → You.
 *
 * Cost: one 24 × 16 canvas repainted a few times a second, only while the tab
 * is visible, and not at all when the person or their device asks for still.
 */

const ACTIVE_MS = 6000;
const REST_MS = 12000;
const ACTIVE_STEP = 200;
const REST_STEP = 450;

const POSITION: Record<Corner, string> = {
  "bottom-right": "right-5 bottom-4",
  "bottom-left": "left-4 bottom-4",
  "top-right": "right-5 top-4",
  "top-left": "left-4 top-4",
};

export function Companion({ org, onAsk }: { org: string; onAsk: () => void }) {
  const pathname = usePathname();
  const [prefs, setPrefs] = useCompanionPrefs();
  const guide = guideFor(pathname);
  const activity = ACTIVITIES[guide.activity];

  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [tip, setTip] = useState(false);
  const [scrolling, setScrolling] = useState(false);
  const [hop, setHop] = useState(0);
  const [deviceStill, setDeviceStill] = useState(false);

  /* The device's own reduced-motion setting counts as "reduced". */
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setDeviceStill(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  const motion = prefs?.motion === "full" && deviceStill ? "reduced" : (prefs?.motion ?? "still");
  const variant = prefs?.variant ?? "male";
  const visible = Boolean(prefs?.on) && !prefs?.tucked;

  /* The animation: the page's activity, then a rest, then again. */
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !visible) return;
    const draw = (f: Frame) => paint(ctx, f, variant);

    if (motion === "still") {
      draw(activity.frames[0]!);
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    let phase: "hop" | "active" | "rest" = hop ? "hop" : "active";
    let i = 0;
    let phaseStart = performance.now();

    const tick = () => {
      if (document.hidden) {
        timer = setTimeout(tick, 1000);
        return;
      }
      const now = performance.now();
      if (phase === "hop") {
        draw(HOP[i]!);
        i++;
        if (i >= HOP.length) [phase, i, phaseStart] = ["active", 0, now];
        timer = setTimeout(tick, 120);
        return;
      }
      if (phase === "active") {
        draw(activity.frames[i % activity.frames.length]!);
        i++;
        const cycleDone = i % activity.frames.length === 0;
        /* Reduced: one pass on arrival, then it holds still. */
        if (motion === "reduced" && cycleDone) {
          draw(activity.frames[0]!);
          return;
        }
        if (now - phaseStart > ACTIVE_MS && cycleDone) [phase, i, phaseStart] = ["rest", 0, now];
        timer = setTimeout(tick, ACTIVE_STEP);
        return;
      }
      draw(IDLE[i % IDLE.length]!);
      i++;
      if (now - phaseStart > REST_MS) [phase, i, phaseStart] = ["active", 0, now];
      timer = setTimeout(tick, REST_STEP);
    };
    tick();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [activity, variant, motion, visible, hop]);

  /* Out of the way while the page scrolls; back once it settles. */
  useEffect(() => {
    const main = document.getElementById("main");
    if (!main) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      setScrolling(true);
      /* The tip is over the page; reading on means it has been seen. */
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
    if (!prefs?.on || prefs.tucked || !prefs.tips) return;
    const key = `hl:companion-tip:${guide.label}`;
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
  }, [pathname, prefs?.on, prefs?.tucked, prefs?.tips, guide.label]);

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
      setHop((h) => h + 1);
      return;
    }
    const box = root.current?.parentElement?.getBoundingClientRect();
    if (!box) return;
    const right = e.clientX > box.left + box.width / 2;
    const bottom = e.clientY > box.top + box.height / 2;
    setPrefs({ corner: `${bottom ? "bottom" : "top"}-${right ? "right" : "left"}` as Corner });
  };

  if (!prefs?.on) return null;

  const corner = prefs.corner;
  const onRight = corner.endsWith("right");
  const onTop = corner.startsWith("top");
  const contactHref =
    process.env.NEXT_PUBLIC_SUPPORT_URL ?? process.env.NEXT_PUBLIC_FEEDBACK_URL ?? process.env.NEXT_PUBLIC_HELP_URL;
  const helpHref = process.env.NEXT_PUBLIC_HELP_URL;

  if (prefs.tucked) {
    return (
      <button
        type="button"
        onClick={() => setPrefs({ tucked: false })}
        title="Bring back the companion"
        aria-label="Bring back the Huntloop companion"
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
      {tip && !open && (
        <div
          role="status"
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
          <header className="flex items-start gap-2 border-b border-line-subtle px-4 py-3">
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
              <section aria-label="Common questions" className="px-4 pt-3 pb-1">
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

          <div className="space-y-1 border-t border-line-subtle p-2">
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
            <div className="flex items-center gap-1 pt-1">
              <Link href={`/${org}/settings/you#companion`} onClick={() => setOpen(false)} className={`${ROW} flex-1 text-fg-muted`}>
                <Settings2 aria-hidden className="size-4" />
                <span className="whitespace-nowrap">Companion settings</span>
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
        aria-label={`Huntloop companion, ${activity.doing}. Open help for this page.`}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Help for this page — drag to move"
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
        <canvas
          ref={canvas}
          width={STAGE_W}
          height={STAGE_H}
          aria-hidden
          className="block h-8 w-12 sm:h-12 sm:w-18 [image-rendering:pixelated]"
          /* Faces into the page: the art faces right, so it turns round on the right. */
          style={onRight ? { transform: "scaleX(-1)" } : undefined}
        />
      </button>
    </div>
  );
}

const ICON =
  "hl-focusable flex size-7 shrink-0 items-center justify-center rounded-tile text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:bg-hover hover:text-fg";
const ROW =
  "hl-focusable flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-ui text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:bg-hover hover:text-fg";
