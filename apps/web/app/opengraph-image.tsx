import { ImageResponse } from "next/og";
import { BRAND_MARK_DOT_R, BRAND_MARK_PATH, BRAND_MARK_STROKE } from "@huntloop/ui/brand";

/**
 * The Open Graph card.
 *
 * ── Why generated rather than a PNG in `public/` ─────────────────────────
 *
 * `app/layout.tsx` deliberately shipped no `images` on either card, with a
 * note explaining why: a card pointing at a nonexistent asset renders worse
 * than one with no image, because the scraper fetches a 404 and some clients
 * cache the failure. That was the right call while there was no asset. It
 * left the product with no card at all, which is the other failure.
 *
 * Generating it here removes the choice between the two. There is no binary
 * to commit, nothing to re-export when the wordmark changes, and the colours
 * cannot drift from the design system because they are the same hex values
 * `tokens.css` declares — restated as literals only because Satori resolves
 * no CSS variables and no external stylesheet.
 *
 * ── Why it says what it says ─────────────────────────────────────────────
 *
 * A social card is read at thumbnail size in a feed, so it gets the
 * position and nothing else. The three claim labels are the product's actual
 * argument — fact, inference, unknown, never allowed to look alike — and
 * rendering them in the palette they carry in the app makes the card a small
 * true sample of the interface rather than a decorated logo.
 */
export const runtime = "edge";
export const alt =
  "Huntloop: know who needs you before you reach out. Every score shows its working.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/* Dark theme's leaves from packages/ui/src/tokens.css (the colour board's
   neutral ladder, Monochrome & Amber). Satori has no access to the stylesheet, so these are
   copies; they are the only copies in the codebase and they are here because
   the alternative is no card. The two AI values are the theme's 16% / 32%
   washes of the violet #A78BFA, flattened onto the canvas. */
const CANVAS = "#111111";
const RAISED = "#1b1b1b";
const BORDER = "#2c2c2c";
const TEXT = "#ededed";
const SECONDARY = "#bdbdbd";
/* Green is a verified fact, violet is the model; grey is nothing on file. */
const FACT = "#4ade80";
const FACT_SURFACE = "#12241a";
const FACT_BORDER = "#1f4a31";
const AI_TEXT = "#c4b5fd";
const AI_SURFACE = "#26222f";
const AI_BORDER = "#41385c";
/* The target on dark: the brand amber, --hl-mark-dot. */
const MARK_DOT = "#f2b85c";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: CANVAS,
          padding: 72,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          {/* The mark alone — the logo board's rule for the favicon, the app
              icon and this card — from the same geometry BrandMark renders. */}
          <svg width="56" height="56" viewBox="0 0 32 32">
            <path
              d={BRAND_MARK_PATH}
              fill="none"
              stroke={TEXT}
              strokeWidth={BRAND_MARK_STROKE}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="16" cy="16" r={BRAND_MARK_DOT_R} fill={MARK_DOT} />
          </svg>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              color: TEXT,
              fontSize: 68,
              fontWeight: 600,
              lineHeight: 1.1,
              letterSpacing: "-0.04em",
              maxWidth: 900,
            }}
          >
            Know who needs you before you reach out.
          </div>
          <div style={{ color: SECONDARY, fontSize: 28, lineHeight: 1.4, maxWidth: 820 }}>
            Every score shows its working. Every claim names its source. When we
            don&rsquo;t know, we say so.
          </div>
        </div>

        {/* The three kinds of thing the product distinguishes, in the colours
            it distinguishes them with. Green is a source-verified fact,
            blue is model output, gray is nothing on file. */}
        <div style={{ display: "flex", gap: 12 }}>
          <Chip label="FACT" color={FACT} background={FACT_SURFACE} border={FACT_BORDER} />
          <Chip label="INFERENCE" color={AI_TEXT} background={AI_SURFACE} border={AI_BORDER} />
          <Chip label="UNKNOWN" color={SECONDARY} background={RAISED} border={BORDER} />
        </div>
      </div>
    ),
    size,
  );
}

function Chip({
  label,
  color,
  background,
  border,
}: {
  label: string;
  color: string;
  background: string;
  border: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        padding: "10px 20px",
        borderRadius: 999,
        background,
        border: `1px solid ${border}`,
        color,
        fontSize: 20,
        fontWeight: 600,
        letterSpacing: "0.08em",
      }}
    >
      {label}
    </div>
  );
}
