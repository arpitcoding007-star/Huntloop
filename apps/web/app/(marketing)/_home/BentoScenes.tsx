"use client";

import { Check, Globe, Mail, MessageSquareReply, User, X } from "lucide-react";
import type { CSSProperties, FC, ReactNode } from "react";
import { ClaimBadge, PriorityBadge } from "@huntloop/ui";

/** 0 nothing approved, 1 finding accepted, 2 rule activated. */
export type Approved = 0 | 1 | 2;
/** `cycles`: rounds completed; `ruleOn`: a person turned the proposed rule on. */
type SceneProps = { approved: Approved; cycles: number; ruleOn: boolean; onApprove: () => void };

/*
 * The seven scenes. Each is told by delayed CSS animations (bento.css), so a
 * scene's script is the `--t` on its parts: the second, from the card
 * opening, at which each part arrives. Every part's resting style is its
 * finished state, so with reduced motion a scene simply shows how it ended.
 *
 * Timing (owner, 5 Dec 2026: "so it doesn't look unplanned"): words that set
 * the scene arrive at once, but a result arrives with the event that
 * produces it (`rt`, real time), never before it. Nothing waits on screen
 * as an empty slot or a 0: a figure appears when it starts counting.
 *
 * Each stage has its own motion: Discover sweeps, Research reads, Qualify
 * weighs, Find contacts branches, Reach out writes, Track moves along a
 * timeline, and Learn compares, then waits for a person.
 */

/**
 * The pace of every scene (owner, 6 Dec 2026: "very slow"): the script below
 * is written in its original seconds, and plays at PACE times that. Bento.tsx
 * STAGE_SECONDS is the length of a stage at this pace.
 */
export const PACE = 0.55;
/** Seconds of script, as a CSS time at PACE. */
const sec = (s: number) => `${+(s * PACE).toFixed(3)}s`;

/** `--t`: when a part arrives, in seconds of script from the card opening. */
const at = (t: number, more?: Record<string, string | number>) => ({ "--t": sec(t), ...more }) as CSSProperties;

/**
 * A number that counts up to `to`, arriving the moment it starts, so it
 * never sits at 0. `d`: how long the count runs. The figure itself is for
 * screen readers.
 */
function Count({ to, t, d, className = "", score }: { to: number; t: number; d?: number; className?: string; score?: boolean }) {
  return (
    <span className={`cnt a-beat ${score ? "two" : ""} ${className}`} style={at(t, { "--to": to, ...(d ? { "--cd": sec(d) } : {}) })}>
      <span className="sr-only">{to}</span>
      <span aria-hidden className="num" />
    </span>
  );
}

/* ── Discover: a sweep across three sources ─────────────────────────────── */

const LANES = ["Business database", "Job boards", "News and funding"] as const;
/** Where Northwind sits on the field, in percent. */
const NW = 63;
const SWEEP_START = 0.35;
const SWEEP = 2.4;
const sweptAt = (x: number) => SWEEP_START + (x / 100) * SWEEP;

/** Seeded, so the server and the browser draw the same field. */
function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
type Dot = { lane: number; x: number; y: number; tier: 0 | 1 | 2 };
const DOTS: Dot[] = (() => {
  const r = seeded(11);
  const out: Dot[] = [];
  for (let lane = 0; lane < 3; lane++)
    for (let k = 0; k < 15; k++) {
      const x = 4 + (k + 0.15 + r() * 0.7) * (92 / 15);
      if (Math.abs(x - NW) < 3.2) continue;
      out.push({ lane, x, y: 22 + r() * 56, tier: r() < (lane === 0 ? 0.32 : 0.14) ? 1 : 0 });
    }
  /* Northwind fits the profile and shows up in all three sources. Two other
     companies have a reason this week but are not the strongest fit. */
  out.push({ lane: 0, x: NW, y: 46, tier: 1 }, { lane: 1, x: NW, y: 50, tier: 2 }, { lane: 2, x: NW, y: 44, tier: 2 });
  out.push({ lane: 2, x: 27, y: 62, tier: 2 }, { lane: 1, x: 85, y: 34, tier: 2 });
  return out;
})();
/** Companies the approved rule lifts: finance roles soon after funding. */
const RULE_DOTS: Dot[] = [
  { lane: 1, x: 41, y: 64, tier: 2 },
  { lane: 2, x: 16, y: 76, tier: 2 },
];
/** Where the last round found reasons: the next sweep starts by looking there. */
const REMEMBERED = DOTS.filter((d) => d.tier === 2);
const dotAt = (d: Dot) => ({ left: `${d.x}%`, top: `${(d.lane * 100 + d.y) / 3}%` });

