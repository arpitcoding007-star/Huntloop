import type { ButtonHTMLAttributes, ComponentType, ReactNode } from "react";
import { Check } from "lucide-react";
import { cn, cnOverride } from "../utils/cn";
import { Anchor, type LinkComponent } from "../utils/link";

/**
 * `destructive` is the solid red of an armed two-step control (board 04,
 * "Click again to revoke") — the one place a red fill is the resting look.
 * Everything else that removes uses the `danger` tint.
 */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "dashed" | "danger" | "destructive";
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
}

const VARIANTS: Record<ButtonVariant, string> = {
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
  /* The reference's "Open run log": a dashed hairline on the ground, no
     fill, no lift. It reads as a link that has been given a shape. */
  dashed:
    "bg-transparent text-fg border border-dashed border-line-control hover:bg-hover active:bg-surface-active",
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

const SIZES: Record<ButtonSize, string> = {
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
const ICON_ONLY: Record<ButtonSize, string> = {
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
  onClick,
  ...rest
}: ButtonProps) {
  const iconOnly = !children;
  /* Layered with `cnOverride`, each layer winning over the one before: the
     base, then the size (`lg` has its own radius), then the icon-only shape
     (no horizontal padding), then the variant, then the caller. Joined with
     `cn` they collided — an icon-only button carried `px-3` and `px-0`, and
     a large one `rounded-md` and its 12px radius, and CSS order decided. */
  const base = cn(
    "hl-focusable inline-flex shrink-0 items-center justify-center rounded-control font-medium whitespace-nowrap",
    /* tokens.css: colours ease, the press springs (gives fast, returns
       with a small overshoot). Off under reduced motion. */
    "hl-press",
    /* Primary repaints itself neutral when disabled (VARIANTS) and stays
       fully opaque so its label is legible; the rest fade. No
       pointer-events-none: a `pending` button explains itself on hover. */
    "disabled:cursor-not-allowed disabled:opacity-50 data-[variant=primary]:disabled:opacity-100",
    // The aria-disabled twin of the line above. Both are needed: `disabled`
    // is still the right answer for a control that is momentarily busy, and
    // `pending` is the right answer for one that has nothing to do yet.
    "aria-disabled:cursor-not-allowed aria-disabled:opacity-50 data-[variant=primary]:aria-disabled:opacity-100",
  );
  const sized = cnOverride(cnOverride(base, SIZES[size]), iconOnly ? ICON_ONLY[size] : undefined);
  const classes = cnOverride(
    cn(sized, VARIANTS[variant], done && "hl-done border-transparent bg-done text-done-ink hover:bg-done active:bg-done"),
    className,
  );

  const content = (
    <>
      {done ? (
        <Check aria-hidden className="size-4 shrink-0" strokeWidth={2.25} />
      ) : (
        Icon && <Icon className="size-4 shrink-0" strokeWidth={1.75} />
      )}
      {children}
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
      <Link href={href} data-variant={variant}
      data-icon-only={iconOnly ? "" : undefined}
      className={classes}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      {...rest}
      aria-disabled={pending ? true : undefined}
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
      onClick={pending ? undefined : onClick}
      data-variant={variant}
      data-icon-only={iconOnly ? "" : undefined}
      className={classes}
    >
      {content}
    </button>
  );
}
