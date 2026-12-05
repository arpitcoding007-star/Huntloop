"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { AssistantIcon } from "@huntloop/ui";
import {
  ArrowRight,
  Globe,
  MessageSquareReply,
  NotebookPen,
  Plus,
  Send,
  UserPlus,
  type LucideIcon,
} from "lucide-react";

/** Icons a page may give the dock's key, by name: a Server Component cannot pass a component. */
const ICONS = {
  ask: AssistantIcon,
  research: Globe,
  draft: Send,
  reply: MessageSquareReply,
  next: ArrowRight,
  add: Plus,
  "add-person": UserPlus,
  log: NotebookPen,
} satisfies Record<string, LucideIcon>;
export type DockIconName = keyof typeof ICONS;

export interface PageDockAction {
  label: string;
  icon: DockIconName;
  /** The full name read to a screen reader: "Draft outreach to Alphio AI". */
  description?: string;
  href?: string;
  onPress?: () => void;
}
export interface ResolvedDockAction extends Omit<PageDockAction, "icon"> {
  icon: LucideIcon;
}

const Ctx = createContext<((a: PageDockAction | null) => void) | null>(null);

/**
 * Holds the action the current screen gives the dock's centre key
 * (design/mobile/PLAN.md §3.3). Pages register one with {@link DockAction};
 * without one the shell uses its default for the section.
 */
export function DockActionProvider({ children, onChange }: { children: ReactNode; onChange: (a: ResolvedDockAction | null) => void }) {
  const [set] = useState(() => (a: PageDockAction | null) => onChange(a ? { ...a, icon: ICONS[a.icon] } : null));
  return <Ctx.Provider value={set}>{children}</Ctx.Provider>;
}

/** Gives the dock's key this screen's main job while mounted. Renders nothing. */
export function DockAction({ label, icon, description, href, onPress }: PageDockAction) {
  const set = useContext(Ctx);
  useEffect(() => {
    if (!set) return;
    set({ label, icon, description, href, onPress });
    return () => set(null);
  }, [set, label, icon, description, href, onPress]);
  return null;
}
