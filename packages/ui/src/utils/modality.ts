"use client";

import { useEffect } from "react";

/**
 * Which kind of input the person last used, on `<html data-hl-input>`:
 * `pointer` after a tap or click, `keyboard` after a key that moves focus.
 *
 * Browsers count focus that a script restores (a sheet closing hands focus
 * back to the button that opened it) as `:focus-visible`, so a tap on the
 * dock's Menu tab left a ring on it once the sheet closed, and a sheet's
 * first tile wore one on opening. tokens.css hides the ring on buttons and
 * links while the last input was a pointer; the first Tab brings every ring
 * back. Text fields keep theirs, because there it shows where typing goes.
 */
export function useInputModality(): void {
  useEffect(() => {
    const root = document.documentElement;
    const pointer = () => {
      root.dataset.hlInput = "pointer";
    };
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      root.dataset.hlInput = "keyboard";
    };
    document.addEventListener("pointerdown", pointer, true);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", pointer, true);
      document.removeEventListener("keydown", key, true);
      delete root.dataset.hlInput;
    };
  }, []);
}
