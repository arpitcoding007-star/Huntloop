import { Pencil } from "lucide-react";
import type { CSSProperties } from "react";

/**
 * Why trust it (owner, 10 Dec 2026): the two things only the old "Why
 * Huntloop" section said, as two cards side by side, no tabs. The rest of
 * that section (scores, approval, replies) is told by Proof, Approval and the
 * hero.
 *
 *   Memory   one lesson before and after (owner, 15 Dec): an edit, the note
 *            it became, the next draft. Each note says whether you wrote it
 *            or Huntloop concluded it (memories.source, user or derived), and
 *            you can edit it.
 *   Proof    every learned change is tested against a held-back group
 *            (packages/db/src/experiments.ts). A person decides what to keep;
 *            a change that does harm is reverted automatically unless the
 *            workspace turned that off.
 *
 * The bars grow once, when the section first comes into view (flow.css marks
 * it [data-seen]); with no script or reduced motion they are simply drawn.
 * Every note and number is an example, and the note says so.
 */
export function Trust() {
  return (
    <section className="v3" id="trust">
      <div className="f">
        <div className="hd">
          <h2>Built to be trusted.</h2>
          <p className="lead">It remembers what you teach it, and it tests every change before it keeps it.</p>
        </div>
        <div className="tr">
          <figure className="v3card v3pad tr-c" aria-label="An example of Huntloop's memory">
            <p className="v3eye">Memory</p>
            <h3 className="tr-t">It remembers your business.</h3>
            <p className="tr-b">Every note says who wrote it, and you can change or remove it.</p>
            {/* One lesson, in order: your edit, the note it became, the next draft. */}
            <ol className="tr-learn">
              <li>
                <span className="tr-k">You change a first line</span>
                <p>
                  <del>We are a leading finance platform.</del>
                  <ins>Your first joint month-end is three weeks away.</ins>
                </p>
                <p className="tr-by">
                  <span className="v3tone" data-tone="good">
                    <i aria-hidden className="v3dot" />
                    Written by you
                  </span>
                </p>
              </li>
              <li>
                <span className="tr-k">It keeps the lesson</span>
                <p>Open with their work, not with us.</p>
                <p className="tr-by">
                  <span className="v3tone" data-tone="ai">
                    <i aria-hidden className="v3dot" />
                    Concluded by Huntloop
                  </span>
                  <span aria-hidden className="tr-edit">
                    <Pencil size={13} />
                    Edit
                  </span>
                </p>
              </li>
              <li>
                <span className="tr-k">The next draft starts there</span>
                <p>
                  <mark>Nine companies to close each month</mark> is a lot for one team.
                </p>
              </li>
            </ol>
          </figure>

          <figure className="v3card v3pad tr-c" aria-label="An example of a learned change being tested">
            <p className="v3eye">Learning</p>
            <h3 className="tr-t">It proves what it learns.</h3>
            <p className="tr-b">
              A change it learns is tried on most companies and held back from the rest. You see the difference and decide; a
              change the data shows does harm is undone by itself. A small list
              often ends with no clear answer, and Huntloop says so.
            </p>
            <div className="tr-test">
              <p className="tr-h">
                <span className="tr-hn">Rank recent acquisitions higher</span>
                <span className="tr-hs">3,200 companies · 10 weeks</span>
              </p>
              <dl className="tr-bars">
                <div style={{ "--w": "94%" } as CSSProperties}>
                  <dt>With the change</dt>
                  <dd>
                    <span className="tr-bar tr-on">
                      <i />
                    </span>
                    <b>9.4%</b>
                  </dd>
                </div>
                <div style={{ "--w": "61%" } as CSSProperties}>
                  <dt>Held back</dt>
                  <dd>
                    <span className="tr-bar">
                      <i />
                    </span>
                    <b>6.1%</b>
                  </dd>
                </div>
              </dl>
              <p className="tr-cap">Replies: 241 of 2,560 with the change, 39 of 640 held back</p>
            </div>
            <ul className="tr-out">
              <li>
                <span className="v3tone" data-tone="good">
                  <i aria-hidden className="v3dot" />
                  More replies, and unlikely to be chance
                </span>
              </li>
              <li>
                <span className="v3tone" data-tone="good">
                  <i aria-hidden className="v3dot" />
                  Bounces and complaints: no rise
                </span>
              </li>
              <li>
                <span className="v3tone" data-tone="ai">
                  <i aria-hidden className="v3dot" />
                  Waiting for you to keep it
                </span>
              </li>
            </ul>
          </figure>
        </div>
        <p className="v3note">An example workspace. The notes and numbers are illustrative.</p>
      </div>
    </section>
  );
}
