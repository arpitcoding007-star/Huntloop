"use client";

import { useState, useTransition } from "react";
import { LogOut } from "lucide-react";
import { Button, Card, CardBody, CardHeader, FormMessage } from "@huntloop/ui";
import { signOutOtherDevicesAction } from "./session-actions";

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

/**
 * Where you're signed in (pass 23, A13). Supabase does not list a person's
 * sessions to them, so this card does the one thing that can be done
 * honestly: end every session but this one. The Sign out button in the
 * account menu ends this one only.
 */
export function SessionsCard({ org, live }: { org: string; live: boolean }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Result>(null);
  return (
    <Card id="sessions">
      <CardHeader
        title="Signed-in devices"
        description="Signing out here ends this browser only. If you left Huntloop signed in somewhere else, or lost a device, end every other session."
      />
      <CardBody className="space-y-3">
        <Button
          variant="secondary"
          icon={LogOut}
          disabled={!live || pending}
          onClick={() =>
            start(async () => {
              setResult(null);
              const res = await signOutOtherDevicesAction(org);
              setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
            })
          }
        >
          {pending ? "Signing out…" : "Sign out of other devices"}
        </Button>
        <FormMessage result={result} />
      </CardBody>
    </Card>
  );
}
