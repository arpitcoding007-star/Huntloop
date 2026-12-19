"use client";

import { useState, type CSSProperties } from "react";
import { LoopMascot } from "../../_components/loop/LoopMascot";
import { LOOP_CHOREOGRAPHY, LOOP_CLIPS, type LoopClip } from "../../../lib/loop/manifest.generated";
import { sheetUrl, type Framing, type MotionLevel } from "../../../lib/loop/player";
import { LOOP_ACTIVITIES, LOOP_REACTIONS, isActivity, type LoopAction, type LoopOutcome } from "../../../lib/loop/sequence";
import { describe } from "../../../lib/loop/status";

const OUTCOMES: LoopOutcome[] = ["done", "gold", "queued", "empty", "error", "cancel", "rejected"];
const SIZES = [48, 96, 144, 192, 288];
const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 3];
const MOTIONS: MotionLevel[] = ["full", "reduced", "paused", "static"];

const field = "flex flex-col gap-1 text-caption text-fg-muted";
const select = "rounded-md border border-line bg-surface px-2 py-1 text-ui text-fg";
const chip = (on: boolean) =>
  `rounded-md border px-2 py-1 text-ui ${on ? "border-brand-vivid bg-brand-surface text-fg" : "border-line text-fg-secondary hover:bg-hover"}`;

