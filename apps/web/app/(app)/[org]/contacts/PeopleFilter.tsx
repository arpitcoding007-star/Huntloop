"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ListFilter } from "lucide-react";
import { Button, Modal } from "@huntloop/ui";

/** Search and the decision-maker filter. Both live in the address, so a filtered list is a link you can share. */
export function PeopleFilter({ org, q, decisionMakers }: { org: string; q: string; decisionMakers: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(q);
  const [only, setOnly] = useState(decisionMakers);
  const go = (nextName: string, nextOnly: boolean) => {
    const query = new URLSearchParams({ ...(nextName.trim() ? { q: nextName.trim() } : {}), ...(nextOnly ? { dm: "1" } : {}) });
    router.push(`/${org}/contacts${query.size ? `?${query}` : ""}`);
    setOpen(false);
  };
  return (
    <>
      <Button icon={ListFilter} onClick={() => setOpen(true)}>
        Filter
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Filter"
        size="sm"
        action={
          <Button variant="primary" onClick={() => go(name, only)}>
            Show
          </Button>
        }
      >
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            go(name, only);
          }}
        >
          <div className="c-list">
            <div className="c-fld">
              <label htmlFor="people-search">Name or title</label>
              <input id="people-search" type="search" value={name} placeholder="Head of Finance" onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="c-fld">
              <label htmlFor="people-dm" className="!w-auto flex-1">
                Decision makers only
              </label>
              <input id="people-dm" type="checkbox" role="switch" checked={only} onChange={(e) => setOnly(e.target.checked)} />
            </div>
          </div>
        </form>
      </Modal>
    </>
  );
}
