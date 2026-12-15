import { cn } from "../utils/cn";
import { Avatar } from "./TopBar";

/**
 * A company's initials on a quiet tile, so a list can be scanned by shape as
 * well as by name. Decorative: the name is always beside it.
 *
 * Initials, not a logo: fetching logos would tell an outside service which
 * companies a workspace is looking at. That is the owner's decision to make.
 */
export function CompanyMark({ name, size = "md", className }: { name: string; size?: "sm" | "md"; className?: string }) {
  return (
    <span aria-hidden className={cn("shrink-0", className)}>
      <Avatar initials={name} className={cn("bg-surface-active text-fg-secondary", size === "sm" ? "size-7 text-micro" : "size-9 text-caption")} />
    </span>
  );
}
