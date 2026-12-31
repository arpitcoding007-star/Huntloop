"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { cnOverride } from "../utils/cn";
import { useShortcutLabel } from "../utils/shortcut";

/** The command bar's trigger at the head of the sidebar: "Search", with its shortcut. */
export function SidebarSearch({ onClick, shortcut }: { onClick: () => void; shortcut?: string }) {
  const platformShortcut = useShortcutLabel();
  const kbd = shortcut ?? platformShortcut;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Search or jump to"
      aria-haspopup="dialog"
      aria-keyshortcuts="Meta+K Control+K"
      title={kbd ? `Search (${kbd})` : undefined}
      className="hl-focusable mt-2 flex h-[38px] w-full items-center gap-2 rounded-control bg-(--hl-btn-neutral) px-3 text-ui text-fg-muted transition-colors duration-(--hl-duration-fast) hover:bg-(--hl-btn-neutral-hover)"
    >
      <Search aria-hidden className="size-[18px] shrink-0" strokeWidth={2} />
      <span className="flex-1 truncate text-left">Search</span>
    </button>
  );
}

/** "Dana Whitfield" → "DW", "dana@acme.com" → "DA", "Demo workspace" → "DW". */
function toInitials(name: string): string {
  const words = name.split(/[\s@._-]+/).filter(Boolean);
  const letters =
    words.length >= 2 && !name.includes("@")
      ? words[0]![0]! + words[1]![0]!
      : name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2);
  return letters.toUpperCase();
}

/**
 * A picture this component will draw: an https URL, or an uploaded JPEG data
 * URL. The app checks the same rule before storing (migration 0072); it is
 * repeated here so a value that got past it still never reaches `<img>`.
 */
export function isAvatarSrc(src: string | null | undefined): src is string {
  if (!src) return false;
  if (src.startsWith("data:image/jpeg;base64,")) return src.length <= 48_000;
  return /^https:\/\//.test(src) && src.length <= 2048;
}

export function Avatar({
  initials,
  src,
  className,
}: {
  initials: string;
  /** The person's picture (V-18). Initials when absent, unsafe, or failing to load. */
  src?: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  /* A new picture gets its own chance to load. */
  useEffect(() => setFailed(false), [src]);
  const shows = isAvatarSrc(src) && !failed;
  return (
    <div
      className={cnOverride(
        "flex size-8 items-center justify-center overflow-hidden rounded-full bg-(--hl-tile-neutral) text-micro font-semibold text-tile-neutral-text",
        className,
      )}
    >
      {shows ? (
        /* Decorative: whoever renders an avatar names the person beside it
           or on the control around it. `next/image` is not available in
           this framework-free kit, and the picture is 256px at most. */
        <img src={src} alt="" className="size-full object-cover" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        toInitials(initials)
      )}
    </div>
  );
}
