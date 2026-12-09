"use client";

import { Check, Mail, Sparkles } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import type { ContinueTarget } from "../../../lib/data/destination";
import { StartLink } from "./StartLink";

/**
 * The home hero (owner, 10 Dec 2026: mockup "the catch",
 * design/mockups/landing/hero-motion.mjs, with the old headline; the loop
 * moved down to its own section, LoopHero.tsx). One lead's whole life in
 * three columns:
 *
 *   1  Everything that happens   what the market publishes drifts past;
 *                                 one job post rises and is caught
 *   2  The one worth writing to  it lands as a card: the fit counts up, the
 *                                 person is checked, the draft types itself,
 *                                 a pointer presses Approve
 *   3  What comes back           the message is sent, a reply comes in, and
 *                                 the learning engine takes a lesson from it
 *
 * The server draws the finished story (every card shown, the draft whole,
 * approved), which is what reduced motion and no script keep. With script,
 * the story plays in a 14-second loop while the hero is on screen. On wide
 * screens the three columns are zoomed as one to fit the screen under the
 * headline; tablets and phones stack them. Every company and person is
 * invented, and the note says so.
 */
const LOOP = 14; // the last four and a half seconds hold what comes back (owner, 10 Dec 2026)
const DESIGN_W = 1180; // the width the three columns are drawn for
const DESIGN_H = 410; // their heads and the 372px row under them

const FRAGS = [
  ["Webinar", "Norland Studio", "Hosting a design talk"],
  ["News", "Kestrel Freight", "New warehouse in Leeds"],
  ["Award", "Pell & Co", "Best workplace 2026"],
  ["Job post", "Brightwell Labs", "Hiring a sales intern"],
  ["Blog", "Tallis Group", "Named a new CRO"],
  ["Press", "Orbitline", "Raised a Series B"],
  ["Podcast", "Fenwick Dental", "CEO interview"],
  ["Job post", "Arden Logistics", "Hiring drivers"],
  ["News", "Quill Analytics", "New logo"],
] as const;

const DRAFT =
  "Hi Maya, congratulations on the new role. Your job post says month-end still runs on spreadsheets. We moved two clinic groups your size off them in under a quarter. Worth a short call?";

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
    const score = q(".ch-sc");
    const bar = q(".ch-bar i");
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
    const touched = [...frags, caught, card, bar, person, draft, caret, cursor, env, sent, reply, learn];
    const show = (el: HTMLElement, o: number, dy = 0) => {
      el.style.opacity = String(o);
      el.style.transform = `translateY(${(1 - o) * dy}px)`;
    };

    let g: ReturnType<typeof geometry> | null = null;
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
      const out = 1 - seg(t, 13.2, 13.9);
      // A job post rises through the stream, is caught, and crosses into the card.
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
      card.style.opacity = String((t >= 2.4 ? 1 : 0) * out);
      card.style.clipPath = grow < 1 ? `inset(0 ${(1 - grow) * (g.c.w - g.fw)}px ${(1 - grow) * (g.c.h - g.fh)}px 0 round ${lerp(12, 18, grow)}px)` : "";
      card.style.setProperty("--in", String(seg(t, 2.75, 3.1)));
      const s = ease(seg(t, 2.9, 3.7));
      score.textContent = String(Math.round(92 * s));
      bar.style.width = `${92 * s}%`;
      show(person, seg(t, 3.6, 4.0), 8);
      show(draft, seg(t, 3.8, 4.1), 8);
      const ty = seg(t, 4.1, 6.3);
      typed.textContent = DRAFT.slice(0, Math.floor(DRAFT.length * ty));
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
      show(sent, seg(t, 8.1, 8.4) * out, 6);
      show(reply, seg(t, 8.8, 9.3) * out, 14);
      show(learn, seg(t, 9.5, 9.9) * out, 14);
      // The lesson lands: the weight counts up and the card glows once.
      plus.textContent = `+${Math.round(4 * ease(seg(t, 10.0, 10.8)))}`;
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
      score.textContent = "92";
      typed.textContent = DRAFT;
      status.textContent = "Approved by you · sending";
      plus.textContent = "+4";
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
            An example of one lead: Halden Health posts a job for a Head of
            Finance. Huntloop catches it, scores the fit 92 out of 100, checks
            Maya Chen&apos;s work email and drafts a first message quoting the
            post. You approve it, it is sent, Maya replies, and the learning
            engine ranks posts like this higher.
          </p>
          <div
            ref={stageRef}
            className="ch-stage"
            aria-hidden
            data-ok=""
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
              <p className="ch-fc">Halden Health</p>
              <p className="ch-fk">
                <span data-tone="hot">
                  <i className="v3dot" />
                  Job post
                </span>{" "}
                · Hiring a Head of Finance
              </p>
            </div>

            <div className="ch-card">
              <div className="ch-row">
                <span className="ch-logo">H</span>
                <div className="ch-grow">
                  <p className="ch-co">Halden Health</p>
                  <p className="ch-sub">
                    <span data-tone="hot">
                      <i className="v3dot" />
                      Hiring a Head of Finance
                    </span>{" "}
                    · Job post · 3 days ago
                  </p>
                </div>
                <div className="ch-score">
                  <p className="ch-sc">92</p>
                  <p className="ch-fit-l">fit</p>
                </div>
              </div>
              <div className="ch-bar">
                <i />
              </div>
              <div className="ch-row ch-pp">
                <span className="ch-av">MC</span>
                <div className="ch-grow">
                  <p className="ch-nm">Maya Chen</p>
                  <p className="ch-sub">Incoming Head of Finance</p>
                </div>
                <span className="ch-chk" data-tone="good">
                  <Check size={13} strokeWidth={2.4} />
                  Email checked
                </span>
              </div>
              <div className="ch-dr">
                <p className="ch-sub">Draft · written from 1 sourced fact</p>
                <p className="ch-txt">
                  <span className="ch-typed">{DRAFT}</span>
                  <i className="ch-caret" />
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
                Sent to Maya Chen · Tue 9:14
              </p>
              <div className="ch-reply">
                <div className="ch-row">
                  <span className="ch-av">MC</span>
                  <div>
                    <p className="ch-nm">Maya Chen replied</p>
                    <p className="ch-sub">Tue 11:02</p>
                  </div>
                </div>
                <p className="ch-txt">
                  Good timing. We&apos;re choosing a system this month. Does
                  Thursday work?
                </p>
              </div>
              <div className="ch-learn">
                <span className="ch-spark">
                  <Sparkles size={17} strokeWidth={1.8} />
                </span>
                <div className="ch-grow">
                  <p className="ch-nm">Learning engine</p>
                  <p className="ch-sub">Finance-lead job posts now rank higher</p>
                </div>
                <b className="ch-plus" data-tone="good">
                  +4
                </b>
              </div>
            </div>

            <span className="ch-env">
              <Mail size={20} strokeWidth={1.8} />
            </span>
            <svg className="ch-cur" width="22" height="26" viewBox="0 0 22 26">
              <path d="M2 2l18 11-8 1.5L8 23z" fill="#fff" stroke="#111" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
        <p className="v3note">An example workspace. Names, dates and numbers are illustrative.</p>
      </div>
    </section>
  );
}
