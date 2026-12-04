import type { ComponentType } from "react";
import { Button, type ButtonProps } from "./Button";

export interface IconButtonProps extends Omit<ButtonProps, "children" | "icon"> {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  /** What the control does, read aloud and shown as its tooltip. Required:
      an icon with no name is a control nobody can find. */
  label: string;
}

/**
 * A control that is only an icon. Ghost by default, the glyph at 16px; on a
 * phone with a finger for a pointer it takes a 44×44 target (tokens.css,
 * "Touch targets") without the glyph growing. Prefer a labelled button or a
 * ⋯ menu where there is room (AUDIT §2: no unlabelled icon floats alone).
 */
export function IconButton({ icon, label, variant = "ghost", size = "sm", title, ...rest }: IconButtonProps) {
  return <Button {...rest} variant={variant} size={size} icon={icon} aria-label={label} title={title ?? label} />;
}
