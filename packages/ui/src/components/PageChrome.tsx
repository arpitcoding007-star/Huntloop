"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { LinkComponent } from "../utils/link";

/**
 * What the shell knows about the page on screen: the pages beside it, and the
 * one above it. `PageHeader` draws both, so a page never repeats its own
 * place in the menu, and one that has no header simply has no tabs.
 */
export interface PageChromeValue {
  /** The place's pages, when it has more than one. */
  tabs?: {
    label: string;
    /** `later`: nothing in it yet, so behind the title even where the rest are tabs. */
    items: { href: string; label: string; current?: boolean; later?: boolean }[];
    /** Kept behind the title instead of drawn as a row: for pages that already have a row of their own. */
    menu?: boolean;
  };
  /** The page above a record: "‹ Opportunities". */
  back?: { href: string; label: string; phoneOnly?: boolean };
  linkComponent?: LinkComponent;
}

const PageChrome = createContext<PageChromeValue>({});

export function PageChromeProvider({ value, children }: { value: PageChromeValue; children: ReactNode }) {
  return <PageChrome.Provider value={value}>{children}</PageChrome.Provider>;
}

export const usePageChrome = () => useContext(PageChrome);
