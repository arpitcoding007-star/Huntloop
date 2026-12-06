"use client";

import { BrandMark } from "@huntloop/ui";
import { Building2, Gem, GraduationCap, Pause, Play, Send, Target } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * The home hero's product tour, after dub.co's hero:
 * the words stay still, and under them the real workspace plays itself.
 *
 *   Needs you   companies with a dated, sourced reason arrive in the list
 *   Evidence    the cursor opens the score: every point shows its source
 *   Outreach    a draft cites those facts and waits on Approve, never "Sent"
 *
 * Each tab is a scene of timed steps; the tour moves on by itself and the
 * tabs jump to a scene. A drawn cursor glides to whatever the step points at.
 * Plain elements and CSS motion: no canvas. It waits off screen, in a hidden
 * tab and when paused. Reduced motion shows each scene's last frame and
 * leaves the tabs to the visitor. Every company and person is invented.
 */

type SceneKey = "needs" | "evidence" | "outreach";
const SCENES: { key: SceneKey; label: string; steps: number[] }[] = [
  { key: "needs", label: "Needs you", steps: [450, 500, 500, 900, 2200] },
  { key: "evidence", label: "Evidence", steps: [1000, 280, 600, 3000, 900] },
  { key: "outreach", label: "Outreach", steps: [600, 750, 750, 750, 900, 1700, 2600] },
];

const ROWS = [
  { name: "Halden Health", reason: "Hiring a Head of Finance", source: "Job post · 3 days ago", score: 92 },
  { name: "Orbitline", reason: "Raised a Series B", source: "Press release · yesterday", score: 90 },
  { name: "Tallis Group", reason: "Named a new CRO", source: "Company blog · 4 days ago", score: 88 },
];
const FACTS = [
  { n: 1, text: "First finance hire, posted 3 days ago", source: "careers.haldenhealth.com" },
  { n: 2, text: "Closed a $24M round yesterday", source: "Press release" },
  { n: 3, text: "Runs month-end on spreadsheets", source: "Job post, line 14" },
];
const BARS = [
  { label: "Fit", value: 94 },
  { label: "Timing", value: 97 },
  { label: "Reach", value: 81 },
];
const DRAFT = [
  <>
    Hi Dana, saw Halden is hiring its first Head of Finance<sup>1</sup>.
  </>,
  <>
    With the $24M round closed yesterday<sup>2</sup>, reporting usually comes first.
  </>,
  <>We help finance teams at your stage close the month in under five days.</>,
  <>Worth a short call next week?</>,
];
const NAV = [
  { key: "needs", label: "Needs you", Icon: Target },
  { key: "opps", label: "Opportunities", Icon: Gem },
  { key: "companies", label: "Companies", Icon: Building2 },
  { key: "outreach", label: "Outreach", Icon: Send },
  { key: "learn", label: "Learn", Icon: GraduationCap },
] as const;

/** The corner radius of the window, and how wide each S-curve into the
    recess runs. tour.css rounds `.t-win` with the same EDGE_R. */
const EDGE_R = 14;
const CURVE = 56;

/**
 * The window's outline, in its own pixels: a rounded rectangle whose top
 * edge runs down into a recess, `d` deep, and back up, each way along one
 * smooth S-curve. The recess's flat floor runs from `s` to `t`, where the
 * tabs begin and end; a curve shortens when the window has no room for it.
 * With no depth (`d` 0: a phone, where the tabs sit above the window) it is
 * the plain rounded rectangle. `e` in from the box: half a pixel, so the
 * 1px hairline is not clipped; a pixel, for a clip that keeps a pane's own
 * fill off the hairline. `ox` shifts it into a pane's coordinates.
 */
function outline(w: number, h: number, s: number, t: number, d: number, e = 0.5, ox = 0) {
  const R = EDGE_R;
  const r = R - e;
  const X = (v: number) => +(v - ox).toFixed(2);
  if (d <= 0) {
    return `M${X(e)} ${R}A${r} ${r} 0 0 1 ${X(R)} ${e}H${X(w - R)}A${r} ${r} 0 0 1 ${X(w - e)} ${R}V${h - R}A${r} ${r} 0 0 1 ${X(w - R)} ${h - e}H${X(R)}A${r} ${r} 0 0 1 ${X(e)} ${h - R}Z`;
  }
  const a = Math.max(R + 2, s - CURVE);
  const b = Math.min(w - R - 2, t + CURVE);
  const y = d - e;
  return [
    `M${X(e)} ${R}`,
    `A${r} ${r} 0 0 1 ${X(R)} ${e}`,
    `H${X(a)}`,
    `C${X((a + s) / 2)} ${e} ${X((a + s) / 2)} ${y} ${X(s)} ${y}`,
    `H${X(t)}`,
    `C${X((t + b) / 2)} ${y} ${X((t + b) / 2)} ${e} ${X(b)} ${e}`,
    `H${X(w - R)}`,
    `A${r} ${r} 0 0 1 ${X(w - e)} ${R}`,
    `V${h - R}`,
    `A${r} ${r} 0 0 1 ${X(w - R)} ${h - e}`,
    `H${X(R)}`,
    `A${r} ${r} 0 0 1 ${X(e)} ${h - R}`,
    "Z",
  ].join("");
}

