import type { ButtonHTMLAttributes, ComponentType, ReactNode, Ref } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { cn, cnOverride } from "../utils/cn";
import { Anchor, type LinkComponent } from "../utils/link";

/**
 * The app's actions, by how much they ask for (docs/product/button-system.md):
 *
 * - `primary`     solid blue. The one thing this screen is for; one per view.
 * - `secondary`   blue tint. A real action beside the primary, or the lead
 *                 action where a solid fill would shout (a card, a row).
 * - `neutral`     grey tint. Tools and toggles: Filters, Export, a menu.
 * - `ghost`       no fill until hovered. Tertiary: Cancel, Log touch, an icon.
 * - `danger`      red tint. Removes something, asked first elsewhere.
 * - `destructive` solid red. Only the armed second step (ConfirmButton).
 */
export type ButtonVariant = "primary" | "secondary" | "neutral" | "ghost" | "danger" | "destructive";
/** `xl` is the marketing-page CTA size; the app never uses it. */
export type ButtonSize = "sm" | "md" | "lg" | "xl";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ComponentType<{ className?: string; strokeWidth?: number }>;
  children?: ReactNode;
  /**
   * Why this control cannot act yet — e.g. "Outreach isn't built yet".
   *
   * The button half of the `unbuilt` nav flag, and it exists for the same
   * reason (audit UX-01). Twenty-one controls across six screens rendered as
   * live primary and secondary actions and did nothing at all when pressed:
   * no handler, no disabled state, no explanation. From the user's side that
   * is indistinguishable from a broken app, and it is the §7 failure aimed at
   * ourselves — an affordance drawn before the behaviour exists.
   *
   * `NAV-02` could not catch them. It greps for placeholder hrefs, and a
   * button has no href to inspect; `NAV-03` is the check that does.
   *
   * `aria-disabled` rather than `disabled`, deliberately. A `disabled` button
   * leaves the tab order, so the reason is unreachable by exactly the users
   * who most need it stated — and "why is this greyed out" is the question
   * this prop exists to answer. The control stays focusable, announces as
   * dimmed, carries the reason as its description, and refuses the click.
   *
   * Delete the prop in the same commit that adds the handler.
   */
  pending?: string;
  /**
   * Renders as a link with button styling. For destinations that exist —
   * a control that navigates should be an anchor, so it opens in a new tab,
   * previews its target on hover, and reaches the route without JavaScript.
   *
   * Pass `linkComponent={Link}` alongside it for client-side routing; see
   * `utils/link.tsx` for why the seam is a prop.
   */
  href?: string;
  linkComponent?: LinkComponent;
  /**
   * The action just succeeded ("Copied", "Sent"). The button morphs, as the
   * reference's liquid controls do: it fills with the done colour, its icon
   * becomes a tick, and it pops once with a small burst. The caller still
   * sets the label; this only changes the shape of the moment.
   */
  done?: boolean;
  /**
   * With `done`: a capsule that buds out of the top of the button and
   * floats above it for a moment, the reference's Liquid Copy, e.g. the
   * link that just went to the clipboard.
   */
  doneNote?: string;
  /**
   * Working on it. A spinner takes the icon's place (or sits over the
   * label, which keeps its width), clicks are ignored and the button says
   * it is busy. For a form's pending submit, a save, a send.
   */
  loading?: boolean;
  /**
   * The marketing site's buttons: the gel primary, the outline secondary,
   * the larger CTA sizes. Kept as they were; the app's system is the default.
   */
  look?: "app" | "site";
  /** The button element: a Menu trigger needs it to place the menu. */
  ref?: Ref<HTMLButtonElement>;
}

/* ── The app's buttons ─────────────────────────────────────────────────
   Flat fills from --hl-btn-* (tokens.css): no border, no glow, no shadow.
   Hierarchy is the fill alone: solid blue, blue tint, grey tint, nothing.
   Disabled, every filled variant drops to the same quiet grey with muted
   ink, so a control that cannot act never looks like it is asking. */
