import type { ReactNode } from "react";
import { ThemeToggle } from "@huntloop/ui";
import { BrandLink } from "../BrandLink";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center px-6 py-12">
      <ThemeToggle className="absolute top-4 right-4" />
      {/* The same raised sheet as the app's slab, from `sm`; on a phone the
          form sits on the page. Inside it "canvas" is the sheet, so a field
          or chip painted in it matches. */}
      <div className="w-full max-w-[380px] sm:max-w-[440px] sm:rounded-xl sm:bg-slab sm:px-8 sm:py-10 sm:shadow-slab sm:[--hl-canvas:var(--hl-slab)]">
        {/* The inline SVG lockup. This was a pair of ~250 kB PNGs swapped by
            theme; the mark now follows the theme through `currentColor`, so
            one element serves both and the sign-in page stops shipping half
            a megabyte of logo. Links home, as a logo does. */}
        <div className="mb-8 flex justify-center">
          <BrandLink href="/" size="lg" />
        </div>
        {children}
      </div>
    </div>
  );
}
