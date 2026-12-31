import { ArrowRight } from "lucide-react";
import { ClaimBadge, ScoreSlab, type ClaimKind } from "@huntloop/ui";
import "./pick.css";
import type { Pick } from "./picks";

const TONE_WORD = { hot: "Hot", warm: "Warm", watch: "Watch" } as const;

const list = (ns: readonly number[]) =>
  ns.length === 1 ? `fact ${ns[0]}` : `facts ${ns.slice(0, -1).join(", ")} and ${ns[ns.length - 1]}`;

/**
 * One pick, answered in full: why this company, why now, why this person,
 * the facts with their sources, what was concluded and from which facts, what
 * is not known, and what to do about it. Used by the home page's Reasons and
 * by each use-case page. It lays itself out by its own width (a container
 * query, pick.css), not the screen's, because it sits beside a list on one
 * page and in a reading column on the other.
 */
export function PickCard({ pick: p, active = true }: { pick: Pick; active?: boolean }) {
  const rows: { mark?: number; what: string; source: string; kind: ClaimKind }[] = [
    ...p.facts.map((f, i) => ({ mark: i + 1, what: f.what, source: f.source, kind: "fact" as const })),
    { what: p.guess.text, source: `From ${list(p.guess.from)} · ${p.guess.confidence} confidence`, kind: "inference" },
    { what: p.unknown, source: "Looked for, not found", kind: "unknown" },
  ];
  return (
    <div className="pk">
      <div className="pk-top">
        <span aria-hidden className="pk-logo">
          {p.name[0]}
        </span>
        <div className="pk-grow">
          <h3 className="pk-name">{p.name}</h3>
          <p className="pk-line">{p.line}</p>
        </div>
        {/* As tall as the name beside it, so the card starts at its top edge. */}
        <ScoreSlab score={p.score} label="Fit" size="sm" active={active} className="pk-score" />
      </div>

      <p className="pk-what">{p.headline}</p>
      <p className="pk-src">
        <span className="pk-tone" data-tone={p.tone}>
          <i aria-hidden />
          {TONE_WORD[p.tone]}
        </span>
        <span>
          {p.word} · {p.source}, {p.when}
        </span>
      </p>

      <dl className="pk-why">
        <div>
          <dt>Why this company</dt>
          <dd>{p.company}</dd>
        </div>
        <div>
          <dt>Why now</dt>
          <dd>{p.now}</dd>
        </div>
        <div>
          <dt>Why this person</dt>
          <dd>
            <b>{p.person.name}</b>, {p.person.title}. {p.person.why}
          </dd>
        </div>
      </dl>

      <ul className="pk-ev" aria-label={`Evidence for ${p.name}`}>
        {rows.map((r) => (
          <li key={r.what}>
            <span className="pk-i">{r.mark}</span>
            <span className="pk-w">{r.what}</span>
            <span className="pk-s">{r.source}</span>
            <span className="pk-k">
              <ClaimBadge kind={r.kind} size="md" />
            </span>
          </li>
        ))}
      </ul>

      <p className="pk-next">
        <ArrowRight aria-hidden size={16} strokeWidth={2.2} />
        <span>
          <b>Next step.</b> {p.next}
        </span>
      </p>
    </div>
  );
}
