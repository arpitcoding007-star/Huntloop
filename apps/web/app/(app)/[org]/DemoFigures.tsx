import { FlaskConical } from "lucide-react";
import { Note } from "@huntloop/ui";

/**
 * States that *this screen's* figures are invented, in every configuration.
 *
 * Distinct from `DataSourceBanner`, and the distinction is the point.
 *
 * The banner answers "is this deployment connected to a database?" and
 * disappears when the answer is yes. That was sufficient while nothing was
 * connected. It stopped being sufficient the moment a real project was
 * migrated and seeded (FEAT-02): the opportunity screens began reading it, the
 * banner correctly went quiet — and the Command Center went on rendering `12
 * hot`, `180 discovered` and `2 meetings`, hard-coded, now with nothing at all
 * saying so.
 *
 * That is precisely the failure `DataSourceBanner`'s own comment warns about:
 * §7 pointed at ourselves, "a dashboard rendering invented pipeline numbers
 * with no marking". A connected database made it worse rather than better,
 * because it removed the only marking there was.
 *
 * So this one does not take a `DataSource` and has no quiet state. A screen
 * renders it when its numbers do not come from the database, and stops
 * rendering it on the commit that wires it up — which is a change a reviewer
 * can see, unlike a banner that silently stops appearing.
 */
export function DemoFigures({ what }: { what: string }) {
  /* A neutral Note, not a warning. Nothing is degraded: this is a fact about
     the screen, and painting it amber-orange spent the warm hue the brand
     uses for "act on this" on a sentence nobody can act on (the amber
     budget, tokens.css). The bold lead and the flask carry it. */
  return (
    <Note icon={FlaskConical} className="mx-auto w-full max-w-[1600px]">
      {/* One run of text rather than a wrapping row of three spans, so it
          reads as a sentence on a phone instead of a stack of fragments. The
          closing clause is what the shell's demo banner already says, so a
          phone, short of room, leaves it to the banner. */}
      <p className="min-w-0">
        <strong>Illustrative figures.</strong> {what}
        <span className="@max-2xl:hidden">
          {" "}
          Nothing on this screen describes a real company, and none of it is read from your
          database.
        </span>
      </p>
    </Note>
  );
}
