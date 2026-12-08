import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Filter,
  Layers,
  PenLine,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  Users,
  Waypoints,
  type LucideIcon,
} from "lucide-react";
import type { ContinueTarget } from "../../../lib/data/destination";
import { FitZoom } from "./FitZoom";
import { LeadCard } from "./LeadCard";
import { StartLink } from "./StartLink";

/**
 * The home hero (owner, 9 Dec 2026: mockup option C, "we can use this and
 * remove the last loop section"). The headline and the call to action, then
 * the product as one picture: the six forward stages, the learning engine
 * under them, the blue lines that carry its decisions back to Discover and
 * Qualify, and the one company that came out of it called out over Qualify.
 * It replaced the self-playing tour and the separate loop section.
 *
 * The loop runs by itself once the page is drawn: each stage glows in turn,
 * the outcomes ride down into the engine, which glows while it learns, and
 * the decisions ride back up (v3.css, "The loop in motion"). Every pulse
 * travels on a line the picture already draws. Only on screen, never under
 * reduced motion.
 *
 * Wide screens get the diagram (cards over one SVG of connectors, in a fixed
 * box that zooms down a step at a time); tablets and phones get the same
 * parts as a column, with no lines. The counts are an example and the note
 * says so.
 */
const STAGES: readonly [string, string, LucideIcon][] = [
  ["Discover", "312 new", Search],
  ["Research", "267 read", Layers],
  ["Qualify", "84 fit", Filter],
  ["Find people", "186 contacts", Users],
  ["Reach out", "92 sent", Send],
  ["Track", "28 replies", BarChart3],
];

const ENGINE: readonly [string, LucideIcon][] = [
  ["Patterns found", Waypoints],
  ["Rules updated", SlidersHorizontal],
  ["Scores adjusted", BarChart3],
  ["Drafts improved", PenLine],
];

/* The diagram's geometry (design/mockups/landing/hero-options.mjs, option C). */
const W = 1248;
const GAP = 16;
const CW = (W - GAP * 5) / 6; // a stage's width
const CH = 116; // and height
const x = (i: number) => i * (CW + GAP);
const mid = (i: number) => x(i) + CW / 2;
const LW = 440; // the lead's card, over Qualify
const LH = 74;
const SY = 108; // the stages' top
const SB = SY + CH; // and bottom
const EY = SB + 76; // the engine's top
const EH = 100;
const EX = x(1) + 24; // the engine's left, under Research
const ER = x(5) + CW - 24; // and right, under Track
const EM = EY + EH / 2; // the engine's middle, where the line to Discover leaves
const H = EY + EH;
const TAG_Y = (SB + EY) / 2;

/* The paths the pulses ride: the same lines the SVG draws, start to end. */
const TO_DISCOVER = `M ${EX} ${EM} H ${mid(0) + 14} Q ${mid(0)} ${EM} ${mid(0)} ${EM - 14} V ${SB + 10}`;
const PULSES: readonly { d: string; back: boolean }[] = [
  { d: `M ${mid(4)} ${SB + 6} V ${EY - 6}`, back: false },
  { d: `M ${mid(5)} ${SB + 6} V ${EY - 6}`, back: false },
  { d: TO_DISCOVER, back: true },
  { d: `M ${mid(2)} ${EY - 4} V ${SB + 10}`, back: true },
];

const arrowUp = (cx: number) =>
  `M ${cx - 6} ${SB + 18} L ${cx} ${SB + 10} L ${cx + 6} ${SB + 18}`;
const arrowDown = (cx: number) =>
  `M ${cx - 6} ${EY - 14} L ${cx} ${EY - 6} L ${cx + 6} ${EY - 14}`;

function Stage({
  name,
  count,
  Icon,
  style,
  className = "lp-st",
}: {
  name: string;
  count: string;
  Icon: LucideIcon;
  style?: CSSProperties;
  className?: string;
}) {
  return (
    <li className={className} style={style}>
      <span aria-hidden className="lp-ic">
        <Icon size={17} />
      </span>
      <span className="lp-nm">{name}</span>
      <span className="lp-ct">{count}</span>
    </li>
  );
}