const OFF = "disabled:bg-(--hl-btn-off) disabled:text-fg-muted aria-disabled:bg-(--hl-btn-off) aria-disabled:text-fg-muted";
const VARIANTS: Record<ButtonVariant, string> = {
  primary: cn(
    "bg-(--hl-btn-primary) text-(--hl-btn-primary-ink) hover:bg-(--hl-btn-primary-hover) active:bg-(--hl-btn-primary-active)",
    OFF,
  ),
  secondary: cn(
    "bg-(--hl-btn-tint) text-(--hl-btn-tint-ink) hover:bg-(--hl-btn-tint-hover) active:bg-(--hl-btn-tint-active)",
    OFF,
  ),
  neutral: cn(
    "bg-(--hl-btn-neutral) text-fg hover:bg-(--hl-btn-neutral-hover) active:bg-(--hl-btn-neutral-active)",
    /* An open menu's trigger stays pressed while the menu is up. */
    "aria-expanded:bg-(--hl-btn-neutral-active)",
    OFF,
  ),
  ghost: cn(
    "bg-transparent text-fg-secondary hover:bg-(--hl-btn-quiet-hover) hover:text-fg active:bg-(--hl-btn-quiet-active)",
    "aria-expanded:bg-(--hl-btn-quiet-active) aria-expanded:text-fg",
    "disabled:text-fg-muted aria-disabled:text-fg-muted",
  ),
  danger: cn(
    "bg-(--hl-btn-danger) text-danger-text hover:bg-(--hl-btn-danger-hover) active:bg-(--hl-btn-danger-active)",
    OFF,
  ),
  /* White on #C22F36 is 5.6:1; in dark the fill is the brighter #EF4444,
     where the ink is the inverse (#111, 5.5:1). */
  destructive: "bg-danger text-fg-inverse font-semibold hover:bg-danger-text active:bg-danger-text",
};

/* Selected: a toggle that is on (aria-pressed) wears the blue tint, whatever
   it rests as. The primary is never a toggle. */
const SELECTED =
  "aria-pressed:bg-(--hl-btn-tint) aria-pressed:text-(--hl-btn-tint-ink) aria-pressed:hover:bg-(--hl-btn-tint-hover)";

/* Heights 28 / 32 / 40 for a mouse; a step up on a phone (32 / 36 / 44),
   where tokens.css also grows the hit area to 44. The radius follows the
   height: 8 on the small one, the control radius (10) from 32 up, so a
   button and the input beside it match. */
const SIZES: Record<ButtonSize, string> = {
  sm: "h-7 gap-1.5 rounded-control-sm px-2.5 text-caption pointer-coarse:max-lg:h-8 pointer-coarse:max-lg:px-3",
  md: "h-8 gap-1.5 rounded-control px-3 text-ui pointer-coarse:max-lg:h-9 pointer-coarse:max-lg:px-3.5",
  lg: "h-10 gap-2 rounded-control px-4 text-ui pointer-coarse:max-lg:h-11",
  xl: "h-11 gap-2 rounded-control px-5 text-ui",
};
const ICON_ONLY: Record<ButtonSize, string> = {
  sm: "w-7 px-0 pointer-coarse:max-lg:w-8 pointer-coarse:max-lg:px-0",
  md: "w-8 px-0 pointer-coarse:max-lg:w-9 pointer-coarse:max-lg:px-0",
  lg: "w-10 px-0 pointer-coarse:max-lg:w-11 pointer-coarse:max-lg:px-0",
  xl: "w-11 px-0",
};
/* The glyph: 14 beside a small label, 16 otherwise, 18 on the large one. */
const GLYPH: Record<ButtonSize, string> = { sm: "size-3.5", md: "size-4", lg: "size-[18px]", xl: "size-[18px]" };

