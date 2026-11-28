"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@huntloop/ui";
import { verifySecondStep } from "../../actions";
import { initialSecondStepState } from "../../auth-state";

/**
 * The code field. `one-time-code` lets a phone offer the code from an
 * authenticator or password manager; `inputMode="numeric"` brings up the
 * digit keypad. Six characters plus the space apps print between the halves.
 */
export function SecondStepForm({ next }: { next: string }) {
  const [state, formAction] = useActionState(verifySecondStep, initialSecondStepState);
  return (
    <div className="space-y-4">
      <form action={formAction} className="space-y-3">
        <input type="hidden" name="next" value={next} />
        <div>
          <label htmlFor="code" className="block text-micro font-semibold tracking-label text-fg-muted uppercase">
            Six-digit code
          </label>
          <input
            id="code"
            name="code"
            required
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            aria-describedby={state.error ? "code-error" : undefined}
            aria-invalid={state.error ? true : undefined}
            className="hl-focusable mt-1.5 h-10 w-full rounded-md border border-line bg-field px-3 font-mono text-base tracking-[0.2em] text-fg transition-[border-color,background-color] duration-(--hl-duration-fast) ease-out-hl hover:border-line-strong focus:bg-surface"
          />
        </div>
        <SubmitButton />
      </form>
      {state.error && (
        <p id="code-error" role="alert" className="text-ui text-danger">
          {state.error}
        </p>
      )}
    </div>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="lg" className="w-full" disabled={pending}>
      {pending ? "Checking…" : "Continue"}
    </Button>
  );
}
