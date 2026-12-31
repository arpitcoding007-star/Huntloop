"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { Button, Modal } from "@huntloop/ui";
import { saveDraftRequest } from "../../../../lib/exchange/draft-request";

/** "New request": say it in a sentence, then a page asks what is missing. Nothing is saved from here. */
export function NewRequest({ org, big = false, children = "New request" }: { org: string; big?: boolean; children?: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  return (
    <>
      <Button variant={big ? "primary" : "secondary"} size={big ? "lg" : "md"} icon={big ? undefined : Plus} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New request"
        action={
          <Button
            variant="primary"
            disabled={text.trim().length < 3}
            onClick={() => {
              saveDraftRequest(text.trim());
              router.push(`/${org}/exchange/new?go=1`);
            }}
          >
            Continue
          </Button>
        }
      >
        <div>
          <h3 className="c-t2">What do you need?</h3>
          <p className="c-body c-sec mt-1">Say it in your own words. You check every detail before it’s saved.</p>
        </div>
        <div className="c-list p-2.5">
          <textarea
            aria-label="What do you need"
            rows={4}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="200 GPUs delivered to Munich this quarter"
            className="hl-focusable w-full resize-none rounded-control bg-transparent px-2.5 py-2 text-[1.1875rem] leading-[1.45]"
          />
        </div>
      </Modal>
    </>
  );
}