/* ── The marketing site's buttons, unchanged ─────────────────────────── */
const SITE_VARIANTS: Record<ButtonVariant, string> = {
  /* The one amber fill: brand ink on the brand (10.4:1 dark, 5.4:1 light).
     Disabled, it drops to a neutral fill rather than a faded amber: a
     control that cannot act is not asking for anything, and half-opacity
     amber on near-black read as a brown smear (the amber budget,
     tokens.css). */
  primary:
    "bg-action text-action-ink border border-transparent shadow-action hover:bg-action-hover active:bg-action-active disabled:bg-surface-active disabled:text-fg-muted disabled:shadow-inset aria-disabled:bg-surface-active aria-disabled:text-fg-muted aria-disabled:shadow-inset",
  /* The reference outline: a hairline and no shadow — the lift is the
     primary's alone, so the one button that matters reads first. Hover and
     press are neutral steps; they used to take the amber border and the
     amber nav wash, which spent the accent on a pointer passing by. */
  secondary:
    "bg-surface text-fg border border-line shadow-raised hover:bg-hover active:bg-surface-active",
  neutral:
    "bg-surface text-fg border border-line shadow-raised hover:bg-hover active:bg-surface-active",
  ghost:
    "bg-transparent text-fg border border-transparent hover:bg-hover active:bg-surface-active",
  // Hover fills with --hl-danger, so the label flips to the inverse ink:
  // near-white on that red is 2.5:1, while #0f0f0f on it is 6.6:1. Mirrors
  // how `primary` treats its brand fill.
  danger:
    "bg-danger-surface text-danger-text border border-danger-border hover:bg-danger hover:text-fg-inverse",
  /* White on #C22F36 is 5.6:1; in dark the fill is the brighter #EF4444,
     where white is 3.8:1, so the ink is the inverse (#111, 5.5:1) there —
     the same reason `danger` flips its label on hover. */
  destructive:
    "bg-danger text-fg-inverse border border-transparent font-semibold hover:bg-danger-text active:bg-danger-text",
};

const SITE_SIZES: Record<ButtonSize, string> = {
  /* 28px for a mouse; 32px where the primary pointer is a finger. Two hundred
     of these sit in list rows and card headers, where 28px is right for a
     cursor and small for a thumb. Only the touch case grows, so a desktop
     layout does not move. */
  sm: "h-7 px-2.5 text-caption gap-1.5 pointer-coarse:h-8 pointer-coarse:px-3",
  md: "h-8 px-3 text-ui gap-2",
  /* A page header's actions — the reference's "Sources" / "Analyze a URL"
     pair at 42 / radius 12 — and the marketing nav CTA. */
  lg: "h-[42px] px-[18px] text-lead gap-2.5",
  /* Marketing only — the hero CTA: 46px at radius 12 (board 03). */
  xl: "h-[46px] px-[22px] text-lead gap-2",
};

/* Square, at the height the size already sets. A lookup rather than the
   nested ternary this replaces, which silently gave `xl` the `md` width
   the moment `xl` was added — the failure mode of a ternary chain with a
   default branch. */
const SITE_ICON_ONLY: Record<ButtonSize, string> = {
  sm: "w-7 px-0 pointer-coarse:w-8 pointer-coarse:px-0",
  md: "w-8 px-0",
  lg: "w-[42px] px-0",
  xl: "w-[46px] px-0",
};

