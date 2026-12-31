"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Opens a page's existing inline form when the address asks for it
 * (`?new=1`, `?invite=1`), as the Create menu's links do (PLAN.md §5.5). The
 * parameter is then removed, so a reload or a shared link does not reopen a
 * form someone already closed. No new modals: the form is the page's own.
 */
export function useOpenFromQuery(param: "new" | "invite" | "hunt", open: () => void, allowed = true): void {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const asked = params.get(param) === "1";
  useEffect(() => {
    if (!asked) return;
    if (allowed) open();
    const rest = new URLSearchParams(params.toString());
    rest.delete(param);
    const q = rest.toString();
    router.replace(`${pathname}${q ? `?${q}` : ""}`, { scroll: false });
  }, [asked]); // once per arrival with the parameter; `open` is a fresh closure each render
}
