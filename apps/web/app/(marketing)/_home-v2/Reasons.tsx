"use client";

import { type KeyboardEvent, useRef, useState } from "react";
import { PickCard } from "../_site/PickCard";
import { PICKS, SELLER } from "../_site/picks";

/**
 * The few with a reason, opened up (10 Dec 2026): the funnel above ends on six
 * dots, and these are the six. Six different kinds of event, so the page stops
 * saying "they are hiring" six times, and for each one the whole answer
 * (PickCard.tsx).
 *
 * A tab list: the arrows move between companies, and only the chosen card is
 * read out. Every card is drawn in the same cell, so the section is as tall as
 * the longest and nothing below it moves when you choose another.
 */
export function Reasons() {
  const [on, setOn] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const go = (e: KeyboardEvent) => {
    const n = PICKS.length;
    const moves: Record<string, number> = {
      ArrowDown: (on + 1) % n,
      ArrowRight: (on + 1) % n,
      ArrowUp: (on + n - 1) % n,
      ArrowLeft: (on + n - 1) % n,
      Home: 0,
      End: n - 1,
    };
    const to = moves[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setOn(to);
    tabs.current[to]?.focus();
  };

  return (
    <section className="v3" id="reasons">
      <div className="f">
        <div className="hd">
          <h2>Six companies, six different reasons.</h2>
          <p className="lead">
            Each pick says why this company, why now and why this person, with the source of every fact and what Huntloop
            could not find out.
          </p>
        </div>
        <div className="rs">
          {/* The handler serves the buttons inside: the list itself never takes focus. */}
          {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus */}
          <div className="rs-l" role="tablist" aria-label="Six example companies" onKeyDown={go}>
            {PICKS.map((p, i) => (
              <button
                key={p.slug}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`rs-t-${p.slug}`}
                aria-controls={`rs-p-${p.slug}`}
                aria-selected={i === on}
                tabIndex={i === on ? 0 : -1}
                className="rs-b"
                onClick={() => setOn(i)}
              >
                <span className="rs-n">{p.name}</span>
                <span className="rs-k" data-tone={p.tone}>
                  <i aria-hidden className="v3dot" />
                  {p.word}
                </span>
                <span className="rs-h">{p.headline}</span>
              </button>
            ))}
          </div>
          <div className="v3card rs-c">
            {PICKS.map((p, i) => (
              <div
                key={p.slug}
                role="tabpanel"
                id={`rs-p-${p.slug}`}
                aria-labelledby={`rs-t-${p.slug}`}
                className="rs-p"
                data-on={i === on || undefined}
              >
                <PickCard pick={p} active={i === on} />
              </div>
            ))}
          </div>
        </div>
        <p className="v3note">An example workspace that sells {SELLER}. The companies, people and sources are invented.</p>
      </div>
    </section>
  );
}
