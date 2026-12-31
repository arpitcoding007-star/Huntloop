import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark, ThemeToggle } from "@huntloop/ui";

/** Signing in: the mark, one question, one button (design/calm/mock/4). */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="c-full">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="c-narrow">
        {/* Links home, as a logo does. */}
        <Link href="/" aria-label="Huntloop home" className="hl-focusable rounded-full">
          <BrandMark className="size-16 text-fg" />
        </Link>
        {children}
      </div>
    </main>
  );
}