/** One hairline ring per completed round, as in the hub. */
function Rounds({ cycles }: { cycles: number }) {
  const n = Math.min(cycles, 4);
  return (
    <span className="rnd">
      <svg viewBox="-12 -12 24 24" aria-hidden>
        {Array.from({ length: n + 1 }, (_, k) => (
          <circle key={k} r={3 + k * 2.2} className={k === n ? "now" : undefined} />
        ))}
      </svg>
      Round {cycles + 1}
    </span>
  );
}

function Discover({ cycles, ruleOn }: SceneProps) {
  const link = sweptAt(NW) + 0.25;
  const dots = ruleOn ? [...DOTS, ...RULE_DOTS] : DOTS;
  return (
    <div className="sc-dis">
      <div className="dh2 a-up" style={at(0.05)}>
        <h4>Funded software companies, 50 to 200 people</h4>
        {cycles > 0 && <Rounds cycles={cycles} />}
      </div>
      <div className="fld" aria-hidden>
        {LANES.map((l, i) => (
          <div key={l} className="lane">
            <span className="a-fade" style={at(0.1 + i * 0.08)}>
              {l}
            </span>
          </div>
        ))}
        <div className="dots">
          {/* Later rounds: the places that paid off last time are marked
              before the sweep reaches them. */}
          {cycles > 0 &&
            REMEMBERED.map((d, k) => <i key={`m${k}`} className="mk" style={at(0.1 + k * 0.08, dotAt(d))} />)}
          {dots.map((d, k) => (
            <i key={k} className={`dt t${d.tier}${k >= DOTS.length ? " rl" : ""}`} style={at(sweptAt(d.x), dotAt(d))}>
              {d.tier === 2 && <b />}
            </i>
          ))}
          <span className="nwl" style={at(link, { left: `${NW}%` })} />
          <span className="nwt a-pop" style={at(link + 0.2, { left: `${NW}%` })}>
            Northwind
          </span>
        </div>
        <span className="scan" style={at(SWEEP_START, { "--d": sec(SWEEP) })} />
      </div>
      <div className="stats">
        {/* "Scanned" counts while the sweep runs; the other two arrive when it ends. */}
        <span className="a-fade" style={at(0.05)}>
          <Count to={880} t={SWEEP_START} d={SWEEP} /> <small>scanned</small>
        </span>
        <span className="a-beat" style={at(SWEEP_START + SWEEP + 0.05)}>
          <Count to={cycles > 0 ? 41 : 38} t={SWEEP_START + SWEEP + 0.05} /> <small>fit your profile</small>
        </span>
        <span className="a-beat hot" style={at(SWEEP_START + SWEEP + 0.3)}>
          <Count to={ruleOn ? 5 : 3} t={SWEEP_START + SWEEP + 0.3} /> <small>with a reason now</small>
        </span>
      </div>
      <div className="res a-wipe rt" style={at(3.4)}>
        <span>
          <b>Northwind Systems</b>
          <small>New Senior Accountant role, 3 days ago · Series B in October</small>
        </span>
        <span className="row">
          {ruleOn && (
            <span className="chip on a-pop" style={at(4)}>
              Your rule +6
            </span>
          )}
          <span className="chip on">Reason now</span>
        </span>
      </div>
      <p className="nt a-fade rt" style={at(4.1)}>
        “No in-house finance lead” cannot be searched for. Reported, not dropped.
      </p>
    </div>
  );
}

/* ── Research: reading the page, keeping what it says ──────────────────── */

