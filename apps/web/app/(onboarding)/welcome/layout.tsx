import type { ReactNode } from "react";
import { ThemeToggle } from "@huntloop/ui";
import { SignOutButton } from "../../_components/SignOutButton";
import { OnboardingProgress } from "./OnboardingProgress";

/**
 * Setting up: one question to a screen, dots for how far along
 * (design/calm/mock/4). Master context §8, §9 and §10, in that order: each
 * step is the input to the next, so skipping one leaves the next guessing.
 */
export default function WelcomeLayout({ children }: { children: ReactNode }) {
  return (
    <main className="c-full" data-settings="">
      <div className="absolute top-4 right-4 flex items-center gap-1">
        <ThemeToggle />
        <SignOutButton compact />
      </div>
      <OnboardingProgress />
      <div className="c-step">{children}</div>
    </main>
  );
}
