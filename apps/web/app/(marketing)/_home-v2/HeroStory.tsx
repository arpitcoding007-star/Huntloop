"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { BrandMark, ScoreSlab } from "@huntloop/ui";
import { Check, Pause, Play } from "lucide-react";
import { STORIES as ALL } from "../_site/picks";

/**
 * What Huntloop does, as one lead's whole path inside the hero's tile (owner,
 * 31 Dec 2026: "why doesn't the whole thing animate and show what we are
 * doing"). What the market publishes drifts past; one event is caught and
 * becomes the card; the fit counts up beside the fact it rests on; the
 * message writes itself; it is approved; a reply comes back and is logged.
 * The line over it names each step as it happens.
 *
 * The server draws the finished picture, and that is what stays with no
 * script or with reduced motion. With motion it rests on that picture for a
 * moment, then plays in 14 seconds, each turn another company with another
 * kind of reason. Only while it is on screen, and the button pauses it.
 *
 * Nothing here moves the page: every box is sized for the longest of the
 * stories, and only opacity, transform and clip-path change.
 *
 * The sections below own their parts: the pointer that presses Approve is
 * the Approval section's, and so is its company, which is left out here.
 */
const LOOP = 14;
const REST = 1.8; // on the finished picture, before the first turn
const STORIES = ALL.filter((s) => s.pick.slug !== "tallis");

/** The steps, and the second each one starts. */
const STEPS = [
  ["Watches", 0],
  ["Scores the fit", 2.2],
  ["Writes", 3.9],
  ["You approve", 6.4],
  ["They reply", 8.3],
  ["Learns", 9.8],
] as const;

const DRIFT = [
  ["Quill Analytics", "Joined an app store"],
  ["Pell & Co", "Best workplace award"],
  ["Fenwick Foods", "Packaging by weight"],
  ["Lumen Studio", "Hosting a design talk"],
  ["Arden Pay", "Four-hour incident"],
  ["Corvane", "New logo"],
  ["Marlow Desk", "Added an Enterprise plan"],
  ["Osprey Dental", "CEO interview"],
  ["Hartwell Logistics", "Hiring drivers"],
  ["Norland Housing", "Finance system tender"],
  ["Kestrel Freight", "Retiring its old ERP"],
  ["Tallis Group", "Named a new CFO"],
] as const;
const PITCH = 84; // from one drifting event to the next

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const out = (x: number) => 1 - Math.pow(1 - x, 3);
const inout = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const first = (name: string) => name.split(" ")[0]!;
const initials = (name: string) => name.split(" ").map((w) => w[0]).join("");

/** Text in a box that always fits the longest story's, so nothing under it moves. */
function Steady({ all, children }: { all: readonly string[]; children: ReactNode }) {
  return (
    <span className="hs-steady">
      {all.map((t) => (
        <span key={t} className="invisible">
          {t}
        </span>
      ))}
      <span>{children}</span>
    </span>
  );
}

