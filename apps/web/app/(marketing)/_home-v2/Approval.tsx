import { Check, Pencil } from "lucide-react";

/**
 * Approval (PLAN.md §3.3): a still copy of a draft waiting for a person.
 * Its buttons are a picture of buttons: plain spans in a hidden group, so
 * nobody tabs to a control that does nothing. The page's real call to
 * action is the header's and the closing's.
 */
export function Approval() {
  return (
    <section className="v3" id="approve">
      <div className="f v3act">
        <div className="hd v3h">
          <h2>
            Nothing goes out
            <br /> without you.
          </h2>
          <p className="lead">The first message is written from the evidence. You decide.</p>
        </div>
        <figure className="v3card v3pad" aria-label="An example draft, waiting for approval">
          <p className="v3eye">To Maya Chen, Head of Finance · Halden Health</p>
          <p className="ap-s">Your month-end</p>
          <p className="ap-b">
            Hi Maya, congratulations on the new role. The job post mentioned month-end runs on spreadsheets. If fixing
            that is on your list, I would be glad to show you how we handle it, in fifteen minutes.
          </p>
          <div className="ap-f">
            <span aria-hidden className="ap-btns">
              <span className="ap-btn ap-go">
                <Check size={16} strokeWidth={2.2} />
                Approve and send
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
      </div>
    </section>
  );
}
