"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";

/** The way back on a phone, where the list is another screen. Keeps the list's filter. */
export function BackToList({ org }: { org: string }) {
  const q = new URLSearchParams(useSearchParams());
  q.delete("ask");
  const query = q.toString();
  return (
    <Link
      href={`/${org}/opportunities${query ? `?${query}` : ""}`}
      className="hl-focusable -ml-1.5 mb-4 inline-flex min-h-11 items-center gap-2 rounded-control pr-3 text-ui font-semibold text-brand-text lg:hidden"
    >
      <ChevronLeft aria-hidden className="size-[22px]" strokeWidth={2.2} />
      Opportunities
    </Link>
  );
}
