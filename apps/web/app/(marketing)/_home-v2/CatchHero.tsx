"use client";

import { Check, Mail, Sparkles } from "lucide-react";
import { ScoreSlab } from "@huntloop/ui";
import { CursorArrow } from "./CursorArrow";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import type { ContinueTarget } from "../../../lib/data/destination";
import { STORIES } from "../_site/picks";
import { StartLink } from "./StartLink";

/**
 * The home hero (owner, 10 Dec 2026: mockup "the catch",
 * design/mockups/landing/hero-motion.mjs, with the old headline; the loop
 * moved down to its own section, LoopHero.tsx). One lead's whole life in
 * three columns:
 *
 *   1  Everything that happens   what the market publishes drifts past;
 *                                 one event rises and is caught
 *   2  The one worth writing to  it lands as a card: the fit counts up, the
 *                                 person is checked, the draft types itself,
 *                                 a pointer presses Approve
 *   3  What comes back           the message is sent, a reply comes in, and
 *                                 the learning engine takes a lesson from it
 *
 * The server draws the finished story (every card shown, the draft whole,
 * approved), which is what reduced motion and no script keep. With script,
 * the story plays in 14 seconds while the hero is on screen, and each turn is
 * another lead with another kind of reason: an acquisition, a funding round, a
 * new leader, a launch (_site/picks.ts, STORIES). The text changes while the
 * stage is clear, between turns. On wide
 * screens the three columns are zoomed as one to fit the screen under the
 * headline; tablets and phones stack them. Every company and person is
 * invented, and the note says so.
 */
const LOOP = 14; // the last four and a half seconds hold what comes back (owner, 10 Dec 2026)
const DESIGN_W = 1180; // the width the three columns are drawn for
const DESIGN_H = 410; // their heads and the 372px row under them

const FRAGS = [
  ["Partnership", "Quill Analytics", "Joined an app store"],
  ["Award", "Pell & Co", "Best workplace 2026"],
  ["New rule", "Fenwick Foods", "Packaging by weight"],
  ["Webinar", "Lumen Studio", "Hosting a design talk"],
  ["Status page", "Arden Pay", "Four-hour incident"],
  ["News", "Corvane", "New logo"],
  ["Pricing page", "Marlow Desk", "Added Enterprise"],
  ["Podcast", "Osprey Dental", "CEO interview"],
  ["Job post", "Hartwell Logistics", "Hiring drivers"],
] as const;

/** One line of text in a box that always fits the longest story's, so a new
    turn or a half-typed draft never moves what is under it. */
function Steady({ all, children }: { all: readonly string[]; children: ReactNode }) {
  return (
    <span className="ch-steady">
      {all.map((t) => (
        <span key={t} className="ch-ghost">
          {t}
        </span>
      ))}
      <span>{children}</span>
    </span>
  );
}

