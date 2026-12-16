import { Check, Pencil } from "lucide-react";
import { pickOf } from "../_site/picks";
import { CursorTour, type TourStep } from "./CursorTour";

/**
 * Approval (PLAN.md §3.3): a still copy of a draft waiting for a person.
 * Its buttons are a picture of buttons: plain spans in a hidden group, so
 * nobody tabs to a control that does nothing. The page's real call to
 * action is the header's and the closing's.
 *
 * A pointer shows the decision (CursorTour): it reads the line the draft
 * took from the evidence, checks what it was written from, and approves;
 * the button answers "Sent". The draft is for one of the site's picks
 * (_site/picks.ts), and the line it took is why this person: their own talk.
 */
const TOUR: TourStep[] = [
  { name: "read", to: ".ap-m", at: [0.5, 0.7], ms: 1700 },
  { name: "chip", to: ".ap-n", at: [0.35, 0.6], ms: 1600 },
  { name: "hover", to: ".ap-go", at: [0.45, 0.6], ms: 950, click: true },
  { name: "sent", ms: 2400 },
  { name: "", ms: 1400 },
];
const PICK = pickOf("tallis");

export function Approval() {
  return (
    <section className="v3" id="approve">
      <div className="f v3act">
        <div className="hd v3h">
          <h2>
            Nothing goes out
            <br /> until you say so.
          </h2>
          <p className="lead">The first message is written from the evidence. You decide.</p>
        </div>
        <CursorTour steps={TOUR}>
        <figure className="v3card v3pad" aria-label="An example draft, waiting for approval">
          <p className="v3eye">To {PICK.person.name}, {PICK.person.title} · {PICK.name}</p>
          <p className="ap-s">What would you keep?</p>
          <p className="ap-b">
            Hi Priya, I came across <mark className="ap-m">your talk on changing finance systems</mark>. With nine companies to
            close each month at Tallis, what would you keep, and what would you change first? I would be glad to compare
            notes, in fifteen minutes.
          </p>
          <div className="ap-f">
            <span aria-hidden className="ap-btns">
              <span className="ap-btn ap-go">
                <Check size={16} strokeWidth={2.2} />
                <span className="ap-l">Approve and send</span>
                <span className="ap-ok">Sent</span>
              </span>
              <span className="ap-btn ap-q">
                <Pencil size={15} />
                Edit
              </span>
            </span>
            <span className="v3tone ap-n" data-tone="ai">
              <i aria-hidden className="v3dot" />
              Written from 2 facts
            </span>
          </div>
        </figure>
        </CursorTour>
      </div>
    </section>
  );
}