function Research(_: SceneProps) {
  return (
    <div className="sc-res">
      <div className="doc a-up" style={at(0.05)}>
        <div className="url">
          <Globe aria-hidden className="size-[13px]" strokeWidth={1.8} />
          <span className="uh">northwind.example/careers</span>
          <span className="ok a-pop" style={at(0.5)}>
            Fetched
          </span>
        </div>
        <p className="dh">Senior Accountant, Northwind Systems</p>
        <i className="ln" style={{ width: "88%" }} />
        <i className="ln" style={{ width: "64%" }} />
        <p className="dtx">
          We closed our{" "}
          <mark style={at(1.3)}>
            Series B in October<sup>1</sup>
          </mark>{" "}
          and now operate three entities. You will{" "}
          <mark style={at(2.4)}>
            own month-end close across all of them<sup>2</sup>
          </mark>
          .
        </p>
        <i className="ln" style={{ width: "80%" }} />
        <i className="ln" style={{ width: "48%" }} />
        <span className="reader" style={at(0.4)} aria-hidden />
      </div>
      <ol className="clm">
        <li className="a-up rt" style={at(1.8)}>
          <span className="cn">1</span>
          <span>
            Raised a Series B in October
            <small>Quoted from the page</small>
          </span>
          <ClaimBadge kind="fact" size="md" />
        </li>
        <li className="a-up rt" style={at(2.9)}>
          <span className="cn">2</span>
          <span>
            Close depends on one person
            <small>Read from line 2, not stated</small>
          </span>
          <ClaimBadge kind="inference" size="md" />
        </li>
        <li className="a-up rt u" style={at(3.6)}>
          <span className="cn">?</span>
          <span>
            Current finance provider
            <small>Not on the page. Left unknown, not guessed.</small>
          </span>
          <ClaimBadge kind="unknown" size="md" />
        </li>
      </ol>
    </div>
  );
}

/* ── Qualify: eight dimensions, weighed in the open ─────────────────────── */

/** The eight scoring dimensions, clockwise from the top. `null` is Unknown. */
const DIMS: [string, number | null][] = [
  ["ICP fit", 90],
  ["Problem severity", 72],
  ["Evidence strength", 84],
  ["Trigger strength", 88],
  ["Trigger freshness", 95],
  ["Buying likelihood", 66],
  ["Product relevance", 80],
  ["Decision-maker access", null],
];
const RADAR = 92;
const px = (n: number) => Math.round(n * 100) / 100;
const vertex = (i: number, v: number) => {
  const a = ((-90 + i * 45) * Math.PI) / 180;
  return [px(((RADAR * v) / 100) * Math.cos(a)), px(((RADAR * v) / 100) * Math.sin(a))] as const;
};
const octagon = (v: number) => DIMS.map((_, i) => vertex(i, v).join(",")).join(" ");
const KNOWN = DIMS.map(([, v], i) => [i, v] as const).filter((d): d is readonly [number, number] => d[1] !== null);

