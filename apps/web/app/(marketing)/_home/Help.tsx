"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { Plus, Search } from "lucide-react";
import { HELP_TOPICS, type HelpItem } from "./help-items";
import { HELP_STEPS } from "./help-steps";

/**
 * Questions and answers, searchable and grouped by topic.
 *
 * Search matches every word typed, in the question or the answer, so "unsubscribe
 * link" finds the answer that mentions both. With a search, every match opens,
 * because a person who searched wants the answer, not another click. The
 * questions are real <details>, so the page reads without JavaScript and a
 * screen reader announces each as expandable.
 *
 * Search and topics sit in the left column under the heading, and the
 * questions alone in the right, so the most asked fit on one screen (owner,
 * 1 Dec 2026). On a narrow screen the columns stack in that order.
 */
export function Help({ items, intro }: { items: HelpItem[]; intro: ReactNode }) {
  const [query, setQuery] = useState("");
  /* "popular" (the default): the questions marked `top`. null: every question. */
  const [topic, setTopic] = useState<string | null>("popular");
  const searchId = useId();

  const words = useMemo(() => query.toLowerCase().split(/\s+/).filter(Boolean), [query]);
  const shown = useMemo(
    () =>
      items.filter(
        (i) =>
          /* A search always covers every question; only a chosen topic narrows it. */
          (topic === null || (topic === "popular" ? words.length > 0 || i.top : i.topic === topic)) &&
          words.every((w) => i.q.toLowerCase().includes(w) || i.a.toLowerCase().includes(w)),
      ),
    [items, topic, words],
  );
  const topics = HELP_TOPICS.filter((t) => items.some((i) => i.topic === t));
  const grouped =
    topic === "popular" && words.length === 0
      ? [{ t: "Most asked", list: shown }]
      : topics.map((t) => ({ t, list: shown.filter((i) => i.topic === t) })).filter((g) => g.list.length > 0);

  return (
    <div className="f faq help">
      <div className="hl">
        {intro}
        <label htmlFor={searchId} className="sr-only">
          Search the questions
        </label>
        <div className="hs">
          <Search aria-hidden className="size-[18px]" strokeWidth={1.8} />
          <input
            id={searchId}
            type="search"
            placeholder="Search the questions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="ht" role="group" aria-label="Filter by topic">
          <button type="button" aria-pressed={topic === "popular"} onClick={() => setTopic("popular")}>
            Popular
          </button>
          <button type="button" aria-pressed={topic === null} onClick={() => setTopic(null)}>
            All
          </button>
          {topics.map((t) => (
            <button key={t} type="button" aria-pressed={topic === t} onClick={() => setTopic(topic === t ? "popular" : t)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="hr">
        <p className="sm mut hc" aria-live="polite">
          {topic === "popular" && words.length === 0
            ? `${shown.length} most asked of ${items.length}. Search or pick a topic for the rest.`
            : shown.length === items.length
            ? `${items.length} questions`
            : shown.length === 0
              ? "No answers match. Try fewer or different words."
              : `${shown.length} of ${items.length} questions`}
        </p>
        {grouped.map(({ t, list }) => (
          <div key={t} className="hg">
            <h3>{t}</h3>
            {list.map(({ q, a }) => (
              <details key={q} open={words.length > 0 ? true : undefined}>
                <summary>
                  {q}
                  <Plus aria-hidden className="size-5" strokeWidth={1.8} />
                </summary>
                <p>{a}</p>
                {HELP_STEPS[q] && (
                  <ol className="hp" data-ordered={HELP_STEPS[q].ordered || undefined}>
                    {HELP_STEPS[q].steps.map(([Icon, label]) => (
                      <li key={label}>
                        <span aria-hidden>
                          <Icon size={20} strokeWidth={1.6} />
                        </span>
                        {label}
                      </li>
                    ))}
                  </ol>
                )}
              </details>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
