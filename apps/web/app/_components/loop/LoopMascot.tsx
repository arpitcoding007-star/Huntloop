"use client";

import React, { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { LOOP_CLIPS, LOOP_STAGE, type LoopClip } from "../../../lib/loop/manifest.generated";
import { FRAMES, clampSpeed, crispScale, effectiveMotion, sheetUrl, type Framing, type MotionLevel } from "../../../lib/loop/player";
import { useDeviceReducedMotion, useLoopPrefs, type Corner } from "../../../lib/loop/prefs";
import { clipMs, plan, stillClip, stillOf, type LoopAction, type LoopOutcome, type LoopRequest, type Segment } from "../../../lib/loop/sequence";

/**
 * Loop, Huntloop's pixel detective. Every Loop on every surface is this
 * component, so motion, preferences and pausing behave the same everywhere.
 *
 * Give it what the app is doing — an `action`, and later the `outcome` the
 * app received — and it plays start → pending loop → the finish for that
 * outcome → rest. It never reaches an outcome clip on its own.
 *
 * How it draws: one strip per clip (`/loop/<clip>.png`, fetched the first
 * time that clip plays), stepped by `background-position` from one timer per
 * instance: no canvas, no animation library, no React render per frame. The
 * timer stops off screen, in a background tab, when paused or static, and
 * Loop is not rendered at all when hidden.
 */

export interface LoopMascotProps {
  action?: LoopAction;
  outcome?: LoopOutcome;
  /** Which piece of work this is about: outcomes for other work are ignored. */
  taskId?: string;
  dozing?: boolean;
  /** Width in CSS pixels. Snaps to half-pixel steps to stay crisp. */
  size?: number;
  framing?: Framing;
  /** 1 is normal; 0.25–3. */
  speed?: number;
  /** The art faces right. */
  direction?: "left" | "right";
  /** "auto" follows Settings → You and the device's reduced-motion setting. */
  motion?: MotionLevel | "auto";
  visible?: boolean;
  /** When false, ignores Settings → You (the dev preview, the public site). */
  respectPrefs?: boolean;
  /** Spoken name. Without it Loop is decoration and hidden from screen readers. */
  label?: string;
  /** A click or Enter waves hello. */
  interactive?: boolean;
  /** An outcome or reaction finished playing and Loop is back at rest. */
  onComplete?: (request: LoopRequest) => void;
  /** Each frame shown, for the dev preview's frame readout. */
  onFrame?: (clip: LoopClip, frame: number) => void;
  /** Dev preview: hold on this frame of the current clip. */
  stepTo?: number;
  placement?: "inline" | Corner;
  className?: string;
  style?: CSSProperties;
}

const PLACE: Record<Corner, CSSProperties> = {
  "bottom-right": { position: "absolute", right: 0, bottom: 0 },
  "bottom-left": { position: "absolute", left: 0, bottom: 0 },
  "top-right": { position: "absolute", right: 0, top: 0 },
  "top-left": { position: "absolute", left: 0, top: 0 },
};

/** Segments as Reduced plays them: pending loops and rest become stills, setups are skipped. */
function reduce(segs: Segment[]): Segment[] {
  return segs.filter((s) => s.loop || !/Start$|^walkStart$/.test(s.clip) || s.reverse);
}

export function LoopMascot({
  action = "idle",
  outcome,
  taskId,
  dozing,
  size = 96,
  framing = "stage",
  speed = 1,
  direction = "right",
  motion = "auto",
  visible = true,
  respectPrefs = true,
  label,
  interactive = false,
  onComplete,
  onFrame,
  stepTo,
  placement = "inline",
  className,
  style,
}: LoopMascotProps) {
  const ref = useRef<HTMLElement>(null);
  const [prefs] = useLoopPrefs();
  const deviceReduce = useDeviceReducedMotion();
  const [poke, setPoke] = useState(0);

  const ready = !respectPrefs || prefs !== null;
  const hidden = !visible || (respectPrefs && prefs?.mode === "hidden");
  const chosen: MotionLevel =
    motion !== "auto" ? motion : respectPrefs && prefs && prefs.mode !== "hidden" ? prefs.mode : "full";
  const level = effectiveMotion(chosen, deviceReduce);
  const k = clampSpeed(speed);

  /* A wave on click, only while resting. */
  const req: LoopRequest = useMemo(
    () => (poke && action === "idle" ? { action: "welcome", taskId: `poke${poke}` } : { action, outcome, taskId, dozing }),
    [action, outcome, taskId, dozing, poke],
  );

  const cb = useRef({ onComplete, onFrame });
  useEffect(() => {
    cb.current = { onComplete, onFrame };
  });

  /* The player's own state lives in a ref: a frame change is not a render. */
  const player = useRef<{
    request: LoopRequest | null;
    queue: Segment[];
    seg: Segment | null;
    frame: number;
    timer: ReturnType<typeof setTimeout> | undefined;
    onScreen: boolean;
    level: MotionLevel;
    speed: number;
    clip: LoopClip | null;
  }>({ request: null, queue: [], seg: null, frame: 0, timer: undefined, onScreen: true, level, speed: k, clip: null });

  const { k: scale, pixelated } = crispScale(size, framing);
  const box = FRAMES[framing];

  /* Draw one frame of one clip. */
  const paint = (clip: LoopClip, frame: number) => {
    const el = ref.current;
    const p = player.current;
    if (!el) return;
    if (p.clip !== clip) {
      el.style.setProperty("--hl-loop-light", `url(${sheetUrl(clip, false)})`);
      el.style.setProperty("--hl-loop-dark", `url(${sheetUrl(clip, true)})`);
      el.style.backgroundSize = `${LOOP_CLIPS[clip].frames * LOOP_STAGE.w * scale}px ${LOOP_STAGE.h * scale}px`;
      el.dataset.loopClip = clip;
      p.clip = clip;
    }
    el.style.backgroundPosition = `${-(frame * LOOP_STAGE.w + box.x) * scale}px ${-box.y * scale}px`;
    cb.current.onFrame?.(clip, frame);
  };

  const stop = () => {
    const p = player.current;
    if (p.timer) clearTimeout(p.timer);
    p.timer = undefined;
  };

  /* Advance: show the current frame, then schedule the next. */
  const run = () => {
    const p = player.current;
    stop();
    const seg = p.seg;
    if (!seg) return;
    const n = LOOP_CLIPS[seg.clip].frames;
    const still = p.level === "static" || (p.level === "reduced" && seg.loop);
    if (still) {
      paint(seg.clip, stillOf(seg.clip));
      /* A still for a passing moment (an outcome) holds briefly, then moves on; rest holds for good. */
      if (!seg.loop) p.timer = setTimeout(next, 1500);
      return;
    }
    const f = seg.reverse ? n - 1 - p.frame : p.frame;
    paint(seg.clip, Math.max(0, Math.min(n - 1, f)));
    if (p.level === "paused" || !p.onScreen || document.hidden) return;
    p.timer = setTimeout(() => {
      p.frame++;
      if (p.frame >= n) {
        if (seg.loop) p.frame = 0;
        else return next();
      }
      run();
    }, clipMs(seg.clip, p.speed));
  };

  /* The segment is over: on to the queue; reaching rest after an outcome reports it done. */
  const next = () => {
    const p = player.current;
    const done = p.seg;
    const following = p.queue.shift() ?? null;
    p.seg = following;
    p.frame = following?.from ?? 0;
    if (following?.clip === "idle" && done && done.clip !== "idle" && p.request) {
      const r = p.request;
      if (!isPending(r)) cb.current.onComplete?.(r);
      if (r.taskId?.startsWith("poke")) setPoke(0);
    }
    run();
  };

  /* A new request: plan it against what is on screen. */
  useEffect(() => {
    if (!ready || hidden) return;
    const p = player.current;
    p.level = level;
    p.speed = k;
    if (stepTo !== undefined) return;
    const planned = plan({ request: p.request, segment: p.seg, frame: p.frame }, req);
    if (level === "static") {
      /* One still that says what is happening; a passing moment returns to rest after a beat. */
      const passing = req.action !== "idle" && !isPending(req);
      p.request = req;
      p.seg = { clip: stillClip(req), loop: !passing };
      p.queue = passing ? [{ clip: "idle", loop: true }] : [];
      p.frame = 0;
      run();
      return;
    }
    if (!planned) return;
    const segs = level === "reduced" ? reduce(planned) : planned;
    p.request = req;
    const [first, ...rest] = segs;
    const interruptible = !p.seg || p.seg.loop || first?.from !== undefined || first?.reverse;
    if (interruptible) {
      p.seg = first ?? null;
      p.frame = first?.from ?? 0;
      p.queue = rest;
      run();
    } else {
      /* A start, finish or reaction on screen plays out first; then the new plan. */
      p.queue = segs;
    }
  }, [req, ready, hidden, level, k, stepTo]);

  /* Pause and resume with the screen and the tab. */
  useEffect(() => {
    const el = ref.current;
    if (!el || !ready || hidden) return;
    const p = player.current;
    const io =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([e]) => {
            p.onScreen = Boolean(e?.isIntersecting);
            if (p.onScreen) run();
            else stop();
          });
    io?.observe(el);
    const onVis = () => (document.hidden ? stop() : run());
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop();
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [ready, hidden]);

  /* Dev preview: frame stepping. */
  useEffect(() => {
    if (stepTo === undefined) return;
    const p = player.current;
    stop();
    const clip = p.seg?.clip ?? "idle";
    paint(clip, Math.max(0, Math.min(LOOP_CLIPS[clip].frames - 1, stepTo)));
  }, [stepTo]);

  /* The size changed: repaint at the new scale. */
  useEffect(() => {
    const p = player.current;
    if (p.clip) {
      const c = p.clip;
      p.clip = null;
      paint(c, p.seg?.reverse ? LOOP_CLIPS[c].frames - 1 - p.frame : p.frame);
    }
  }, [scale, framing]);

  if (hidden && ready) return null;

  const css: CSSProperties = {
    width: box.w * scale,
    height: box.h * scale,
    ...(placement === "inline" ? null : PLACE[placement]),
    ...(ready ? null : { visibility: "hidden" }),
    transform: direction === "left" ? "scaleX(-1)" : undefined,
    ...style,
  };

  const common = {
    "data-smooth": pixelated ? undefined : "",
    "data-loop-action": req.action,
    className: ["hl-loop", interactive && "hl-focusable cursor-pointer rounded-sm border-0 bg-transparent p-0", className].filter(Boolean).join(" "),
    style: css,
  };

  if (interactive) {
    const wave = () => action === "idle" && setPoke((n) => n + 1);
    return (
      <button
        {...common}
        ref={ref as React.RefObject<HTMLButtonElement>}
        type="button"
        aria-label={label ?? "Loop, the Huntloop detective. Click to wave."}
        onClick={wave}
      />
    );
  }
  const span = ref as React.RefObject<HTMLSpanElement>;
  return label ? <span {...common} ref={span} role="img" aria-label={label} /> : <span {...common} ref={span} aria-hidden />;
}

function isPending(r: LoopRequest): boolean {
  return r.action !== "idle" && !r.outcome && !["welcome", "goodbye", "success", "achievement", "error", "noResults", "notification"].includes(r.action);
}
