"use client";

import { useCallback, useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button, ConfirmButton, Field, FormMessage, Input, Textarea } from "@huntloop/ui";
import { ChevronDown, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { byCategory, pendingProducts, type BusinessProduct, type BusinessStage } from "@huntloop/db/business";
import type { BusinessView } from "../../../lib/data/business";
import { removeBusinessProductAction, saveBusinessProductAction } from "./assistant/knowledge/business-actions";

/**
 * Everything the company sells, explained: one row each, opening to all
 * that is known about it. On Home under Getting started, and on Business
 * knowledge, where it can also be corrected.
 *
 * It fills itself in. When the site has been read but its products have not,
 * the first screen that shows the list asks for them step by step
 * (`/api/business/read`), and rows appear as each step lands.
 */

/** Steps for the longest list, with room for another tab's turn. */
const MAX_STEPS = 24;
const WAIT_MS = 6_000;

type Answer = { ok: true; stage: BusinessStage; busy: boolean } | { ok: false; error: string };

async function askForStep(org: string, again: boolean): Promise<Answer> {
  try {
    const res = await fetch("/api/business/read", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ org, again }) });
    return (await res.json()) as Answer;
  } catch {
    return { ok: false, error: "The connection dropped while your website was being read." };
  }
}

export function BusinessCatalogue({
  org,
  view,
  mayRead,
  mayEdit = false,
  heading: Heading = "h3",
}: {
  org: string;
  view: BusinessView;
  /** This person may spend a model run, so the list may fill itself in. */
  mayRead: boolean;
  mayEdit?: boolean;
  heading?: "h2" | "h3";
}) {
  const router = useRouter();
  const titleId = useId();
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const alive = useRef(true);
  const begun = useRef<string | null>(null);

  const { business, stage, site } = view;
  const unfinished = view.canRead && mayRead && (stage === "none" || stage === "details");

  const read = useCallback(
    async (again: boolean) => {
      setReading(true);
      setError(null);
      for (let i = 0; i < MAX_STEPS && alive.current; i++) {
        const step = await askForStep(org, again && i === 0);
        if (!alive.current) return;
        if (!step.ok) {
          setError(step.error);
          break;
        }
        if (step.busy) await new Promise((done) => setTimeout(done, WAIT_MS));
        router.refresh();
        if (!step.busy && (step.stage === "ready" || step.stage === "failed")) break;
      }
      if (alive.current) setReading(false);
    },
    [org, router],
  );

  /* Once per reading on this page: an error waits for a person to press Try again. */
  useEffect(() => {
    alive.current = true;
    if (unfinished && begun.current !== view.reading) {
      begun.current = view.reading;
      void read(false);
    }
    return () => {
      alive.current = false;
    };
  }, [unfinished, view.reading, read]);

  const products = byCategory(business?.products ?? []).flatMap((g) => g.products);
  const problem = error ?? (stage === "failed" ? (business?.error ?? "Huntloop could not work out what this website sells.") : null);
  if (!view.canRead && products.length === 0) return null;

  const unread = new Set(business ? pendingProducts(business).map((p) => p.id) : []);
  const waiting = unread.size;
  const known = products.length - waiting;

  return (
    <section aria-labelledby={titleId}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Heading id={titleId} className="text-body font-semibold text-fg">
          Products and services
        </Heading>
        {products.length > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-hover px-1.5 text-micro font-semibold text-fg-secondary tabular-nums">
            {products.length}
          </span>
        )}
        {mayEdit && business?.overview && !adding && (
          <Button size="sm" variant="ghost" icon={Plus} className="ml-auto" onClick={() => setAdding(true)}>
            Add one
          </Button>
        )}
      </div>

      <p className="mt-0.5 text-caption text-fg-muted" role="status">
        {reading && products.length === 0
          ? `Reading ${site ?? "your website"} to find everything you sell. This takes about a minute, and you can carry on meanwhile.`
          : reading && stage === "none"
            ? `Reading ${site ?? "your website"} again to understand it better. What you see stays until that is done.`
          : reading && waiting > 0
            ? `Reading each one in full: ${known} of ${products.length} done.`
            : products.length > 0
              ? `Everything found on ${site ?? "your website"}, with how each one works and who it is for. Open one to see all of it.`
              : !problem && stage === "ready"
                ? "No products or services are named on your website."
                : !problem && !mayRead
                  ? "Your products have not been read from the website yet."
                  : null}
      </p>

      {problem && !reading && (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <p role="alert" className="text-ui text-fg-secondary">
            {problem}
          </p>
          {mayRead && view.canRead && (
            <Button size="sm" variant="secondary" icon={RefreshCw} onClick={() => void read(true)}>
              Try again
            </Button>
          )}
        </div>
      )}

      {adding && <ProductForm org={org} onDone={() => setAdding(false)} />}

      {products.length > 0 && (
        <ul className="-mx-3 mt-2 grid items-start gap-x-2 gap-y-1 @3xl:grid-cols-2">
          {products.map((p) => (
            <ProductRow key={p.id} org={org} product={p} unread={unread.has(p.id)} mayEdit={mayEdit} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** `unread`: its own page is still to be read, so what is missing may yet come. */
function ProductRow({ org, product, unread, mayEdit }: { org: string; product: BusinessProduct; unread: boolean; mayEdit: boolean }) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const line = product.oneLine || (unread ? "Its page is still to be read." : "Named on your website, but not explained there.");
  return (
    <li className={open ? "rounded-md bg-hover @3xl:col-span-2" : ""}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen(!open)}
        className={`hl-focusable flex w-full items-start gap-3 rounded-md px-3 py-2.5 text-left transition-colors duration-(--hl-duration-fast) max-lg:min-h-11 ${open ? "" : "hover:bg-hover"}`}
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-ui font-medium text-fg">{product.name}</span>
            <span className="text-caption text-fg-muted">{product.category}</span>
          </span>
          <span className="mt-0.5 block text-caption leading-prose text-fg-secondary">{line}</span>
        </span>
        <ChevronDown aria-hidden className={`mt-0.5 size-4 shrink-0 text-fg-muted transition-transform duration-(--hl-duration-fast) ${open ? "rotate-180" : ""}`} />
      </button>
      <div id={panel} hidden={!open} className="px-3 pb-3">
        {open && <ProductPanel org={org} product={product} unread={unread} mayEdit={mayEdit} />}
      </div>
    </li>
  );
}

function ProductPanel({ org, product, unread, mayEdit }: { org: string; product: BusinessProduct; unread: boolean; mayEdit: boolean }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const d = product.details;

  if (editing) return <ProductForm org={org} product={product} onDone={() => setEditing(false)} />;
  return (
    <div className="space-y-4">
      {d ? (
        <>
          {d.about !== product.oneLine && <p className="max-w-3xl text-ui leading-prose text-fg">{d.about}</p>}
          <dl className="grid gap-x-8 gap-y-4 @3xl:grid-cols-2">
            <Fact label="How it works" wide={!d.different}>{d.howItWorks}</Fact>
            <Fact label="What sets it apart">{d.different}</Fact>
            <Fact label="Who it is for">{d.customers}</Fact>
            <Fact label="The problem it solves">{d.problem}</Fact>
            <Fact label="Its place in the range" wide>{d.fits}</Fact>
            <Fact label="Price" wide={!d.availability}>{d.price?.text ?? "Not published on your website."}</Fact>
            <Fact label="Can it be used today?">{d.availability}</Fact>
            {d.features.length > 0 && (
              <Fact label="What it does" wide>
                <ul className="grid gap-x-8 gap-y-2 @3xl:grid-cols-2">
                  {d.features.map((f) => (
                    <li key={f.name}>
                      <span className="font-medium text-fg">{f.name}.</span> {f.meaning}
                    </li>
                  ))}
                </ul>
              </Fact>
            )}
            <Bullets label="When people use it" items={d.useCases} />
            <Bullets label="Good to know" items={d.goodToKnow} />
          </dl>
        </>
      ) : (
        <p className="text-ui text-fg-secondary">
          {unread ? "Its page is still to be read. The full description appears here when it has been." : "The website names it without saying more."}
          {!unread && mayEdit && " Add what it does, and Huntloop will use your words."}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-caption">
        {product.edited && <span className="text-fg-muted">Corrected by your team.</span>}
        {product.pages.map((url) => (
          <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="hl-focusable rounded-sm text-brand-text hover:underline">
            {pageName(url)}
          </a>
        ))}
        {mayEdit && (
          <span className="ml-auto flex items-center gap-2">
            <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(true)}>
              Correct it
            </Button>
            <ConfirmButton
              icon={Trash2}
              label={`Remove ${product.name}`}
              confirmLabel="Remove"
              pending={pending}
              onConfirm={() =>
                start(async () => {
                  const res = await removeBusinessProductAction(org, product.id);
                  if (!res.ok) setError(res.error);
                })
              }
            />
          </span>
        )}
      </div>
      {error && <FormMessage result={{ ok: false, error }} />}
    </div>
  );
}

function Fact({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className={wide ? "@3xl:col-span-2" : ""}>
      <dt className="text-caption font-medium text-fg-muted">{label}</dt>
      <dd className="mt-0.5 text-ui leading-prose text-fg-secondary">{children}</dd>
    </div>
  );
}

function Bullets({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <Fact label={label}>
      <ul className="list-disc space-y-1 pl-4">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </Fact>
  );
}

function pageName(url: string): string {
  try {
    const u = new URL(url);
    return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/$/, "")}`;
  } catch {
    return url;
  }
}

function ProductForm({ org, product, onDone }: { org: string; product?: BusinessProduct; onDone: () => void }) {
  const d = product?.details;
  const [v, setV] = useState({
    name: product?.name ?? "",
    category: product?.category ?? "",
    oneLine: product?.oneLine ?? "",
    about: d?.about ?? "",
    howItWorks: d?.howItWorks ?? "",
    different: d?.different ?? "",
    customers: d?.customers ?? "",
    price: d?.price?.text ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (key: keyof typeof v) => (e: { target: { value: string } }) => setV((now) => ({ ...now, [key]: e.target.value }));

  return (
    <form
      className="mt-2 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await saveBusinessProductAction(org, { ...v, ...(product ? { id: product.id } : {}) });
          if (res.ok) return onDone();
          setError(res.error);
          setErrors(res.fieldErrors ?? {});
        });
      }}
    >
      <div className="grid gap-4 @3xl:grid-cols-2">
        <Field label="Name" required error={errors.name}>
          {(a) => <Input {...a} value={v.name} maxLength={120} onChange={set("name")} disabled={pending} />}
        </Field>
        <Field label="Group" hint="Products that belong together share one." error={errors.category}>
          {(a) => <Input {...a} value={v.category} maxLength={60} onChange={set("category")} disabled={pending} />}
        </Field>
      </div>
      <Field label="What it does, in one sentence" required error={errors.oneLine}>
        {(a) => <Input {...a} value={v.oneLine} maxLength={300} onChange={set("oneLine")} disabled={pending} />}
      </Field>
      <Field label="In more detail" error={errors.about}>
        {(a) => <Textarea {...a} rows={3} value={v.about} maxLength={1500} onChange={set("about")} disabled={pending} />}
      </Field>
      <div className="grid gap-4 @3xl:grid-cols-2">
        <Field label="How it works" error={errors.howItWorks}>
          {(a) => <Textarea {...a} rows={3} value={v.howItWorks} maxLength={1200} onChange={set("howItWorks")} disabled={pending} />}
        </Field>
        <Field label="What sets it apart" error={errors.different}>
          {(a) => <Textarea {...a} rows={3} value={v.different} maxLength={800} onChange={set("different")} disabled={pending} />}
        </Field>
      </div>
      <div className="grid gap-4 @3xl:grid-cols-2">
        <Field label="Who it is for" error={errors.customers}>
          {(a) => <Textarea {...a} rows={2} value={v.customers} maxLength={600} onChange={set("customers")} disabled={pending} />}
        </Field>
        <Field label="Price" error={errors.price}>
          {(a) => <Textarea {...a} rows={2} value={v.price} maxLength={400} onChange={set("price")} disabled={pending} />}
        </Field>
      </div>
      {error && <FormMessage result={{ ok: false, error }} />}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" size="sm" disabled={pending || !v.name.trim() || !v.oneLine.trim()}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
