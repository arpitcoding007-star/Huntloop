"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/*
 * "On this page" in the command bar (design/navigation/PLAN.md §5.4, §14).
 *
 * A page registers what it offers while it is mounted; the shell hands the
 * list to the command bar. Each command is a link, or a focus target: a
 * command that would send or spend moves focus to the page's own button
 * instead of running it, so Enter in the command bar is never a paid or
 * outbound action. Focus targets are written as
 *
 *   #focus:<css selector>    the first element the selector finds
 *   #focus-button:<text>     the first button whose text is exactly this
 */

export interface PageCommand {
  label: string;
  href: string;
}

const Ctx = createContext<{ set: (commands: PageCommand[]) => void } | null>(null);

export function PageCommandsProvider({ children, onChange }: { children: ReactNode; onChange: (c: PageCommand[]) => void }) {
  const value = useMemo(() => ({ set: onChange }), [onChange]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Registers this page's commands until it unmounts. */
export function usePageCommands(commands: PageCommand[]): void {
  const ctx = useContext(Ctx);
  const key = JSON.stringify(commands);
  useEffect(() => {
    if (!ctx) return;
    ctx.set(JSON.parse(key) as PageCommand[]);
    return () => ctx.set([]);
  }, [ctx, key]);
}

/** For a Server Component page: `<PageCommands commands={[…]} />`. Renders nothing. */
export function PageCommands({ commands }: { commands: PageCommand[] }) {
  usePageCommands(commands);
  return null;
}

/** The shell's half: the current page's commands, reset on navigation. */
export function usePageCommandState(pathname: string): [PageCommand[], (c: PageCommand[]) => void] {
  const [commands, setCommands] = useState<PageCommand[]>([]);
  const [at, setAt] = useState(pathname);
  if (at !== pathname) {
    setAt(pathname);
    setCommands([]);
  }
  return [commands, setCommands];
}

/**
 * Runs a focus target, if `href` is one. True when it was handled, so the
 * caller does not navigate.
 */
export function runFocusCommand(href: string): boolean {
  let el: HTMLElement | null = null;
  if (href.startsWith("#focus:")) {
    el = document.querySelector<HTMLElement>(href.slice("#focus:".length));
  } else if (href.startsWith("#focus-button:")) {
    const text = href.slice("#focus-button:".length);
    el = [...document.querySelectorAll<HTMLElement>("#main button, #main a")].find((b) => b.textContent?.trim() === text) ?? null;
  } else {
    return false;
  }
  if (el) {
    const target = el;
    target.scrollIntoView({ block: "center", behavior: "smooth" });
    /* After the command bar has closed: closing hands focus back to the
       control that opened it, which would undo this. */
    setTimeout(() => target.focus({ preventScroll: true }), 80);
  }
  return true;
}
