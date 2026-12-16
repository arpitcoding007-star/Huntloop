import type { ReactNode } from "react";
import { LIVE } from "../_home/live";
import "./pictures.css";

/**
 * Everything Huntloop does (PLAN.md §3.5), in six groups. Each is a small
 * picture of the feature at work and one sentence that covers the group
 * (owner, 15 Dec 2026: pictures, not 25 ticked lines). Every item named is
 * built; while research and sending are off (`LIVE`), the note under the grid
 * says so, as the FAQ does.
 *
 * Each picture is drawn finished. With motion it plays a few times once the
 * section is in view (pictures.css), then rests as drawn.
 */
const GROUPS: readonly { name: string; line: string; picture: ReactNode }[] = [
  {
    name: "Find",
    line: "From your profile, a company’s website, a list you import or the sources you watch.",
    picture: (
      <Scene>
        {[26, 46, 66].map((r) => (
          <circle key={r} cx="160" cy="75" r={r} className="pc-line" />
        ))}
        <g className="pc-sweep">
          <path d="M160 75 L160 9 A66 66 0 0 1 206.7 28.3 Z" className="pc-wash" />
          <path d="M160 75 L206.7 28.3" className="pc-ink" />
        </g>
        <circle cx="120" cy="48" r="5" className="pc-dim" />
        <circle cx="142" cy="118" r="5" className="pc-dim" />
        <circle cx="108" cy="92" r="5" className="pc-dim" />
        <circle cx="212" cy="96" r="5" className="pc-dim" />
        <circle cx="190" cy="42" r="8" className="pc-fill pc-pop" />
      </Scene>
    ),
  },
  {
    name: "Prove",
    line: "Every score shows its working, and every claim is a fact with its source and date, an inference or an unknown.",
    picture: (
      <Scene>
        <rect x="36" y="26" width="138" height="98" rx="12" className="pc-card" />
        <circle cx="56" cy="50" r="5" className="pc-good" />
        <rect x="70" y="46" width="84" height="8" rx="4" className="pc-bar" />
        <circle cx="56" cy="75" r="5" className="pc-ai" />
        <rect x="70" y="71" width="66" height="8" rx="4" className="pc-bar" />
        <circle cx="56" cy="100" r="4" className="pc-open" />
        <rect x="70" y="96" width="76" height="8" rx="4" className="pc-dash" />
        <path d="M158 50 H196 Q206 50 206 60 V66" pathLength={1} className="pc-ink pc-draw" />
        <rect x="192" y="68" width="92" height="50" rx="12" className="pc-card" />
        <rect x="206" y="82" width="46" height="8" rx="4" className="pc-fill" />
        <rect x="206" y="98" width="62" height="7" rx="3.5" className="pc-bar" />
      </Scene>
    ),
  },
  {
    name: "Reach",
    line: "The right person, a verified work email and a draft from the evidence, sent from your own Gmail or Outlook.",
    picture: (
      <Scene>
        <rect x="70" y="18" width="180" height="114" rx="12" className="pc-card" />
        <circle cx="94" cy="42" r="10" className="pc-tint" />
        <rect x="112" y="34" width="60" height="7" rx="3.5" className="pc-bar" />
        <rect x="112" y="46" width="84" height="6" rx="3" className="pc-bar" />
        <path d="M222 42 l5 5 l10 -11" className="pc-good-line" />
        {[68, 82, 96].map((y, i) => (
          <rect key={y} x="84" y={y} width={[152, 138, 86][i]} height="7" rx="3.5" className="pc-bar pc-type" style={{ animationDelay: `${i * 0.35}s` }} />
        ))}
        <rect x="194" y="106" width="44" height="18" rx="6" className="pc-fill pc-pop" />
      </Scene>
    ),
  },
  {
    name: "Work",
    line: "Today’s queue in order, one inbox, a pipeline board and a project for each market, shared with your team.",
    picture: (
      <Scene>
        {[40, 124, 208].map((x) => (
          <rect key={x} x={x} y="16" width="72" height="118" rx="12" className="pc-card" />
        ))}
        <rect x="48" y="26" width="56" height="26" rx="7" className="pc-bar" />
        <rect x="48" y="58" width="56" height="26" rx="7" className="pc-bar" />
        <rect x="132" y="26" width="56" height="26" rx="7" className="pc-bar" />
        <rect x="216" y="26" width="56" height="26" rx="7" className="pc-fill pc-move" />
      </Scene>
    ),
  },
  {
    name: "Learn",
    line: "It learns from replies and your edits, tests each change against a held-back group, and answers questions about your business.",
    picture: (
      <Scene>
        <path d="M40 124 H280" className="pc-line" />
        <path d="M48 108 L96 104 L144 102 L192 98 L262 95" className="pc-soft" />
        <path d="M48 108 L96 98 L144 84 L192 58 L256 32" pathLength={1} className="pc-ink pc-bold pc-draw" />
        <circle cx="258" cy="31" r="8" className="pc-fill pc-pop" />
      </Scene>
    ),
  },
  {
    name: "Trust",
    line: "New campaigns send nothing you have not approved, you set permissions one by one, and your data is kept apart from every other workspace.",
    picture: (
      <Scene>
        {[28, 63, 98].map((y, i) => (
          <g key={y}>
            <rect x="72" y={y + 5} width={[92, 72, 104][i]} height="9" rx="4.5" className="pc-bar" />
            <rect x="214" y={y} width="36" height="20" rx="10" className={i === 1 ? "pc-off" : "pc-fill"} />
            <circle cx={i === 1 ? 224 : 240} cy={y + 10} r="7" className={`pc-knob${i === 0 ? " pc-switch" : ""}`} />
          </g>
        ))}
      </Scene>
    ),
  },
];

function Scene({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 320 150" aria-hidden className="pc">
      {children}
    </svg>
  );
}

export function Everything() {
  return (
    <section className="v3" id="features">
      <div className="f">
        <div className="hd v3h">
          <h2>Everything Huntloop does.</h2>
        </div>
        <ul className="ev">
          {GROUPS.map((g) => (
            <li key={g.name} className="v3card ev-g">
              {g.picture}
              <h3>{g.name}</h3>
              <p>{g.line}</p>
            </li>
          ))}
        </ul>
        {!LIVE && <p className="v3note">Built and tested. Research and sending are not switched on yet.</p>}
      </div>
    </section>
  );
}
