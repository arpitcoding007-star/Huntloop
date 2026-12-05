import Link from "next/link";
import type { ContinueTarget } from "../../../lib/data/destination";
import { CREATE } from "../_site/SiteChrome";

/** The page's main call to action: "Create a workspace", or, for a visitor
    who already has one, the way back to it. */
export function StartLink({ next, className = "btn hl-glow" }: { next: ContinueTarget | null; className?: string }) {
  return (
    <Link href={next?.href ?? "/signup"} className={className}>
      {next?.label ?? CREATE}
    </Link>
  );
}