const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .join("");

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
const ease = (x: number) => 1 - Math.pow(1 - x, 3);
const inout = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** An element's top-left inside the stage, in the stage's own (unzoomed) pixels. */
function at(el: HTMLElement, stage: HTMLElement) {
  let x = 0;
  let y = 0;
  for (let n: HTMLElement | null = el; n && n !== stage; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

export function CatchHero({ next }: { next: ContinueTarget | null }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ w: number; z: number } | null>(null);
  const [turn, setTurn] = useState(0);
  const story = STORIES[turn]!;

  /* Wide screens: zoom the three columns as one, so the hero fits the screen
     under the 56px header with its headline and note (as LoopFlow.tsx did). */
  useEffect(() => {
    const frame = frameRef.current;
    const box = fitRef.current;
    if (!frame || !box) return;
    const measure = () => {
      if (innerWidth < 1024) return setFit(null);
      const room = box.clientWidth;
      const cs = getComputedStyle(frame);
      const gap = parseFloat(cs.rowGap) || 0;
      let rest = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      for (const c of frame.children) if (c !== box) rest += (c as HTMLElement).offsetHeight + gap;
      const tall = innerHeight - 56 - rest;
      const z = Math.floor(Math.max(0.6, Math.min(1, room / DESIGN_W, tall / DESIGN_H)) * 1000) / 1000;
      const w = Math.floor(room / z);
      setFit((f) => (f && f.w === w && f.z === z ? f : { w, z }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    for (const c of frame.children) ro.observe(c);
    addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      removeEventListener("resize", measure);
    };
  }, []);

  /* The story, only on screen and never under reduced motion. */
  useEffect(() => {
    const el = stageRef.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const stage: HTMLElement = el;
    const q = <T extends HTMLElement = HTMLElement>(s: string) => stage.querySelector<T>(s)!;
    const frags = [...stage.querySelectorAll<HTMLElement>(".ch-frag:not(.ch-caught)")];
    const stream = q(".ch-stream");
    const caught = q(".ch-caught");
    const card = q(".ch-card");
    const score = q("[data-ss-n]");
    const arcs = [...stage.querySelectorAll<SVGElement>("[data-ss-arc]")];
    const person = q(".ch-pp");
    const draft = q(".ch-dr");
    const typed = q(".ch-typed");
    const caret = q(".ch-caret");
    const btn = q(".ch-ok");
    const status = q(".ch-st");
    const cursor = q(".ch-cur");
    const env = q(".ch-env");
    const sent = q(".ch-sent");
    const reply = q(".ch-reply");
    const learn = q(".ch-learn");
    const plus = q(".ch-plus");
    const touched = [...frags, caught, card, person, draft, caret, cursor, env, sent, reply, learn];
    const show = (el: HTMLElement, o: number, dy = 0) => {
      el.style.opacity = String(o);
      el.style.transform = `translateY(${(1 - o) * dy}px)`;
    };

    let g: ReturnType<typeof geometry> | null = null;
    let shownStory = 0; // the story on stage
    let settle = 0; // frames left to measure again after it changes
    function geometry() {
      const b = at(btn, stage);
      const s = at(stream, stage);
      const c = at(card, stage);
      const r = at(sent, stage);
      const fw = frags[0]?.offsetWidth ?? 300;
      const fh = frags[0]?.offsetHeight ?? 54;
      return { b, s, c, fw, fh, sh: s.h, sent: r, start: { x: b.x + b.w + 150, y: b.y + 120 } };
    }

    function frame(t: number, T: number) {
      const due = Math.floor(T / LOOP) % STORIES.length;
      if (due !== shownStory) {
        shownStory = due;
        settle = 3; // React draws the new words before the next frame
        setTurn(due);
      }
      if (settle > 0) {
        settle--;
        g = null;
      }
      const { pick, draft: words, points } = STORIES[shownStory]!;
      g ??= geometry();
      const H = g.sh;
      const cycle = FRAGS.length * 74;
      // While one is caught, the rest step back.
      const dim = 0.5 - 0.28 * seg(t, 0.8, 1.2) * (1 - seg(t, 2.0, 2.6));
      frags.forEach((el, i) => {
        el.style.opacity = String(dim);
        const y = (((i * 74 - T * 22) % cycle) + cycle) % cycle - 70;
        el.style.top = "0px";
        el.style.transform = `translateY(${y}px)`;
      });
      // The end: a wipe from right to left (owner, 11 Dec 2026). The right
      // column clears first, then the card; nothing goes see-through.
      const wipe = (el: HTMLElement, a: number, b: number, r: number) => {
        const k = ease(seg(t, a, b));
        el.style.clipPath = k > 0 ? `inset(0 ${k * 100}% 0 0 round ${r}px)` : "";
      };
      // An event rises through the stream, is caught, and crosses into the card.
      const ring = seg(t, 0.9, 1.3);
      // It rises inside the stream, travels to the card's corner, and becomes the card:
      // one box the whole way, its words clearing as it arrives (owner, 10 Dec 2026).
      const x0 = g.s.x + 28;
      const y0 = g.s.y + lerp(H + 10, H * 0.4, ease(seg(t, 0, 1.5)));
      const mv = inout(seg(t, 1.6, 2.4));
      caught.style.width = `${g.fw}px`;
      caught.style.transform = `translate(${lerp(x0, g.c.x, mv)}px, ${lerp(y0, g.c.y, mv)}px) scale(${1 + 0.04 * ring * (1 - mv)})`;
      caught.style.opacity = t < 2.4 ? String(seg(t, 0, 0.4)) : "0";
      caught.style.setProperty("--txt", String(1 - seg(t, 2.1, 2.35)));
      caught.style.setProperty("--ring", String(ring));
      // The same box grows from the post's size to the card's, then fills in.
      const grow = ease(seg(t, 2.4, 2.95));
      card.style.opacity = t >= 2.4 ? "1" : "0";
      card.style.clipPath = grow < 1 ? `inset(0 ${(1 - grow) * (g.c.w - g.fw)}px ${(1 - grow) * (g.c.h - g.fh)}px 0 round ${lerp(12, 18, grow)}px)` : "";
      card.style.setProperty("--in", String(seg(t, 2.75, 3.1)));
      const s = ease(seg(t, 2.9, 3.7));
      score.textContent = String(Math.round(pick.score * s));
      for (const a of arcs) a.style.strokeDasharray = `${Math.max(0.01, pick.score * s)} 100`;
      show(person, seg(t, 3.6, 4.0), 8);
      show(draft, seg(t, 3.8, 4.1), 8);
      const ty = seg(t, 4.1, 6.3);
      typed.textContent = words.slice(0, Math.floor(words.length * ty));
      caret.style.opacity = (ty > 0 && ty < 1) || (t > 4.1 && t < 7.3 && Math.floor(t * 2.5) % 2) ? "1" : "0";
      // A pointer comes in and presses Approve.
      const m = inout(seg(t, 6.4, 7.2));
      const press = t > 7.25 && t < 7.45;
      cursor.style.opacity = String(seg(t, 6.2, 6.5) * (1 - seg(t, 8.0, 8.4)));
      cursor.style.transform = `translate(${lerp(g.start.x, g.b.x + g.b.w * 0.55, m)}px, ${lerp(g.start.y, g.b.y + g.b.h * 0.6, m)}px) scale(${press ? 0.82 : 1})`;
      const ok = t > 7.35;
      stage.toggleAttribute("data-ok", ok);
      btn.style.transform = press ? "scale(.95)" : "";
      status.textContent = ok ? "Approved by you · sending" : "Waiting for you";
      // The message leaves; the reply and the lesson come back.
      const e = inout(seg(t, 7.5, 8.2));
      env.style.opacity = t > 7.5 && t < 8.25 ? "1" : "0";
      env.style.transform = `translate(${lerp(g.b.x + 10, g.sent.x, e)}px, ${lerp(g.b.y, g.sent.y, e) - Math.sin(e * Math.PI) * 70}px)`;
      show(sent, seg(t, 8.1, 8.4), 6);
      show(reply, seg(t, 8.8, 9.3), 14);
      show(learn, seg(t, 9.5, 9.9), 14);
      wipe(sent, 13.35, 13.6, 8);
      wipe(reply, 13.35, 13.6, 16);
      wipe(learn, 13.4, 13.65, 16);
      if (t > 13.5) wipe(card, 13.55, 13.85, 18);
      // The lesson lands: the weight counts up and the card glows once.
      plus.textContent = `+${Math.round(points * ease(seg(t, 10.0, 10.8)))}`;
      learn.style.setProperty("--glow", String(Math.sin(Math.PI * seg(t, 10.0, 11.6))));
      stage.dataset.step = t < 2.2 ? "1" : t < 8.1 ? "2" : "3";
    }

    let raf = 0;
    let shown = false;
    let elapsed = 0;
    let last = 0;
    const tick = (now: number) => {
      if (!shown || document.hidden) {
        raf = 0;
        return;
      }
      elapsed += Math.min(1, (now - (last || now)) / 1000); // a long gap (a background tab) skips at most a second
      last = now;
      frame(elapsed % LOOP, elapsed);
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (raf || !shown || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      shown = !!e?.isIntersecting;
      start();
    });
    io.observe(stage);
    const ro = new ResizeObserver(() => (g = null));
    ro.observe(stage);
    document.addEventListener("visibilitychange", start);
    stage.dataset.run = "";
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", start);
      for (const el of touched) el.removeAttribute("style");
      delete stage.dataset.run;
      delete stage.dataset.step;
      stage.removeAttribute("data-ok");
      const left = STORIES[shownStory]!;
      score.textContent = String(left.pick.score);
      for (const a of arcs) a.style.strokeDasharray = `${left.pick.score} 100`;
      typed.textContent = left.draft;
      status.textContent = "Approved by you · sending";
      plus.textContent = `+${left.points}`;
    };
  }, []);

  return (
    <section className="v3 ch" id="top">
      <div className="f" ref={frameRef}>
        <div className="ch-top">
          <h1>Know who needs you before you reach out.</h1>
          <p className="lead">
            Huntloop finds the companies with a dated, sourced reason to talk,
            drafts the first message for your approval, and learns from every
            reply.
          </p>
          <div className="row wrap">
            <StartLink next={next} />
            <a className="btn s" href="#how">
              See how it works
            </a>
          </div>
        </div>

        <div className="ch-fit" ref={fitRef}>
          <p className="sr-only">
            An example of one lead: Halden Health buys three clinics. Huntloop
            catches the press release, scores the fit 92 out of 100, finds Maya
            Chen, who leads the finance side of the move, checks the work email
            and drafts a first message from two sourced facts. You approve it,
            it is sent, Maya replies the next day, and the reply is logged for
            the learning engine's next weekly review. Other examples follow: a funding
            round, a new finance chief and a product launch.
          </p>
          <div
            ref={stageRef}
            className="ch-stage"
            aria-hidden
            data-ok=""
            /* fit-script.ts has already sized it. */
            suppressHydrationWarning
            style={fit ? { zoom: fit.z, width: fit.w } : undefined}
          >
            <p className="ch-h">
              <i className="ch-n">1</i>Everything that happens
            </p>
            <p className="ch-h">
              <i className="ch-n">2</i>The one worth writing to
            </p>
            <p className="ch-h">
              <i className="ch-n">3</i>What comes back
            </p>

            <div className="ch-stream">
              {FRAGS.map(([kind, co, what], i) => (
                <div key={co} className="ch-frag" style={{ "--i": i } as CSSProperties}>
                  <p className="ch-fc">{co}</p>
                  <p className="ch-fk">
                    {kind} · {what}
                  </p>
                </div>
              ))}
            </div>
            {/* Outside the stream, so nothing clips it on its way into the card. */}
            <div className="ch-frag ch-caught">
              <p className="ch-fc">{story.pick.name}</p>
              <p className="ch-fk">
                <span data-tone={story.pick.tone}>
                  <i className="v3dot" />
                  {story.pick.word}
                </span>{" "}
                · {story.pick.headline}
              </p>
            </div>

            <div className="ch-card">
              <div className="ch-row">
                <span className="ch-logo">{story.pick.name[0]}</span>
                <div className="ch-grow">
                  <p className="ch-co">{story.pick.name}</p>
                  <p className="ch-sub ch-one">
                    <span data-tone={story.pick.tone}>
                      <i className="v3dot" />
                      {story.pick.headline}
                    </span>{" "}
                    <span className="ch-when">
                      <i>· </i>
                      {story.pick.when}
                    </span>
                  </p>
                </div>
                <ScoreSlab score={story.pick.score} label="Fit" size="md" driven decorative className="ch-slab" />
              </div>
              <div className="ch-row ch-pp">
                <span className="ch-av">{initials(story.pick.person.name)}</span>
                <div className="ch-grow">
                  <p className="ch-nm">{story.pick.person.name}</p>
                  <p className="ch-sub">{story.pick.person.title}</p>
                </div>
                <span className="ch-chk" data-tone="good">
                  <Check size={13} strokeWidth={2.4} />
                  Email checked
                </span>
              </div>
              <div className="ch-dr">
                <p className="ch-sub">Draft · written from {story.uses} sourced facts</p>
                <p className="ch-txt">
                  <Steady all={STORIES.map((s) => s.draft)}>
                    <span className="ch-typed">{story.draft}</span>
                    <i className="ch-caret" />
                  </Steady>
                </p>
              </div>
              <div className="ch-row ch-foot">
                <span className="ch-st">Approved by you · sending</span>
                <span className="ch-ok">
                  <Check size={14} strokeWidth={2.4} />
                  <span className="ch-ok-a">Approve</span>
                  <span className="ch-ok-b">Approved</span>
                </span>
              </div>
            </div>

            <div className="ch-back">
              <p className="ch-sent">
                <Mail size={16} strokeWidth={1.8} />
                Sent to {story.pick.person.name} · Tue 9:14
              </p>
              <div className="ch-reply">
                <div className="ch-row">
                  <span className="ch-av">{initials(story.pick.person.name)}</span>
                  <div>
                    <p className="ch-nm">{story.pick.person.name} replied</p>
                    <p className="ch-sub">Wed 15:40</p>
                  </div>
                </div>
                <p className="ch-txt">
                  <Steady all={STORIES.map((s) => s.reply)}>{story.reply}</Steady>
                </p>
              </div>
              <div className="ch-learn">
                <span className="ch-spark">
                  <Sparkles size={17} strokeWidth={1.8} />
                </span>
                <div className="ch-grow">
                  <p className="ch-nm">Learning engine</p>
                  <p className="ch-sub">
                    <Steady all={STORIES.map((s) => s.lesson)}>{story.lesson}</Steady>
                  </p>
                </div>
                <b className="ch-plus" data-tone="good">
                  {`+${story.points}`}
                </b>
              </div>
            </div>

            <span className="ch-env">
              <Mail size={20} strokeWidth={1.8} />
            </span>
            <CursorArrow className="ch-cur" />
          </div>
        </div>
        <p className="v3note">
          An example workspace. Names, dates and numbers are illustrative, and most first messages get no reply.
        </p>
      </div>
    </section>
  );
}
