"use client";

import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../utils/cn";
import { Button, type ButtonProps, type ButtonSize } from "./Button";
import { Menu, type MenuItem } from "./Menu";

/* The outer corners of a group take the button radius for its size; the
   seams between buttons are square, with a 1px gap of the surface showing
   through. A hairline would be a second edge on a borderless button. */
const JOIN: Record<ButtonSize, string> = {
  sm: "[&>*]:rounded-none [&>*:first-child]:rounded-l-control-sm [&>*:last-child]:rounded-r-control-sm",
  md: "[&>*]:rounded-none [&>*:first-child]:rounded-l-control [&>*:last-child]:rounded-r-control",
  lg: "[&>*]:rounded-none [&>*:first-child]:rounded-l-control [&>*:last-child]:rounded-r-control",
  xl: "[&>*]:rounded-none [&>*:first-child]:rounded-l-control [&>*:last-child]:rounded-r-control",
};

export interface ButtonGroupProps {
  /** What the buttons have in common, read aloud: "Zoom", "Export". */
  label: string;
  /** The size of the buttons inside, so the outer corners match them. */
  size?: ButtonSize;
  children: ReactNode;
  className?: string;
}

/**
 * Buttons that act on the same thing, joined: Previous / Next, zoom out /
 * in, a set of exports. Give every button inside the same variant and size.
 * For one choice out of several, use SegmentedNav or Tabs instead: a group
 * is actions, not a selection.
 */
export function ButtonGroup({ label, size = "md", children, className }: ButtonGroupProps) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex items-stretch gap-px", JOIN[size], className)}>
      {children}
    </div>
  );
}

export interface SplitButtonProps extends Omit<ButtonProps, "look"> {
  /** The other ways to do it, in a menu off the chevron. */
  items: MenuItem[];
  /** The chevron's name: "More ways to export". */
  menuLabel: string;
}

/**
 * One action with its variations beside it: "Draft" and, off the chevron,
 * "Draft in Spanish", "Draft a follow-up". The main half does the common
 * thing in one click; the chevron opens the rest. Use it only when the
 * variations really are the same action. Unrelated actions belong in a ⋯ menu.
 */
export function SplitButton({
  items,
  menuLabel,
  variant = "secondary",
  size = "md",
  linkComponent,
  className,
  ...main
}: SplitButtonProps) {
  return (
    <ButtonGroup label={typeof main.children === "string" ? main.children : menuLabel} size={size} className={className}>
      <Button {...main} variant={variant} size={size} linkComponent={linkComponent} />
      <Menu
        items={items}
        label={menuLabel}
        linkComponent={linkComponent}
        trigger={({ ref, ...props }) => (
          <Button
            {...props}
            ref={ref}
            variant={variant}
            size={size}
            icon={ChevronDown}
            aria-label={menuLabel}
            title={menuLabel}
            disabled={main.disabled}
            /* Narrower than a square: it is half of one button, not a button. */
            className={size === "sm" ? "w-6" : size === "md" ? "w-7" : "w-9"}
          />
        )}
      />
    </ButtonGroup>
  );
}