function Qualify(_: SceneProps) {
  const unknown = DIMS.findIndex(([, v]) => v === null);
  return (
    <div className="sc-qua">
      <svg className="radar" viewBox="-112 -112 224 224" aria-hidden>
        {[25, 50, 75, 100].map((v) => (
          <polygon key={v} points={octagon(v)} className="ring" />
        ))}
        {DIMS.map(([name], i) => {
          const [x, y] = vertex(i, 100);
          return <line key={name} x1={0} y1={0} x2={x} y2={y} className={i === unknown ? "ax u" : "ax"} />;
        })}
        <polygon className="poly" style={at(0.5)} points={KNOWN.map(([i, v]) => vertex(i, v).join(",")).join(" ")} />
        {KNOWN.map(([i, v]) => {
          const [x, y] = vertex(i, v);
          return <circle key={i} className="vx a-pop" style={at(0.9 + i * 0.09)} cx={x} cy={y} r={3.4} />;
        })}
        {(() => {
          const [x, y] = vertex(unknown, 60);
          return (
            <g className="a-pop" style={at(1.7)}>
              <circle className="uq" cx={x} cy={y} r={9} />
              <text x={x} y={y + 3.6} textAnchor="middle" className="uqt">
                ?
              </text>
            </g>
          );
        })()}
      </svg>
      <div className="qr">
        <div className="sco">
          <Count to={92} t={1.1} score className="big" />
          <span className="sub">
            <span className="a-fade rt" style={at(1.1)}>
              Assessment 84
            </span>
            <span className="rl a-pop" style={at(3.2)}>
              Your rule +8
            </span>
          </span>
        </div>
        <span className="stamp" style={at(4.2)}>
          <PriorityBadge priority="hot" reason="Fits, with evidence from this week" />
        </span>
        <ul className="dims">
          {(
            [
              ["Trigger freshness", 95],
              ["ICP fit", 90],
              ["Buying likelihood", 66],
              ["Decision-maker", null],
            ] as const
          ).map(([name, v], k) => (
            <li key={name} className="a-up rt" style={at(1.4 + k * 0.25)}>
              <span>{name}</span>
              <i className={v === null ? "u" : undefined}>
                {v !== null && <b className="a-grow" style={at(1.5 + k * 0.25, { width: `${v}%` })} />}
              </i>
              {v === null ? <span className="mut">Unknown</span> : <b className="tn">{v}</b>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ── Find contacts: branching out, then confirming ──────────────────────── */

const PEOPLE = [
  { name: "Dana Okonkwo", role: "VP Finance", x: 22, y: 22, kind: "best" },
  { name: "Ines Marlow", role: "Chief Operating Officer", x: 78, y: 22, kind: "maybe" },
  { name: "Sam Reyes", role: "Controller", x: 78, y: 80, kind: "no" },
  { name: "info@ address", role: "Shared inbox", x: 22, y: 80, kind: "shared" },
] as const;

function Contacts(_: SceneProps) {
  return (
    <div className="sc-con">
      <div className="graph">
        <svg className="edges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {PEOPLE.map((p, k) => (
            <line
              key={p.name}
              className={`eg ${p.kind}`}
              style={at(0.3 + k * 0.18)}
              x1={50}
              y1={50}
              x2={p.x}
              y2={p.y}
            />
          ))}
        </svg>
        <span className="hub a-pop" style={at(0.05)}>
          Northwind
          <small className="a-fade" style={at(1.5)}>
            Looking for: finance leader
          </small>
        </span>
        {PEOPLE.map((p, k) => (
          <span
            key={p.name}
            className={`pn ${p.kind} a-pop`}
            style={at(0.55 + k * 0.18, { left: `${p.x}%`, top: `${p.y}%`, "--s": sec(1.9 + k * 0.22) })}
          >
            {p.kind === "shared" ? (
              <Mail aria-hidden className="av size-[26px] p-[6px]" strokeWidth={1.8} />
            ) : (
              <span className="av" aria-hidden>
                {p.name
                  .split(" ")
                  .map((w) => w[0])
                  .join("")}
              </span>
            )}
            <span>
              <b>{p.name}</b>
              <small>{p.role}</small>
            </span>
            {p.kind === "best" && (
              <span className="chip on tag a-pop" style={at(2.9)}>
                Best fit
              </span>
            )}
            {p.kind === "maybe" && (
              <span className="chip tag a-pop" style={at(3.1)}>
                Possible
              </span>
            )}
            {p.kind === "shared" && (
              <span className="chip tag a-pop" style={at(3.3)}>
                Rejected
              </span>
            )}
          </span>
        ))}
      </div>
      <div className="vfy a-up rt" style={at(3.6)}>
        <b>dana@northwind.example</b>
        <span className="steps">
          <span className="a-fade rt" style={at(3.9)}>
            <Check aria-hidden className="size-[14px]" strokeWidth={2.2} /> Found by one provider
          </span>
          <i className="a-grow" style={at(4.3)} />
          <span className="a-fade rt" style={at(4.7)}>
            <Check aria-hidden className="size-[14px]" strokeWidth={2.2} /> Confirmed by another
          </span>
        </span>
        <span className="a-pop" style={at(5.2)}>
          <ClaimBadge kind="fact" size="md" />
        </span>
      </div>
    </div>
  );
}

/* ── Reach out: written from the facts, held for a person ───────────────── */

const DRAFT: (string | { cite: number })[] = [
  "I", "saw", "Northwind", "is", "hiring", "a", "Senior", "Accountant", { cite: 1 }, "right", "after", "the", "Series",
  "B.", { cite: 2 }, "Ledgerline", "can", "run", "the", "month-end", "close", "while", "you", "recruit.",
];
const TYPE_START = 0.3;
/* Slow enough to read along (owner, 5 Dec 2026). */
const PER_WORD = 0.075;

function Reach(_: SceneProps) {
  let w = 0;
  const typed = TYPE_START + DRAFT.filter((p) => typeof p === "string").length * PER_WORD;
  return (
    <div className="sc-rea">
      <div className="mail a-up" style={at(0.05)}>
        <p className="mf">
          <span className="mut">From</span> Your own mailbox
        </p>
        <p className="mf">
          <span className="mut">To</span> Dana Okonkwo, VP Finance
        </p>
        <p className="mb">
          {DRAFT.map((p, k) => {
            if (typeof p !== "string")
              return (
                <sup key={k} className="ct a-pop" style={at(TYPE_START + w * PER_WORD + 0.1)}>
                  {p.cite}
                </sup>
              );
            const t = TYPE_START + w++ * PER_WORD;
            /* The caret is each word's ::after for that word's moment, so it
               walks along the sentence and blinks a while at the end. */
            return (
              <span key={k}>
                {k > 0 ? " " : ""}
                <span className={k === DRAFT.length - 1 ? "wd last" : "wd"} style={at(t)}>
                  {p}
                </span>
              </span>
            );
          })}
        </p>
        <p className="src">
          <span className="a-up rt" style={at(typed + 0.2)}>
            <sup>1</sup> Careers page, 3 days ago
          </span>
          <span className="a-up rt" style={at(typed + 0.4)}>
            <sup>2</sup> Funding news, October
          </span>
        </p>
        <ul className="chk">
          <li className="a-up rt" style={at(typed + 0.7)}>
            <Check aria-hidden className="size-[14px]" strokeWidth={2.2} /> Every claim cites a fact on file
          </li>
          <li className="a-up rt" style={at(typed + 0.9)}>
            <Check aria-hidden className="size-[14px]" strokeWidth={2.2} /> One-click unsubscribe link added
          </li>
        </ul>
      </div>
      <div className="rf">
        <span className="stk" aria-hidden>
          <span className="chip st w" style={at(0.2, { "--d": sec(typed - 0.1) })}>
            Drafting
          </span>
          <span className="chip st w" style={at(typed + 0.1, { "--d": sec(1.2) })}>
            Checking every claim
          </span>
          <span className="chip on st" style={at(typed + 1.3)}>
            Awaiting approval
          </span>
        </span>
        <span className="sr-only">Status: awaiting approval</span>
        <span className="gate a-up rt" style={at(typed + 1.5)}>
          <span className="pg">
            <User aria-hidden className="size-[15px]" strokeWidth={1.9} />
            <b style={at(typed + 1.7)} />
          </span>
          Sends only when a person approves
        </span>
      </div>
    </div>
  );
}

/* ── Track: a reply stops the sequence and moves the deal ───────────────── */

function Track(_: SceneProps) {
  return (
    <div className="sc-tra">
      <div className="tml" aria-hidden>
        <i className="rail" />
        <i className="run" style={at(0.4)} />
        <i className="rest" style={at(2.8)} />
        <span className="pt sent" style={{ left: "6%" }}>
          <i />
          <small>Sent, Mon</small>
        </span>
        <span className="pt rep a-pop" style={at(2.2, { left: "50%" })}>
          <i>
            <MessageSquareReply className="size-[13px]" strokeWidth={2} />
          </i>
          <small>Reply, Wed</small>
        </span>
        <span className="pt fu" style={at(2.9, { left: "94%" })}>
          <i>
            <X className="size-[11px]" strokeWidth={2.4} />
          </i>
          <small>
            <s>Follow-up, Fri</s>
          </small>
        </span>
      </div>
      {/* One slot: the sequence waiting, then the reply that ends the wait. */}
      <div className="bubs">
        <p className="wait" style={at(2.2)}>
          <span className="dot" aria-hidden />
          Waiting for a reply. Follow-up due Friday.
        </p>
        <blockquote className="bub a-beat" style={at(2.4)}>
          “We need multi-entity consolidation. Could we talk Tuesday?”
          <small>Dana Okonkwo, Wed 09:14</small>
        </blockquote>
      </div>
      <div className="pipe">
        {["Contacted", "Replied", "Meeting"].map((c) => (
          <span key={c} className="col">
            {c}
          </span>
        ))}
        <span className="card" style={at(3.4)}>
          <b>Northwind</b>
          <small>Dana Okonkwo</small>
        </span>
      </div>
      <p className="row wrap tg">
        <span className="chip a-pop" style={at(3)}>
          Sequence stopped
        </span>
        <span className="chip on a-pop" style={at(4.1)}>
          First in your queue
        </span>
        <span className="chip a-pop" style={at(4.5)}>
          Demand theme: multi-entity +1
        </span>
      </p>
    </div>
  );
}

/* ── Learn: a comparison, a proposal, and a person's decision ───────────── */

/** Replies on record: each round adds what it heard back. */
const EVIDENCE = 30;

function Learn({ approved, cycles, ruleOn, onApprove }: SceneProps) {
  const gate = (label: string) => (
    <button type="button" className="btn c" data-gate onClick={onApprove}>
      {label}
    </button>
  );
  /* A function, not a component: a component made here would be a new type
     on every render, and approving would replay every row's arrival. */
  const row = (k: number, label: string, children: ReactNode) => (
    <div className="lr a-up rt" style={at(2.5 + k * 0.15)}>
      <span>{label}</span>
      {children}
    </div>
  );
  const had = Math.min(EVIDENCE - 6, cycles * 6);
  const has = had + 6;
  /* A later round, with the rule a person turned on: the experiment reports. */
  const proven = ruleOn && approved === 0;
  const accepted = approved > 0 || ruleOn;
  const active = approved > 1 || ruleOn;
  return (
    <div className="sc-lea">
      <div className="evd" aria-label={`${has} replies on record, ${has - had} new this round`}>
        <span className="evs" aria-hidden>
          {Array.from({ length: EVIDENCE }, (_, k) => (
            <i key={k} className={k < had ? "o" : k < has ? "n" : undefined} style={k >= had && k < has ? at(0.2 + (k - had) * 0.12) : undefined} />
          ))}
        </span>
        <small>Replies on record, {has - had} new</small>
      </div>
      <div className="bars" aria-label="Reply rate: 18% after a finance role soon after funding, 6% for everyone else">
        <p className="a-fade" style={at(0.1)}>
          <span>Finance role soon after funding</span>
          <i>
            <b className="a-grow hi" style={at(1, { width: "72%" })} />
          </i>
          <Count to={18} t={1} className="pc" />
        </p>
        <p className="a-fade" style={at(0.25)}>
          <span>Everyone else</span>
          <i>
            <b className="a-grow" style={at(1.2, { width: "24%" })} />
          </i>
          <Count to={6} t={1.2} className="pc" />
        </p>
      </div>
      {/* The finding follows the bars that show it. */}
      <div className="a-up rt" style={at(2.1)}>
        <h4>Finance roles soon after funding led to replies.</h4>
        <p className="sec sm">{proven ? "Your rule raises these companies by 6." : "Proposed rule: raise these companies by 6."}</p>
      </div>
      <div className="lrs">
        {row(0, "Finding", accepted ? <span className="chip on">Accepted by you</span> : gate("Accept finding"))}
        {row(
          1,
          "Rule",
          active ? (
            <span className="chip on">Activated by you</span>
          ) : approved ? (
            gate("Activate rule")
          ) : (
            <span className="mut">Off</span>
          ),
        )}
        {row(
          2,
          "Test",
          proven ? (
            <span className="split vs">
              <i>
                <b />
              </i>
              Kept: beats the held-back group
            </span>
          ) : active ? (
            <span className="split">
              <i>
                <b />
              </i>
              Held back from 20% to measure it
            </span>
          ) : (
            <span className="mut">Starts when the rule is on</span>
          ),
        )}
        {row(
          3,
          "Next round",
          <span className={active ? undefined : "mut"}>
            {proven ? "Discover starts from it" : active ? "Kept only if the data agrees" : "Nothing changes yet"}
          </span>,
        )}
      </div>
    </div>
  );
}

export const SCENES: FC<SceneProps>[] = [Discover, Research, Qualify, Contacts, Reach, Track, Learn];

/*
 * A closed card's glyph: its scene drawn in a few hairlines, so a closed card
 * still says what happens inside. `.ac` marks the accent, blue once the
 * stage has run in this round.
 */
/* `x`: where the drawing starts, so every glyph sits on the text's left edge. */
const G = ({ x = 0, children }: { x?: number; children: ReactNode }) => (
  <svg className="gly" viewBox={`${x} 0 120 72`} aria-hidden>
    {children}
  </svg>
);
export const GLYPHS: ReactNode[] = [
  <G key="d" x={2}>
    {[14, 36, 58].map((y) => (
      <line key={y} x1={2} x2={118} y1={y + 11} y2={y + 11} className="hl" />
    ))}
    {[12, 30, 47, 66, 88, 104, 22, 54, 96, 40, 80, 110].map((x, k) => (
      <circle key={k} cx={x} cy={[8, 30, 52][k % 3]! + (k % 2) * 6} r={2} className="dm" />
    ))}
    <line x1={74} x2={74} y1={2} y2={70} className="ac dash" />
    <circle cx={74} cy={32} r={3.4} className="ac fl" />
    <circle cx={74} cy={56} r={3.4} className="ac fl" />
  </G>,
  <G key="r" x={8}>
    <rect x={8} y={4} width={62} height={64} rx={6} className="hl" />
    {[16, 26, 46, 56].map((y, k) => (
      <line key={y} x1={16} x2={[58, 46, 54, 40][k]} y1={y} y2={y} className="dm" />
    ))}
    <line x1={16} x2={52} y1={36} y2={36} className="ac thick" />
    <path d="M70 36 H84" className="ac" />
    <rect x={84} y={28} width={30} height={16} rx={8} className="ac" />
  </G>,
  <G key="q" x={4}>
    <polygon points={octagon(34)} transform="translate(36 36)" className="hl" />
    <polygon
      points={KNOWN.map(([i, v]) => vertex(i, v * 0.34).join(",")).join(" ")}
      transform="translate(36 36)"
      className="ac"
    />
    <text x={78} y={46} className="gt">
      92
    </text>
  </G>,
  <G key="c" x={13}>
    {[
      [20, 14],
      [100, 14],
      [100, 58],
      [20, 58],
    ].map(([x, y], k) => (
      <g key={k}>
        <line x1={60} y1={36} x2={x} y2={y} className={k === 0 ? "ac" : "dm"} />
        <circle cx={x} cy={y} r={6} className={k === 0 ? "ac bg" : "hl bg"} />
      </g>
    ))}
    <rect x={44} y={29} width={32} height={14} rx={7} className="hl bg" />
  </G>,
  <G key="o" x={6}>
    <rect x={6} y={6} width={108} height={60} rx={6} className="hl" />
    <line x1={6} x2={114} y1={20} y2={20} className="dm" />
    {[32, 42].map((y, k) => (
      <line key={y} x1={16} x2={k ? 70 : 98} y1={y} y2={y} className="dm" />
    ))}
    <line x1={73} x2={73} y1={37} y2={47} className="ac" />
    <rect x={16} y={52} width={34} height={8} rx={4} className="ac" />
  </G>,
  <G key="t" x={6}>
    <line x1={10} x2={60} y1={24} y2={24} className="dm thick" />
    <line x1={60} x2={110} y1={24} y2={24} className="dm dash" />
    <circle cx={10} cy={24} r={4} className="hl bg" />
    <circle cx={60} cy={24} r={5} className="ac fl" />
    <circle cx={110} cy={24} r={4} className="dm bg" />
    <rect x={22} y={42} width={76} height={18} rx={9} className="hl" />
  </G>,
  <G key="l" x={8}>
    <line x1={8} x2={84} y1={18} y2={18} className="ac thick" />
    <line x1={8} x2={34} y1={32} y2={32} className="dm thick" />
    <path d="M30 58 A12 12 0 1 1 46 58" className="hl" />
    <path d="M42 54 L46 58 L50 54" className="hl" />
    <rect x={62} y={46} width={50} height={16} rx={8} className="ac" />
  </G>,
];