export function ProductTour() {
  const [scene, setScene] = useState(0);
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [inView, setInView] = useState(true);
  /* What the cursor is resting on: set when it arrives, cleared as it leaves. */
  const [hot, setHot] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const winRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const capRef = useRef<HTMLDivElement>(null);
  const edgeRef = useRef<SVGPathElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const lastRef = useRef(0);
  /* True from the moment the cursor sets off until its glide ends. */
  const glidingRef = useRef(false);

  // The window's silhouette: one outline whose top edge dips around the
  // tabs, drawn from where the tabs actually sit, so fill and hairline
  // share every curve.
  useLayoutEffect(() => {
    const win = winRef.current;
    const cap = capRef.current;
    const edge = edgeRef.current;
    if (!win || !cap || !edge) return;
    const draw = () => {
      // Layout pixels, not screen pixels. A section arriving on the snap is
      // scaled a little (snap.css), and an outline measured mid-scale was
      // drawn that much small and stayed so: the rows and their scores ran
      // past its right edge (owner, 7 Dec 2026). `k` undoes any transform.
      const box = win.getBoundingClientRect();
      const k = box.width > 0 ? win.offsetWidth / box.width : 1;
      const w = { width: win.offsetWidth, height: win.offsetHeight };
      const c = cap.getBoundingClientRect();
      const cs = getComputedStyle(cap);
      const pad = parseFloat(cs.paddingLeft) || 0;
      // On a phone the tabs sit above the window (tour.css): no recess.
      const depth = cs.position === "absolute" ? cap.offsetHeight : 0;
      const st = (c.left - box.left) * k + pad - 6;
      const en = (c.right - box.left) * k - pad + 6;
      edge.setAttribute("d", outline(w.width, w.height, st, en, depth));
      // The recess's real depth, so the opened score starts below it.
      win.style.setProperty("--dip", `${depth}px`);
      // The panes are clipped to the same silhouette, a pixel inside the
      // hairline, so their dividers and the opened score run up to the edge.
      for (const pane of win.querySelectorAll<HTMLElement>(":scope > .side, :scope > .main")) {
        const ox = (pane.getBoundingClientRect().left - box.left) * k;
        pane.style.clipPath = `path("${outline(w.width, w.height, st, en, depth, 1, ox)}")`;
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(win);
    ro.observe(cap);
    return () => ro.disconnect();
  }, []);

  // The tabs' one thumb, liquid: it glides to the chosen tab, its leading
  // edge first and its trailing edge after (tour.css, by data-dir), so it
  // stretches toward the next scene and settles there.
  useLayoutEffect(() => {
    const tabs = tabsRef.current;
    const thumb = thumbRef.current;
    if (!tabs || !thumb) return;
    const place = () => {
      const on = tabs.querySelectorAll<HTMLElement>("[role=tab]")[scene];
      if (!on) return;
      thumb.style.left = `${on.offsetLeft}px`;
      thumb.style.right = `${tabs.clientWidth - on.offsetLeft - on.offsetWidth}px`;
    };
    thumb.dataset.dir = scene > lastRef.current ? "r" : scene < lastRef.current ? "l" : "";
    lastRef.current = scene;
    place();
    tabs.dataset.ready = "";
    const ro = new ResizeObserver(() => {
      thumb.dataset.dir = "";
      place();
    });
    ro.observe(tabs);
    return () => ro.disconnect();
  }, [scene]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      setReduced(true);
      setStep(SCENES[0].steps.length - 1);
    }
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(Boolean(e?.isIntersecting)));
    io.observe(el);
    const vis = () => setInView(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", vis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);

  // The clock: one step at a time, then the next scene.
  useEffect(() => {
    if (paused || reduced || !inView) return;
    const steps = SCENES[scene].steps;
    const t = window.setTimeout(() => {
      if (step < steps.length - 1) setStep(step + 1);
      else {
        setScene((scene + 1) % SCENES.length);
        setStep(0);
      }
    }, steps[step]);
    return () => clearTimeout(t);
  }, [scene, step, paused, reduced, inView]);

  const key = SCENES[scene].key;
  const rows = key === "needs" ? Math.min(step, 3) : 3;
  const selected = key === "evidence";
  const pressed = key === "evidence" && step === 1;
  const panel = key === "evidence" && step >= 2;
  const facts = key === "evidence" && step >= 3;
  const lines = key === "outreach" ? Math.min(step, 4) : 0;
  const approve = key === "outreach" && step >= 5;
  const reply = key === "outreach" && step >= 6;
  const target =
    key === "needs" ? (step >= 4 ? "row" : "rest") : key === "evidence" ? (step >= 3 ? "fact" : "score") : step >= 5 ? "approve" : "draft";
  /* Whatever the cursor has reached lights up, and only once it is there:
     a highlight that ran ahead of the pointer read as the page acting on its
     own. */
  const at = (c: string) => hot === c && target === c;
  /* The moments the cursor presses: a row, the score, Approve. Also only on arrival. */
  const click = at(target) && (pressed || (key === "needs" && step === 4) || (key === "outreach" && step === 5));

  // The cursor glides to whatever this step points at.
  useLayoutEffect(() => {
    const win = winRef.current;
    const cur = cursorRef.current;
    if (!win || !cur) return;
    const place = () => {
      const t = win.querySelector<HTMLElement>(`[data-c="${target}"]`);
      const w = win.getBoundingClientRect();
      const r = t?.getBoundingClientRect();
      const x = r ? Math.round(r.left - w.left + r.width * 0.6) : w.width - 60;
      const y = r ? Math.round(r.top - w.top + r.height * 0.55) : w.height - 40;
      const next = `translate(${x}px, ${y}px)`;
      if (reduced) {
        glidingRef.current = false;
        setHot(target);
      } else if (cur.style.transform !== next) {
        glidingRef.current = true;
        setHot(null);
      } else if (!glidingRef.current) {
        // Already there (a later step on the same target, a resize): no
        // glide, so no transitionend to wait for.
        setHot(target);
      }
      cur.style.transform = next;
      // The "You" tag hangs below and right of the arrow; near the right
      // edge it moves to the left, so it never runs off the window.
      const tw = cur.querySelector<HTMLElement>(".t-you")?.offsetWidth ?? 36;
      cur.toggleAttribute("data-left", x + 15 + tw + 8 > w.width);
    };
    place();
    const arrived = (e: TransitionEvent) => {
      if (e.target !== cur || e.propertyName !== "transform") return;
      glidingRef.current = false;
      setHot(target);
    };
    cur.addEventListener("transitionend", arrived);
    const ro = new ResizeObserver(place);
    ro.observe(win);
    return () => {
      ro.disconnect();
      cur.removeEventListener("transitionend", arrived);
    };
  }, [target, scene, step, panel, reduced]);

  const choose = (i: number) => {
    setScene(i);
    setStep(reduced ? SCENES[i].steps.length - 1 : 0);
  };

  return (
    <div ref={rootRef} className="tour">
      <div ref={capRef} className="t-cap">
        <div ref={tabsRef} className="tabs" role="tablist" aria-label="See Huntloop work">
          <span ref={thumbRef} className="t-thumb" aria-hidden="true">
            {!reduced && (
              <span
                key={`${scene}-${paused}`}
                className="prog"
                style={{
                  animationDuration: `${SCENES[scene].steps.reduce((a, b) => a + b, 0)}ms`,
                  animationPlayState: paused || !inView ? "paused" : "running",
                }}
              />
            )}
          </span>
          {SCENES.map((s, i) => (
            <button
              key={s.key}
              type="button"
              role="tab"
              aria-selected={scene === i}
              className={scene === i ? "t-on" : undefined}
              onClick={() => choose(i)}
            >
              <span key={scene === i ? "on" : "off"} className="t-dot" aria-hidden="true" />
              {s.label}
            </button>
          ))}
        </div>
        {!reduced && (
          <button type="button" className="pz" aria-label={paused ? "Play the tour" : "Pause the tour"} onClick={() => setPaused(!paused)}>
            {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          </button>
        )}
      </div>

      <div ref={winRef} className="t-win" aria-hidden="true">
        <svg className="t-edge" aria-hidden="true">
          <path ref={edgeRef} />
        </svg>
        <aside className="side">
          <p className="ws">
            <BrandMark className="bm" />
            Acme Revenue
          </p>
          <ul>
            {NAV.map(({ key: k, label, Icon }) => {
              const active = k === "outreach" ? key === "outreach" : k === "needs" && key !== "outreach";
              return (
                <li key={k} className={active ? "t-on" : undefined}>
                  <Icon />
                  {label}
                  {k === "needs" && rows > 0 && <b key={rows}>{rows}</b>}
                  {k === "learn" && reply && <b key="l">1</b>}
                </li>
              );
            })}
          </ul>
        </aside>

        <div className="main">
          {key !== "outreach" ? (
            <div className="view" key="list">
              <header>
                <h4>Needs you</h4>
                <p>{rows} {rows === 1 ? "company" : "companies"} with a reason this week</p>
              </header>
              <ul className="rows">
                {ROWS.slice(0, rows).map((r, i) => (
                  <li key={r.name} className={i === 0 && (selected || at("row")) ? "sel" : undefined} data-c={i === 0 ? "row" : undefined}>
                    <span className="t-nm">
                      <b>{r.name}</b>
                      <span>
                        {r.reason} · {r.source}
                      </span>
                    </span>
                    <span className={`t-sc${i === 0 && pressed && at("score") ? " press" : ""}${i === 0 && (panel || at("score")) ? " open" : ""}`} data-c={i === 0 ? "score" : undefined}>
                      {r.score}
                    </span>
                  </li>
                ))}
              </ul>
              {panel && (
                <section className="why">
                  <h5>
                    Why 92 <span>Halden Health</span>
                  </h5>
                  <div className="t-bars">
                    {BARS.map((b) => (
                      <p key={b.label}>
                        <span>{b.label}</span>
                        <i>
                          <i style={{ width: facts ? `${b.value}%` : "0%" }} />
                        </i>
                        <b>{b.value}</b>
                      </p>
                    ))}
                  </div>
                  <ol className={facts ? "in" : undefined}>
                    {FACTS.map((f) => (
                      <li key={f.n} data-c={f.n === 1 ? "fact" : undefined} className={f.n === 1 && at("fact") ? "hot" : undefined}>
                        <b>{f.n}</b>
                        <span>
                          {f.text}
                          <small>{f.source}</small>
                        </span>
                      </li>
                    ))}
                  </ol>
                  <p className="unk">1 unknown: who owns the budget. Shown, not guessed.</p>
                </section>
              )}
            </div>
          ) : (
            <div className="view draft" key="draft">
              <header>
                <h4>Draft to Dana Ruiz</h4>
                <p>Incoming CFO, Halden Health · from 2 sources</p>
              </header>
              <div className={at("draft") ? "body hot" : "body"} data-c="draft">
                <p className="t-sub">Your first finance hire</p>
                {DRAFT.map((l, i) => (
                  <p key={i} className={i < lines ? "in" : undefined}>
                    {l}
                  </p>
                ))}
              </div>
              <footer>
                <span className="t-src">
                  <sup>1</sup> Job post, 3 days ago · <sup>2</sup> Press release, yesterday
                </span>
                <span className="act">
                  <span className="t-wait">
                    <i />
                    Waiting for you
                  </span>
                  <span className="b">Edit</span>
                  <span className={`b p${approve && at("approve") ? " hov" : ""}`} data-c="approve">
                    Approve
                  </span>
                </span>
              </footer>
              {reply && (
                <div className="toast">
                  <b>Dana replied</b> “Thursday works.” Hiring posts under 14 days now count for more.
                </div>
              )}
            </div>
          )}
        </div>

        {/* A collaborator's pointer: the visitor, working through the tour.
            It presses on a click: the row, the score, Approve. */}
        <div ref={cursorRef} className={click ? "cur down" : "cur"}>
          {click && (pressed || (key === "needs" && step === 4)) && <span className="t-ring" />}
          <svg viewBox="0 0 24 24">
            <path d="M4.2 3.1 20.4 10.3 13.2 12.7 10.6 20.2Z" />
          </svg>
          <span className="t-you">You</span>
        </div>
      </div>

      <p className="sr-only">
        A short tour of the Huntloop workspace: companies with a dated, sourced reason appear under Needs you; opening a
        score shows the facts behind it, each with its source; and a draft built from those facts waits for your approval.
        Companies and people are invented.
      </p>
    </div>
  );
}