export function LoopLab() {
  const [action, setAction] = useState<LoopAction>("idle");
  const [outcome, setOutcome] = useState<LoopOutcome | undefined>();
  const [task, setTask] = useState(1);
  const [dozing, setDozing] = useState(false);
  const [size, setSize] = useState(192);
  const [framing, setFraming] = useState<Framing>("stage");
  const [speed, setSpeed] = useState(1);
  const [motion, setMotion] = useState<MotionLevel>("full");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [phone, setPhone] = useState(false);
  const [left, setLeft] = useState(false);
  const [step, setStep] = useState<number | undefined>();
  const [now, setNow] = useState<{ clip: LoopClip; frame: number }>({ clip: "idle", frame: 0 });
  const [log, setLog] = useState<string[]>([]);

  const note = (s: string) => setLog((l) => [`${new Date().toLocaleTimeString()} ${s}`, ...l].slice(0, 12));
  const start = (a: LoopAction) => {
    setAction(a);
    setOutcome(undefined);
    setTask((t) => t + 1);
    note(`request ${a}`);
  };

  return (
    <div className="min-h-dvh bg-canvas p-6 text-fg">
      <h1 className="text-title font-semibold">Loop — preview</h1>
      <p className="mt-1 max-w-[70ch] text-ui text-fg-muted">
        Development only. Requests here are simulated; in the app, outcomes come only from real events (lib/loop/bus.ts).
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          <div>
            <p className="text-caption font-medium text-fg-muted">Work (start → loop)</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {LOOP_ACTIVITIES.map((a) => (
                <button key={a} type="button" className={chip(action === a)} onClick={() => start(a)}>
                  {a}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-caption font-medium text-fg-muted">Outcome for the current work</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {OUTCOMES.map((o) => (
                <button
                  key={o}
                  type="button"
                  disabled={!isActivity(action)}
                  className={chip(outcome === o) + " disabled:opacity-40"}
                  onClick={() => {
                    setOutcome(o);
                    note(`outcome ${o}`);
                  }}
                >
                  {o}
                </button>
              ))}
              <label className="flex items-center gap-1 text-ui text-fg-secondary">
                <input type="checkbox" checked={dozing} onChange={(e) => setDozing(e.target.checked)} /> dozing
              </label>
            </div>
          </div>
          <div>
            <p className="text-caption font-medium text-fg-muted">Reactions (play once)</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {(["idle", ...LOOP_REACTIONS] as LoopAction[]).map((r) => (
                <button key={r} type="button" className={chip(action === r)} onClick={() => start(r)}>
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className={field}>
              Size
              <select className={select} value={size} onChange={(e) => setSize(+e.target.value)}>
                {SIZES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className={field}>
              Speed
              <select className={select} value={speed} onChange={(e) => setSpeed(+e.target.value)}>
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {s}×
                  </option>
                ))}
              </select>
            </label>
            <label className={field}>
              Motion
              <select className={select} value={motion} onChange={(e) => setMotion(e.target.value as MotionLevel)}>
                {MOTIONS.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label className={field}>
              Framing
              <select className={select} value={framing} onChange={(e) => setFraming(e.target.value as Framing)}>
                <option>stage</option>
                <option>figure</option>
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-1">
            <button type="button" className={chip(theme === "dark")} onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}>
              {theme} ground
            </button>
            <button type="button" className={chip(phone)} onClick={() => setPhone((p) => !p)}>
              {phone ? "phone (375px)" : "desktop"}
            </button>
            <button type="button" className={chip(left)} onClick={() => setLeft((l) => !l)}>
              faces {left ? "left" : "right"}
            </button>
          </div>

          <div>
            <label className={field}>
              Frame step {step === undefined ? "(playing)" : `— frame ${step}`}
              <input
                type="range"
                min={0}
                max={LOOP_CLIPS[now.clip].frames - 1}
                value={step ?? now.frame}
                onChange={(e) => setStep(+e.target.value)}
              />
            </label>
            <button type="button" className={chip(false) + " mt-1"} onClick={() => setStep(undefined)} disabled={step === undefined}>
              Play
            </button>
          </div>

          <div className="font-mono text-micro text-fg-muted">
            <p>
              clip {now.clip} · frame {now.frame + 1}/{LOOP_CLIPS[now.clip].frames} · {LOOP_CLIPS[now.clip].bytes} B
            </p>
            <p>status: “{describe({ action, outcome })}”</p>
            <ol className="mt-2 space-y-0.5">
              {log.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ol>
          </div>
        </div>

        <div
          data-theme={theme}
          className="flex min-h-[420px] items-center justify-center rounded-lg border border-line bg-canvas"
          style={{ colorScheme: theme }}
        >
          <div
            className={phone ? "flex h-[640px] w-[375px] items-end justify-end overflow-hidden rounded-xl border border-line p-3" : "p-6"}
            style={{ background: "var(--hl-canvas)" }}
          >
            <LoopMascot
              key={`${task}`}
              action={action}
              outcome={outcome}
              taskId={`lab-${task}`}
              dozing={dozing}
              size={phone ? Math.min(size, 96) : size}
              framing={framing}
              speed={speed}
              motion={motion}
              direction={left ? "left" : "right"}
              respectPrefs={false}
              stepTo={step}
              onFrame={(clip, frame) => setNow((n) => (n.clip === clip && n.frame === frame ? n : { clip, frame }))}
              onComplete={(r) => {
                note(`complete ${r.action}${r.outcome ? ` ${r.outcome}` : ""}`);
                setAction("idle");
                setOutcome(undefined);
              }}
            />
          </div>
        </div>
      </div>

      <h2 className="mt-10 text-subhead font-semibold">Every clip</h2>
      <p className="text-caption text-fg-muted">Looping here for review; the app never loops an outcome clip.</p>
      <div className="mt-3 space-y-6">
        {Object.entries(LOOP_CHOREOGRAPHY).map(([a, c]) => (
          <section key={a}>
            <h3 className="text-ui font-medium">{a}</h3>
            <div className="mt-1 flex flex-wrap gap-3">
              {Object.entries(c).map(([part, clip]) => (
                <ClipCell key={part} clip={clip as LoopClip} label={part} theme={theme} speed={speed} />
              ))}
            </div>
          </section>
        ))}
        <section>
          <h3 className="text-ui font-medium">reactions and rest</h3>
          <div className="mt-1 flex flex-wrap gap-3">
            {(["idle", "welcome", "goodbye", "success", "achievement", "error", "noResults", "notification"] as LoopClip[]).map((clip) => (
              <ClipCell key={clip} clip={clip} label={clip} theme={theme} speed={speed} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

/** One clip on repeat, with a CSS steps() animation (review only). */
function ClipCell({ clip, label, theme, speed }: { clip: LoopClip; label: string; theme: "light" | "dark"; speed: number }) {
  const c = LOOP_CLIPS[clip];
  const style = {
    width: 96,
    height: 72,
    backgroundImage: `url(${sheetUrl(clip, theme === "dark")})`,
    backgroundSize: `${c.frames * 96}px 72px`,
    imageRendering: "pixelated",
    animation: `hl-lab-strip ${c.frames / c.fps / speed}s steps(${c.frames}) infinite`,
    "--hl-lab-end": `${-c.frames * 96}px`,
  } as CSSProperties;
  return (
    <figure data-theme={theme} className="rounded-md border border-line bg-canvas p-1 text-center">
      <span className="block" style={style} />
      <figcaption className="font-mono text-micro text-fg-muted">
        {label} · {clip} · {c.frames}f
      </figcaption>
      <style>{`@keyframes hl-lab-strip { to { background-position-x: var(--hl-lab-end); } }`}</style>
    </figure>
  );
}
