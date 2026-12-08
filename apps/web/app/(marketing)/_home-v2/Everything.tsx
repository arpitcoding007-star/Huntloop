import { Check } from "lucide-react";
import { LIVE } from "../_home/live";

/**
 * Everything Huntloop does (PLAN.md §3.5), in six groups. Each item is
 * built; one that is switched off in production says "soon" (the Exchange is
 * a preview behind HUNTLOOP_EXCHANGE). While research and sending are off
 * (`LIVE`), the note under the grid says so, as the FAQ does.
 */
type Item = string | { text: string; soon: true };

const GROUPS: readonly [string, readonly Item[]][] = [
  ["Find", ["Discover from your profile", "Research any company from its website", "Import a list", "Watch the sources you choose", "Saved views"]],
  ["Prove", ["A score with its working", "Fact, inference or unknown on every claim", "Evidence with its source and date", "Why now, in one sentence"]],
  ["Reach", ["Decision makers at each account", "Verified work emails", "Drafts written from the evidence", "Campaigns and follow-ups", "Send from Gmail or Outlook"]],
  ["Work", ["Needs you, ranked for today", "One inbox for replies", "Pipeline board", "Assignments across the team", "Projects for each market"]],
  ["Learn", ["Learns from every reply", "Changes tested against a held-back group", "An assistant that knows your business"]],
  [
    "Trust",
    [
      "Nothing sends without your approval",
      "Permissions you set one by one",
      "Your data stays in your workspace",
      { text: "Introductions through the Exchange", soon: true },
    ],
  ],
];

export function Everything() {
  return (
    <section className="v3" id="features">
      <div className="f">
        <div className="hd v3h">
          <h2>Everything Huntloop does.</h2>
        </div>
        <div className="ev">
          {GROUPS.map(([group, items]) => (
            <div key={group} className="v3card ev-g">
              <h3>{group}</h3>
              <ul>
                {items.map((item) => {
                  const text = typeof item === "string" ? item : item.text;
                  return (
                    <li key={text}>
                      <Check aria-hidden size={15} strokeWidth={2.2} />
                      <span>
                        {text}
                        {typeof item !== "string" && <span className="ev-soon"> · soon</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        {!LIVE && <p className="v3note">Built and tested. Research and sending are not switched on yet.</p>}
      </div>
    </section>
  );
}