export function Button({
  variant = "secondary",
  size = "md",
  icon: Icon,
  children,
  className,
  pending,
  href,
  linkComponent: Link = Anchor,
  done = false,
  doneNote,
  loading = false,
  look = "app",
  onClick,
  ...rest
}: ButtonProps) {
  const iconOnly = !children;
  const site = look === "site";
  /* Layered with `cnOverride`, each layer winning over the one before: the
     base, then the size, then the icon-only shape (no horizontal padding),
     then the variant, then the caller. Joined with `cn` they collided — an
     icon-only button carried `px-3` and `px-0`, and CSS order decided. */
  const base = cn(
    "hl-focusable inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap",
    site ? "rounded-control" : "relative select-none",
    /* tokens.css: colours ease, the press springs (gives fast, returns
       with a small overshoot). Off under reduced motion. */
    "hl-press",
    /* No pointer-events-none: a `pending` button explains itself on hover. */
    "disabled:cursor-not-allowed aria-disabled:cursor-not-allowed",
    /* The site's primary repaints itself neutral when disabled and stays
       opaque so its label is legible; the rest fade. In the app every
       filled variant repaints (OFF), so only the ghost needs to fade. */
    site
      ? "disabled:opacity-50 aria-disabled:opacity-50 data-[variant=primary]:disabled:opacity-100 data-[variant=primary]:aria-disabled:opacity-100"
      : "data-[variant=ghost]:disabled:opacity-60 data-[variant=ghost]:aria-disabled:opacity-60",
    loading && "cursor-progress",
  );
  const sized = cnOverride(
    cnOverride(base, (site ? SITE_SIZES : SIZES)[size]),
    iconOnly ? (site ? SITE_ICON_ONLY : ICON_ONLY)[size] : undefined,
  );
  const classes = cnOverride(
    cn(
      sized,
      site ? SITE_VARIANTS[variant] : cn(VARIANTS[variant], variant !== "primary" && SELECTED),
      done && "hl-done border-transparent bg-done text-done-ink hover:bg-done active:bg-done",
    ),
    className,
  );
  const glyph = site ? "size-4" : iconOnly && size === "sm" ? "size-4" : GLYPH[size];
  /* With no icon to swap, the spinner sits over the label and the label
     goes invisible, so the button keeps its width while it works. */
  const overlaySpinner = loading && !Icon && !done;

  const content = (
    <>
      {done ? (
        <Check aria-hidden className={cn(glyph, "shrink-0")} strokeWidth={2.25} />
      ) : loading && Icon ? (
        <LoaderCircle aria-hidden className={cn(glyph, "shrink-0 animate-spin")} strokeWidth={2} />
      ) : (
        Icon && <Icon className={cn(glyph, "shrink-0")} strokeWidth={1.75} />
      )}
      {/* `invisible` keeps the width but also takes the label out of the
          accessibility tree, so a copy stays for screen readers: a busy
          button still has its name (axe button-name). */}
      {overlaySpinner ? (
        <>
          <span aria-hidden className="invisible contents">{children}</span>
          <span className="sr-only">{children}</span>
        </>
      ) : (
        children
      )}
      {overlaySpinner && (
        <span aria-hidden className="absolute inset-0 flex items-center justify-center">
          <LoaderCircle className={cn(glyph, "animate-spin")} strokeWidth={2} />
        </span>
      )}
      {done && doneNote && (
        <span
          aria-hidden
          className="hl-bud flex max-w-64 items-center gap-1.5 rounded-control bg-raised px-2.5 py-1 text-micro font-medium whitespace-nowrap text-fg shadow-raised"
        >
          <span className="size-1.5 shrink-0 rounded-full bg-done" />
          <span className="truncate">{doneNote}</span>
        </span>
      )}
    </>
  );

  // A real destination. Checked before `pending` only because the two are
  // never both meaningful — a link that goes somewhere is not pending.
  if (href && !pending) {
    return (
      <Link
        href={href}
        data-variant={variant}
        data-icon-only={iconOnly ? "" : undefined}
        data-hl-button={site ? undefined : ""}
        className={classes}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      {...rest}
      aria-disabled={pending ? true : undefined}
      aria-busy={loading || undefined}
      /* Exposed as the accessible description rather than folded into the
         name, so the control still announces as "Draft outreach" and the
         reason follows it. */
      title={pending ?? rest.title}
      /*
         `undefined`, not a handler that calls preventDefault().

         The first version of this synthesized `e => e.preventDefault()` for
         every pending button, and the browser suite failed nine tests within a
         minute: most of these controls are rendered by Server Components, and
         a function cannot cross that boundary — "Event handlers cannot be
         passed to Client Component props", which took out the whole app shell.

         Dropping the handler is also the more honest implementation. There is
         nothing to prevent: a pending button has no behaviour by definition,
         and `type="button"` never submits a surrounding form.
      */
      onClick={pending || loading ? undefined : onClick}
      data-variant={variant}
      data-icon-only={iconOnly ? "" : undefined}
      data-hl-button={site ? undefined : ""}
      className={classes}
    >
      {content}
    </button>
  );
}