export function HeroStory() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [turn, setTurn] = useState(0);
  const [moves, setMoves] = useState(false);
  const [paused, setPaused] = useState(false);
  const held = useRef(false);
  const wake = useRef<() => void>(() => undefined);
  const { pick, draft, reply, lesson } = STORIES[turn]!;

  /* Whether this visitor takes motion, and again if they change their mind. */
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setMoves(!still.matches);
    read();
    still.addEventListener("change", read);
    return () => still.removeEventListener("change", read);
  }, []);

  useEffect(() => {
    held.current = paused;
    wake.current();
  }, [paused]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !moves) return;
    const q = <T extends Element = HTMLElement>(s: string) => stage.querySelector<T>(s)!;
    const drift = [...stage.querySelectorAll<HTMLElement>(".hs-ev:not(.hs-caught)")];
    const bars = [...stage.querySelectorAll<HTMLElement>(".hs-bar i")];
    const steps = [...stage.querySelectorAll<HTMLElement>(".hs-step")];
    const arcs = [...stage.querySelectorAll<SVGElement>("[data-ss-arc]")];
    const [field, caught, card, head, score, fact, body, foot, typed, caret, go, back, learn, now] = [".hs-field", ".hs-caught", ".hs-card", ".hs-head", "[data-ss-n]", ".hs-fact", ".hs-msg", ".hs-foot", ".hs-typed", ".hs-caret", ".hs-go", ".hs-reply", ".hs-learn", ".hs-now"].map((s) => q(s)) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
    const styled = [...drift, ...bars, caught, card, head, fact, body, foot, caret, go, back, learn];
    const atRest = now.textContent;

    let story = 0;
    const show = (el: HTMLElement, o: number, dx = 0, dy = 0) => {
      el.style.opacity = String(o);
      el.style.transform = o < 1 ? `translate(${(1 - o) * dx}px, ${(1 - o) * dy}px)` : "";
    };

    /** The picture `t` seconds into a turn; `T` keeps the drift moving across turns. */
    function frame(t: number, T: number) {
      const s = STORIES[story]!;
      const H = field.offsetHeight;
      const gone = 1 - inout(seg(t, 13.2, 13.8)); // the whole picture leaves together

      /* What the market publishes. It steps back once one is caught. */
      const many = Number(getComputedStyle(field).getPropertyValue("--cols")) || 1;
      const each = Math.ceil(drift.length / many);
      const air = seg(t, 0, 0.5) * (1 - seg(t, 1.5, 2.2));
      drift.forEach((el, i) => {
        const col = i % many;
        const row = Math.floor(i / many);
        const span = each * PITCH;
        const y = (((row * PITCH + col * 31 - T * (20 + col * 5)) % span) + span) % span - PITCH;
        el.style.opacity = String(air * (y > H ? 0 : 1));
        el.style.setProperty("--col", String(col));
        el.style.transform = `translateY(${y}px)`;
      });

      /* One of them rises, is caught, and its box grows into the card. */
      const cw = card.offsetWidth;
      const ch = card.offsetHeight;
      const ew = caught.offsetWidth;
      const eh = caught.offsetHeight;
      const top = card.offsetTop;
      const rise = out(seg(t, 0.1, 1.5));
      caught.style.transform = `translate(-50%, ${top + (1 - rise) * (H - top + 20)}px) scale(${1 + 0.03 * seg(t, 1, 1.3) * (1 - seg(t, 1.5, 1.7))})`;
      caught.style.opacity = t < 13.8 ? String(1 - seg(t, 1.75, 1.95)) : "0"; // solid from below the edge, so it reads over what it passes
      caught.toggleAttribute("data-on", t > 1);
      const grow = inout(seg(t, 1.7, 2.2));
      /* First only its head, with the fit; it opens downward when there is a message to hold. */
      const headed = head.offsetTop * 2 + head.offsetHeight;
      const open = inout(seg(t, 3.5, 4));
      card.style.opacity = String((t < 1.7 ? 0 : 1) * gone);
      const shut = ch - (grow < 1 ? eh + grow * (headed - eh) : headed + open * (ch - headed));
      card.style.clipPath = open < 1 ? `inset(0 ${((1 - grow) * (cw - ew)) / 2}px ${shut}px round ${18 + 8 * grow}px)` : "";
      card.style.transform = gone < 1 ? `translateY(${(1 - gone) * -12}px)` : "";
      show(head, seg(t, 2.15, 2.45));

      /* The fit, and the fact it rests on. */
      const n = s.pick.score * out(seg(t, 2.4, 3.4));
      score.textContent = String(Math.round(n));
      for (const a of arcs) a.style.strokeDasharray = `${Math.max(0.01, n)} 100`;
      show(fact, out(seg(t, 2.7, 3.3)) * gone, -18);

      /* The message writes itself, and waits. */
      show(body, seg(t, 3.7, 4), 0, 8);
      const ty = seg(t, 4, 6.3);
      typed.textContent = s.draft.slice(0, Math.floor(s.draft.length * ty));
      caret.style.opacity = t > 3.9 && t < 6.9 && (ty < 1 || Math.floor(t * 2.5) % 2) ? "1" : "0";
      show(foot, seg(t, 6.1, 6.5));

      /* Approved: the button goes down and comes back saying so. */
      const press = Math.sin(Math.PI * seg(t, 6.95, 7.3));
      go.style.transform = press ? `scale(${1 - 0.07 * press})` : "";
      stage!.toggleAttribute("data-yes", t > 7.15);

      /* What comes back, and what is kept from it. */
      show(back, out(seg(t, 8.4, 9)) * gone, 18, 6);
      show(learn, out(seg(t, 9.9, 10.4)) * gone, 18, 6);
      learn.style.setProperty("--glow", String(Math.sin(Math.PI * seg(t, 10.2, 11.8))));

      /* The line over it: which step this is. */
      let at = 0;
      STEPS.forEach(([, from], i) => {
        const to = STEPS[i + 1]?.[1] ?? 11;
        bars[i]!.style.transform = `scaleX(${seg(t, from, to) * (t > 13.8 ? 0 : 1)})`;
        if (t >= from) at = i;
      });
      steps.forEach((el, i) => el.toggleAttribute("data-now", i === at));
      if (now.textContent !== STEPS[at]![0]) now.textContent = STEPS[at]![0];
    }

    let raf = 0;
    let seen = false;
    let time = -REST; // before zero, the end of a turn: the picture the server drew
    let last = 0;
    const tick = (at: number) => {
      raf = 0;
      if (!seen || held.current || document.hidden) return;
      time += Math.min(0.1, (at - (last || at)) / 1000);
      last = at;
      const due = time < 0 ? 0 : Math.floor(time / LOOP) % STORIES.length;
      if (due !== story) {
        story = due;
        setTurn(due); // while the stage is clear
      }
      frame(time < 0 ? 13.8 + time : time % LOOP, time + 100);
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (raf || !seen || held.current || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    wake.current = start;
    const io = new IntersectionObserver(
      ([e]) => {
        seen = !!e?.isIntersecting;
        start();
      },
      { threshold: 0.15 },
    );
    io.observe(stage);
    document.addEventListener("visibilitychange", start);
    stage.dataset.run = "";
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", start);
      wake.current = () => undefined;
      /* Back to the finished picture. */
      const s = STORIES[story]!;
      for (const el of styled) el.removeAttribute("style");
      for (const el of steps) el.removeAttribute("data-now");
      for (const a of arcs) a.style.strokeDasharray = `${s.pick.score} 100`;
      score.textContent = String(s.pick.score);
      typed.textContent = s.draft;
      now.textContent = atRest;
      delete stage.dataset.run;
      stage.setAttribute("data-yes", "");
    };
  }, [moves]);

  return (
    <div className="hs-wrap relative">
      <figure aria-label="An example company, from the event to the reply" className="s-tile hs-tile">
        <p className="sr-only">
          One example: Halden Health buys three clinics. Huntloop finds the press release, scores the fit 92 out of 100,
          and writes to Maya Chen, the Group Finance Director, from two sourced facts. You approve the message, it is
          sent, Maya replies the next day, and the reply is logged for the next weekly review.
        </p>
        <div ref={stageRef} aria-hidden data-yes="" className="hs-stage">
          <ol className="hs-line">
            {STEPS.map(([name]) => (
              <li key={name} className="hs-step">
                <span className="hs-bar">
                  <i />
                </span>
                <span className="hs-name">{name}</span>
              </li>
            ))}
          </ol>
          <p className="hs-now c-sm">From a change to a reply</p>

          <div className="hs-field">
            <div className="hs-drift">
              {DRIFT.map(([name, what], i) => (
                <div key={name} className="hs-ev" style={{ "--col": i % 3 } as CSSProperties}>
                  <p className="truncate font-semibold">{name}</p>
                  <p className="c-sec truncate">{what}</p>
                </div>
              ))}
            </div>
            <div className="hs-ev hs-caught">
              <p className="truncate font-semibold">{pick.name}</p>
              <p className="c-sec truncate">{pick.headline}</p>
            </div>

            <div className="hs-side hs-fact">
              <span className="hs-tag">
                <span className="hs-tick">
                  <Check className="size-3" strokeWidth={3} />
                </span>
                Fact
              </span>
              <p className="c-sec mt-1.5">{pick.facts[0].source}</p>
              <p className="hs-text font-medium">
                <Steady all={STORIES.map((s) => s.pick.facts[0].what)}>{pick.facts[0].what}</Steady>
              </p>
            </div>

            {/* The shadow is the wrapper's, so the card keeps its edge while it opens. */}
            <div className="hs-lift">
              <div className="hs-card">
                <div className="hs-head">
                  <div className="min-w-0 flex-1">
                    <p className="c-t2">
                      <Steady all={STORIES.map((s) => s.pick.name)}>{pick.name}</Steady>
                    </p>
                    <p className="c-body c-sec">
                      <Steady all={STORIES.map((s) => `${s.pick.headline}, ${s.pick.when}`)}>
                        {pick.headline}, {pick.when}
                      </Steady>
                    </p>
                  </div>
                  <ScoreSlab score={pick.score} size="md" driven decorative />
                </div>
                <p className="hs-msg">
                  <Steady all={STORIES.map((s) => s.draft)}>
                    <span className="hs-typed">{draft}</span>
                    <i className="hs-caret" />
                  </Steady>
                </p>
                <div className="hs-foot">
                  <span className="c-sm c-sec">
                    <span className="hs-a">You approve every message.</span>
                    <span className="hs-b">Sent to {pick.person.name}.</span>
                  </span>
                  {/* A picture of the product's button, not one. */}
                  <span className="hs-go">
                    <span className="hs-a">Approve</span>
                    <span className="hs-b">
                      <Check className="size-[18px]" strokeWidth={2.6} />
                      Approved
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="hs-back">
              <div className="hs-side hs-reply">
                <span className="flex items-center gap-2.5">
                  <span className="hs-av">{initials(pick.person.name)}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{first(pick.person.name)} replied</span>
                    <span className="c-sec block">Next day</span>
                  </span>
                </span>
                <p className="hs-text">
                  <Steady all={STORIES.map((s) => s.reply)}>{reply}</Steady>
                </p>
              </div>
              <div className="hs-side hs-learn">
                <BrandMark className="size-6 shrink-0 text-fg" />
                <p className="min-w-0">
                  <Steady all={STORIES.map((s) => s.lesson)}>{lesson}</Steady>
                </p>
              </div>
            </div>
          </div>
        </div>
      </figure>
      {/* Beside the picture, not in it: the one thing here that can be pressed. */}
      {moves && (
        <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play the example" : "Pause the example"} className="hs-pause hl-focusable hl-press">
          {paused ? <Play aria-hidden className="size-4 translate-x-px" fill="currentColor" strokeWidth={0} /> : <Pause aria-hidden className="size-4" fill="currentColor" strokeWidth={0} />}
        </button>
      )}
    </div>
  );
}