function Engine({ wide = false }: { wide?: boolean }) {
  return (
    <div className={wide ? "lp-en lh-en" : "lp-en"}>
      <div className="lp-eh">
        <span aria-hidden className="lp-spark">
          <Sparkles size={21} />
        </span>
        <div>
          <p className="lp-et">Learning engine</p>
          <p className="lp-es">
            Turns every outcome into a better next decision.
          </p>
        </div>
      </div>
      <ul className="lp-tiles">
        {ENGINE.map(([label, Icon], i) => (
          <li key={label} style={{ "--i": i } as CSSProperties}>
            <Icon aria-hidden size={17} />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Tag({
  children,
  blue = false,
  style,
}: {
  children: ReactNode;
  blue?: boolean;
  style?: CSSProperties;
}) {
  return (
    <span className={blue ? "lp-tag lp-blue" : "lp-tag"} style={style}>
      {children}
    </span>
  );
}

function Flow() {
  return (
    <div className="lh-flow">
      <FitZoom width={W} height={H}>
        <div className="lp-box" style={{ width: W, height: H }}>
          <svg
            aria-hidden
            width={W}
            height={H}
            viewBox={`0 0 ${W} ${H}`}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <g className="lp-mute">
              {[0, 1, 2, 3, 4].map((i) => {
                const cx = x(i) + CW + GAP / 2;
                return (
                  <path
                    key={i}
                    d={`M ${cx - 2} ${SY + CH / 2 - 4} L ${cx + 2} ${SY + CH / 2} L ${cx - 2} ${SY + CH / 2 + 4}`}
                  />
                );
              })}
              <path
                className="lh-dash"
                d={`M ${mid(2)} ${LH + 4} V ${SY - 6}`}
              />
              <path d={`M ${mid(4)} ${SB + 6} V ${EY - 8}`} />
              <path d={arrowDown(mid(4))} />
              <path d={`M ${mid(5)} ${SB + 6} V ${EY - 8}`} />
              <path d={arrowDown(mid(5))} />
            </g>
            <g className="lp-back">
              <path d={TO_DISCOVER} />
              <path d={arrowUp(mid(0))} />
              <path d={`M ${mid(2)} ${EY - 4} V ${SB + 12}`} />
              <path d={arrowUp(mid(2))} />
            </g>
          </svg>
          {PULSES.map((p, i) => (
            <span
              key={i}
              aria-hidden
              className={p.back ? "lp-pulse lp-pb" : "lp-pulse"}
              style={{ offsetPath: `path("${p.d}")` }}
            />
          ))}
          <LeadCard
            rotate
            style={{ left: mid(2) - LW / 2, top: 0, width: LW, height: LH }}
          />
          <ol className="lp-row" aria-label="Forward stages">
            {STAGES.map(([name, count, Icon], i) => (
              <Stage
                key={name}
                name={name}
                count={count}
                Icon={Icon}
                className={i === 0 || i === 2 ? "lp-st lp-land" : "lp-st"}
                style={
                  {
                    left: x(i),
                    top: SY,
                    width: CW,
                    height: CH,
                    "--i": i,
                  } as CSSProperties
                }
              />
            ))}
          </ol>
          <Tag style={{ left: (mid(4) + mid(5)) / 2, top: TAG_Y }}>
            <ArrowDown aria-hidden size={14} strokeWidth={2.2} />
            Outcomes in
          </Tag>
          <Tag
            blue
            style={{
              left: mid(0) + 16,
              top: TAG_Y,
              transform: "translateY(-50%)",
            }}
          >
            <ArrowUp aria-hidden size={14} strokeWidth={2.2} />
            Better decisions out
          </Tag>
          <div
            className="lp-at"
            style={{ left: EX, top: EY, width: ER - EX, height: EH }}
          >
            <Engine wide />
          </div>
        </div>
      </FitZoom>
    </div>
  );
}

/** Tablets and phones: the same parts in reading order, no lines. */
function Stack() {
  return (
    <div className="lp-stack">
      <LeadCard />
      <ol className="lp-grid" aria-label="Forward stages">
        {STAGES.map(([name, count, Icon]) => (
          <Stage key={name} name={name} count={count} Icon={Icon} />
        ))}
      </ol>
      <Tag>
        <ArrowDown aria-hidden size={14} strokeWidth={2.2} />
        Outcomes in
      </Tag>
      <Engine />
      <Tag blue>
        <ArrowUp aria-hidden size={14} strokeWidth={2.2} />
        Better decisions out, to Discover and Qualify
      </Tag>
    </div>
  );
}

export function LoopHero({ next }: { next: ContinueTarget | null }) {
  return (
    <section className="v3 lh" id="top">
      <div className="f">
        <div className="lh-top">
          <h1>Know who needs you before you reach out.</h1>
          <div className="lh-side">
            <p className="lead">
              Huntloop finds the companies with a dated, sourced reason to talk,
              drafts the first message for your approval, and learns from every
              reply.
            </p>
            <div className="row wrap">
              <StartLink next={next} />
              <a className="btn s" href="#problem">
                See it work
              </a>
              {/* Development only — see app/dev/onboarded/route.ts. `next build`
                  inlines NODE_ENV, so this link is dead code in every deployed
                  bundle; it must stay a comparison here for that to happen. */}
              {process.env.NODE_ENV === "development" && (
                <Link
                  href="/dev/onboarded"
                  prefetch={false}
                  className="hl-focusable rounded-sm border border-dashed border-line px-2 py-1 text-ui text-fg-muted max-sm:hidden"
                >
                  Dev: open onboarded workspace
                </Link>
              )}
            </div>
          </div>
        </div>
        <div className="lh-pic">
          <p className="sr-only">
            How Huntloop works: it discovers, researches and qualifies
            companies, finds the people, reaches out and tracks the replies. The
            outcomes feed a learning engine, which improves Discover and
            Qualify.
          </p>
          <Flow />
          <Stack />
        </div>
        <p className="v3note">
          An example workspace. The names and numbers are illustrative.
        </p>
      </div>
    </section>
  );
}
