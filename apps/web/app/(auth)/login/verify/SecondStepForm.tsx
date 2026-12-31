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
    <div className="flex flex-col gap-4">
      <form action={formAction} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <div className="c-list text-left">
          <div className="c-fld">
            <label htmlFor="code" className="!w-16">
              Code
            </label>
            <input
              id="code"
              name="code"
              required
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9 ]{6,7}"
              maxLength={7}
              placeholder="6 digits"
              aria-describedby={state.error ? "code-error" : undefined}
              aria-invalid={state.error ? true : undefined}
              className="hl-focusable tracking-[0.1em]"
            />
          </div>
        </div>
        <SubmitButton />
      </form>
      {state.error && (
        <p id="code-error" role="alert" className="c-body text-danger-text">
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
