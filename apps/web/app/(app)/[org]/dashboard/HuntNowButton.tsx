"use client";

import { useState, useTransition } from "react";
import { Button, FormMessage } from "@huntloop/ui";
import { Radar } from "lucide-react";
import { huntNowAction } from "./actions";

/** Starts discovery against the active customer profile (FLOW-008). */
export function HuntNowButton({ org }: { org: string }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<
    { ok: true; message?: string } | { ok: false; error: string } | null
  >(null);

  return (
    <>
      <Button
        icon={Radar}
        /* Home's one solid blue, and labelled on a phone too: an icon alone
           hid the screen's main action (design/interaction-and-depth/AUDIT.md
           finding 7). */
        variant="primary"
        size="md"
        data-fill=""
        disabled={pending}
        onClick={() =>
          start(async () => {
            const outcome = await huntNowAction(org);
            setResult(outcome.ok ? { ok: true, message: outcome.message } : outcome);
          })
        }
        className="@max-lg:flex-1 @max-[22rem]:px-2 @max-[22rem]:pointer-coarse:px-2 @max-[22rem]:[&>svg]:hidden"
      >
        {pending ? "Starting…" : "Hunt now"}
      </Button>
      {result && <FormMessage result={result} className="basis-full" />}
    </>
  );
}
