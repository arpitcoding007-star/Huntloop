/// <reference types="react/canary" />
"use client";

import { useEffect, ViewTransition, type ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * Push and pop between pages on a phone (design/mobile/PLAN.md §12).
 *
 * Next's navigations are React transitions, so a `<ViewTransition>` keyed by
 * the path exits with the old page and enters with the new one. The motion
 * itself lives in globals.css under a phone, no-reduced-motion media query:
 * on a desktop, or with reduced motion, the classes have no animation and
 * pages swap as they always did.
 *
 * Direction: a tapped link pushes (the new page comes in from the right), the
 * system Back gesture pops (it comes in from the left). Which one is written
 * to <html data-nav-dir> before the transition takes its snapshot.
 *
 * Only the page moves. The shell, top bar and dock sit outside this boundary
 * and stay still.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useEffect(() => {
    const root = document.documentElement;
    const back = () => {
      root.dataset.navDir = "back";
    };
    const forward = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.("a[href]")) root.dataset.navDir = "forward";
    };
    window.addEventListener("popstate", back);
    document.addEventListener("click", forward, true);
    return () => {
      window.removeEventListener("popstate", back);
      document.removeEventListener("click", forward, true);
    };
  }, []);
  return (
    <ViewTransition key={frameOf(pathname)} enter="hl-page" exit="hl-page" default="none">
      {children}
    </ViewTransition>
  );
}

/**
 * Pages that share a frame keep it: the list beside a record is one layout
 * for both addresses, and a new key would build it again, back at its top.
 */
function frameOf(pathname: string): string {
  const [, org, place] = pathname.split("/");
  return place === "opportunities" || place === "needs-you" ? `/${org}/${place}` : pathname;
}
