"use client";

import { useState, useTransition } from "react";
import { AssistantIcon, Badge, Button, Card, CardBody, CardHeader, ConfirmButton, Confirmed, Field, FormMessage, Group, Input, ListInput, Note, SectionLabel, Select, Textarea, joinList, splitList } from "@huntloop/ui";
import { Check, Plus, Save, Trash2 } from "lucide-react";
import type { IcpRecord, Persona } from "../../../../../lib/data/icp";
import type { Product } from "../../../../../lib/data/product";
import { LookAlikeResult } from "../../../../_components/LookAlikeResult";
import { challengeIcp, type BusinessForChallenge } from "@huntloop/db/icp-challenge";
import { IcpChallenges } from "./IcpChallenges";
import type { LookAlikePreview } from "../../../../../lib/data/look-alike-preview";
import { REGION_OPTIONS, SIZE_BANDS } from "../../../../../lib/onboarding/steps";
import {
  activateIcpAction,
  deleteIcpAction,
  deletePersonaAction,
  previewLookAlikesAction,
  saveIcpAction,
  savePersonaAction,
} from "./actions";

/**
 * The ICP editor — master context §9.
 *
 * Two things §9 asks for that a generic CRUD screen would lose:
 *
 *   · **A small number of high-value questions.** Five lists, not thirty
 *     fields. `IcpStep` in onboarding makes the same argument: a long form
 *     gets filled with guesses, and a guess stored as criteria is
 *     indistinguishable from knowledge the next time anything reads it.
 *   · **Exclusions are their own question**, not negated inclusions. They get
 *     their own field here because they have their own column, and because
 *     §78 needs them separable to stop a strong trigger lifting a company the
 *     user already said is not a fit.
 *
 * Which ICP is being edited is client state rather than a route parameter.
 * Most orgs have exactly one, and giving each a URL would imply a detail page
 * with more on it than this — the list and the editor are one screen.
 */
export function IcpEditor({
  org,
  icps,
  products,
  business,
  canWrite,
}: {
  org: string;
  icps: IcpRecord[];
  products: Product[];
  /** What the profile is checked against: proof on file, and what the other side gets. */
  business: BusinessForChallenge;
  canWrite: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(icps[0]?.id ?? null);
  /* `creating` is separate from "no selection": one means the user asked for
     a blank form, the other means this org has no ICP yet. Collapsing them
     would make the empty state impossible to word, since it could not tell
     "you have none" from "you are adding one". */
  const [creating, setCreating] = useState(icps.length === 0);
  /* Shown here rather than inside the form, which remounts on create. */
  const [created, setCreated] = useState<string | null>(null);

  const selected = creating ? null : (icps.find((i) => i.id === selectedId) ?? icps[0] ?? null);

  return (
    <div className="flex flex-col gap-[26px]">
      {icps.length > 1 && (
        <Card flush>
          <CardHeader
            title="Your customer profiles"
            description="One is active. Everything Huntloop judges is judged against that one."
          />
          <CardBody>
            <ul className="space-y-2">
              {icps.map((icp) => (
                <IcpRow
                  key={icp.id}
                  org={org}
                  icp={icp}
                  selected={!creating && icp.id === selected?.id}
                  canWrite={canWrite}
                  onSelect={() => {
                    setCreating(false);
                    setSelectedId(icp.id);
                  }}
                />
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {created && !creating && <Confirmed title={created} />}

      <IcpForm
        key={creating ? "new" : (selected?.id ?? "none")}
        org={org}
        icp={selected}
        products={products}
        business={business}
        canWrite={canWrite}
        onCancelCreate={icps.length > 0 ? () => setCreating(false) : undefined}
        /* M-13: a created profile is selected for editing, so a second click
           edits it instead of creating a duplicate, and its personas appear. */
        onCreated={(id, message) => {
          setSelectedId(id);
          setCreating(false);
          setCreated(message ?? "Customer profile created.");
        }}
      />

      {canWrite && !creating && (
        <Button
          variant="secondary"
          icon={Plus}
          onClick={() => {
            setCreated(null);
            setCreating(true);
          }}
        >
          Add another customer profile
        </Button>
      )}

      {/* Personas hang off a saved ICP, so they are not offered while one is
          being created — there is no id to attach them to yet, and a form
          that silently discards what you typed is worse than one that waits. */}
      {selected && !creating && (
        <PersonaSection
          org={org}
          icpId={selected.id}
          personas={selected.personas}
          canWrite={canWrite}
        />
      )}
    </div>
  );
}

function IcpRow({
  org,
  icp,
  selected,
  canWrite,
  onSelect,
}: {
  org: string;
  icp: IcpRecord;
  selected: boolean;
  canWrite: boolean;
  onSelect: () => void;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <li
      className={[
        "flex flex-wrap items-center gap-3 rounded-md px-compact py-2.5",
        selected ? "bg-brand-surface" : "bg-well",
      ].join(" ")}
    >
      <button
        type="button"
        onClick={onSelect}
        className="hl-focusable min-w-0 flex-1 text-left"
      >
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate text-ui font-medium text-fg">{icp.name}</span>
          {icp.isActive && <Badge variant="success">Active</Badge>}
          <span className="text-caption text-fg-muted">v{icp.version}</span>
        </span>
      </button>

      {error && <span className="text-caption text-danger">{error}</span>}

      {canWrite && !icp.isActive && (
        <Button
          size="sm"
          variant="secondary"
          icon={Check}
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const res = await activateIcpAction(org, icp.id);
              if (!res.ok) setError(res.error);
            })
          }
        >
          Make active
        </Button>
      )}

      {canWrite && !icp.isActive && (
        <ConfirmButton
          icon={Trash2}
          label={`Remove ${icp.name}`}
          confirmLabel="Remove it"
          pending={pending}
          onConfirm={() =>
            start(async () => {
              setError(null);
              const res = await deleteIcpAction(org, icp.id);
              if (!res.ok) setError(res.error);
            })
          }
        />
      )}
    </li>
  );
}

function IcpForm({
  org,
  icp,
  products,
  business,
  canWrite,
  onCancelCreate,
  onCreated,
}: {
  org: string;
  icp: IcpRecord | null;
  products: Product[];
  business: BusinessForChallenge;
  canWrite: boolean;
  onCancelCreate?: () => void;
  onCreated?: (id: string, message?: string) => void;
}) {
  const [name, setName] = useState(icp?.name ?? "");
  const [productId, setProductId] = useState(icp?.productId ?? products[0]?.id ?? "");
  const [segments, setSegments] = useState(joinList(icp?.segments));
  const [sizes, setSizes] = useState<string[]>(icp?.sizes ?? []);
  const [regions, setRegions] = useState<string[]>(icp?.regions ?? []);
  const [triggers, setTriggers] = useState(joinList(icp?.triggers));
  const [examples, setExamples] = useState(joinList(icp?.exampleCompanies));
  const [exclusions, setExclusions] = useState(joinList(icp?.exclusions));

  const [result, setResult] = useState<
    { ok: true; message?: string } | { ok: false; error: string } | null
  >(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  /* Kept separate from `result`, because a preview is not a save. Sharing the
     banner would let a successful look-up erase the error from a failed save
     — and the message a user most needs to keep on screen is the one saying
     their edit did not persist. */
  const [preview, setPreview] = useState<LookAlikePreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewing, startPreview] = useTransition();

  function previewExamples() {
    setPreview(null);
    setPreviewError(null);
    startPreview(async () => {
      const res = await previewLookAlikesAction(org, {
        name: name || "Untitled",
        productId: productId.startsWith("demo-") ? "" : productId,
        segments: splitList(segments),
        sizes,
        regions,
        triggers: splitList(triggers),
        exampleCompanies: splitList(examples),
        exclusions: splitList(exclusions),
      });
      if (res.ok) setPreview(res.data);
      else setPreviewError(res.error);
    });
  }

  function save() {
    setResult(null);
    setFieldErrors({});
    start(async () => {
      const res = await saveIcpAction(org, {
        // A demo id is not a database id. Sending it would fail the uuid
        // check, so an unconfigured deployment's editor behaves as a create.
        id: icp?.id && !icp.id.startsWith("demo-") ? icp.id : undefined,
        name,
        // Same reasoning for the product: demo products have no row to link.
        productId: productId.startsWith("demo-") ? "" : productId,
        segments: splitList(segments),
        sizes,
        regions,
        triggers: splitList(triggers),
        exampleCompanies: splitList(examples),
        exclusions: splitList(exclusions),
      });
      if (res.ok) {
        const isCreate = !icp?.id || icp.id.startsWith("demo-");
        if (isCreate && onCreated) onCreated(res.data.id, res.message);
        else setResult({ ok: true, message: res.message });
      } else {
        setResult({ ok: false, error: res.error });
        setFieldErrors(res.fieldErrors ?? {});
      }
    });
  }

  const locked = !canWrite || pending;
  const area = (label: string, value: string, set: (v: string) => void, rows: number, opts: { placeholder?: string; note?: string; error?: string } = {}) => (
    <Group title={label} note={opts.error ? <span className="text-danger-text">{opts.error}</span> : (opts.note ?? "One on each line.")}>
      <div className="p-2.5">
        <textarea aria-label={label} rows={rows} value={value} disabled={locked} placeholder={opts.placeholder} onChange={(e) => set(e.target.value)} className="hl-focusable block w-full resize-y rounded-control bg-transparent px-2.5 py-2 text-body disabled:opacity-60" />
      </div>
    </Group>
  );

  return (
    <section aria-label={icp ? `Customer profile: ${icp.name}` : "New customer profile"} className="flex flex-col gap-[26px]">
      {!canWrite && <Note>Your role is read-only. You can see the profile your opportunities are judged against, but not change it.</Note>}

      <div className="c-list">
        <Field label="Name" required error={fieldErrors.name}>
          {(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} disabled={locked} placeholder="Funded software companies" />}
        </Field>
        <Field label="Product" error={fieldErrors.productId}>
          {(a) => (
            <Select {...a} value={productId} onChange={(e) => setProductId(e.target.value)} disabled={locked}>
              <option value="">Not tied to a product</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      {/* The same fixed choices onboarding offers. The size bands parse into
          the range a provider's filter takes, so free text here searched on
          nothing; values saved before this are kept and shown. */}
      <PresetField label="Where they are" options={REGION_OPTIONS} values={regions} onChange={setRegions} disabled={locked} error={fieldErrors.regions} />
      <PresetField label="How many people work there" options={SIZE_BANDS} values={sizes} onChange={setSizes} disabled={locked} error={fieldErrors.sizes} />
      {area("What makes now the moment", triggers, setTriggers, 3, { placeholder: "Hiring in finance, a funding round", error: fieldErrors.triggers })}
      {area("What kind of company", segments, setSegments, 3, { placeholder: "Finance teams at software companies", error: fieldErrors.segments })}
      {area(
        "Companies that are obviously right",
        examples,
        (v) => {
          setExamples(v);
          /* A preview describes the list that produced it. */
          setPreview(null);
          setPreviewError(null);
        },
        3,
        { placeholder: "stripe.com", note: "Dream accounts or customers you have, as web addresses, one on each line. The search widens to match what they have in common.", error: fieldErrors.exampleCompanies },
      )}
      {/* ONB-22: reads the companies now and says what they would add, for a workspace that has not searched yet. */}
      {canWrite && splitList(examples).length > 0 && (
        <div className="-mt-3.5 px-[18px]">
          <Button size="sm" variant="ghost" icon={AssistantIcon} onClick={previewExamples} disabled={previewing || pending} className="-ml-2 text-brand-text hover:text-brand-text">
            {previewing ? "Reading them…" : "Preview what these add"}
          </Button>
          {previewError && (
            <p role="alert" className="c-sm mt-2 text-danger-text">
              {previewError}
            </p>
          )}
          {preview && <LookAlikeResult preview={preview} />}
        </div>
      )}
      {area("Not a fit", exclusions, setExclusions, 3, { note: "A company like this stays down the list however strong its reason. One on each line.", error: fieldErrors.exclusions })}

      {/* ICP-03: stored on the profile and scored against, with no field here.
          A thing that shapes every score has to be somewhere it can be read. */}
      {icp && icp.alsoOnProfile.length > 0 && (
        <Group title="Also on this profile" note="Read from your website when the profile was made. Saving here doesn’t change them, and they still count.">
          <dl>
            {icp.alsoOnProfile.map((entry) => (
              <div key={entry.label} className="c-fld">
                <dt className="c-l">{entry.label}</dt>
                <dd className="c-sec min-w-0">
                  {entry.values.slice(0, 6).join(", ")}
                  {entry.values.length > 6 && ` and ${entry.values.length - 6} more`}
                </dd>
              </div>
            ))}
          </dl>
        </Group>
      )}

      {/* Live, so a question goes away as the form answers it. A blank form has nothing to question yet. */}
      {(icp || segments.trim()) && (
        <IcpChallenges
          org={org}
          challenges={challengeIcp(
            {
              segments: splitList(segments),
              industries: icp?.alsoOnProfile.find((e) => e.label === "Industries")?.values,
              sizes,
              regions,
              triggers: splitList(triggers),
              exclusions: splitList(exclusions),
              exampleCompanies: splitList(examples),
              personas: icp ? icp.personas.length : null,
            },
            business,
          )}
        />
      )}

      <FormMessage result={result} />
      {canWrite && (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={save} disabled={pending}>
            {pending ? "Saving…" : icp ? "Save" : "Create this profile"}
          </Button>
          {onCancelCreate && !icp && (
            <Button variant="ghost" onClick={onCancelCreate} disabled={pending}>
              Cancel
            </Button>
          )}
          <span className="c-sm c-sec">Every score from then on is measured against it.</span>
        </div>
      )}
    </section>
  );
}

/* ── Personas ────────────────────────────────────────────────────────────── */

function PersonaSection({
  org,
  icpId,
  personas,
  canWrite,
}: {
  org: string;
  icpId: string;
  personas: Persona[];
  canWrite: boolean;
}) {
  const [adding, setAdding] = useState(false);

  return (
    <section>
      <SectionLabel>Personas</SectionLabel>
      <Card className="mt-3">
        <CardHeader
          title="Who you are actually talking to"
          description="Titles and pain points for the people inside a fitting company. Used to pick who an opportunity is routed to."
          actions={
            canWrite && !adding ? (
              <Button variant="ghost" size="sm" icon={Plus} onClick={() => setAdding(true)}>
                Add persona
              </Button>
            ) : null
          }
        />
        <CardBody className="space-y-4">
          {personas.length === 0 && !adding && (
            <p className="text-ui text-fg-muted">
              No personas yet. Without one, an opportunity says which company is
              worth approaching but not who inside it.
            </p>
          )}

          {personas.map((p) => (
            <PersonaForm
              key={p.id}
              org={org}
              icpId={icpId}
              persona={p}
              canWrite={canWrite}
            />
          ))}

          {adding && (
            <PersonaForm
              org={org}
              icpId={icpId}
              persona={null}
              canWrite={canWrite}
              onDone={() => setAdding(false)}
            />
          )}
        </CardBody>
      </Card>
    </section>
  );
}

function PersonaForm({
  org,
  icpId,
  persona,
  canWrite,
  onDone,
}: {
  org: string;
  icpId: string;
  persona: Persona | null;
  canWrite: boolean;
  onDone?: () => void;
}) {
  const [name, setName] = useState(persona?.name ?? "");
  const [titlePatterns, setTitlePatterns] = useState(joinList(persona?.titlePatterns));
  const [seniority, setSeniority] = useState(joinList(persona?.seniority));
  const [painPoints, setPainPoints] = useState(joinList(persona?.painPoints));

  const [result, setResult] = useState<
    { ok: true; message?: string } | { ok: false; error: string } | null
  >(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const isDemo = Boolean(persona?.id?.startsWith("demo-")) || icpId.startsWith("demo-");

  function save() {
    setResult(null);
    setFieldErrors({});
    start(async () => {
      const res = await savePersonaAction(org, {
        id: persona?.id && !isDemo ? persona.id : undefined,
        icpId,
        name,
        titlePatterns: splitList(titlePatterns),
        seniority: splitList(seniority),
        painPoints: splitList(painPoints),
      });
      if (res.ok) {
        setResult({ ok: true, message: res.message });
        onDone?.();
      } else {
        setResult({ ok: false, error: res.error });
        setFieldErrors(res.fieldErrors ?? {});
      }
    });
  }

  return (
    <div data-boxed className="space-y-4 rounded-md bg-well p-card">
      <Field label="Persona" required error={fieldErrors.name}>
        {(a) => (
          <Input
            {...a}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!canWrite || pending}
            placeholder="Platform engineering lead"
          />
        )}
      </Field>

      <div className="grid gap-4 @2xl:grid-cols-2">
        <Field
          label="Title patterns"
          hint="One per line."
          error={fieldErrors.titlePatterns}
        >
          {(a) => (
            <ListInput
              {...a}
              value={titlePatterns}
              onChange={(e) => setTitlePatterns(e.target.value)}
              disabled={!canWrite || pending}
              rows={3}
            />
          )}
        </Field>

        <Field label="Seniority" hint="One per line." error={fieldErrors.seniority}>
          {(a) => (
            <ListInput
              {...a}
              value={seniority}
              onChange={(e) => setSeniority(e.target.value)}
              disabled={!canWrite || pending}
              rows={3}
            />
          )}
        </Field>
      </div>

      <Field
        label="Pain points"
        hint="What this person is trying to fix. One per line."
        error={fieldErrors.painPoints}
      >
        {(a) => (
          <Textarea
            {...a}
            value={painPoints}
            onChange={(e) => setPainPoints(e.target.value)}
            disabled={!canWrite || pending}
            rows={3}
          />
        )}
      </Field>

      <FormMessage result={result} />

      {canWrite && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="primary" icon={Save} onClick={save} disabled={pending}>
            {pending ? "Saving…" : persona ? "Save persona" : "Add persona"}
          </Button>
          {persona && (
            <ConfirmButton
              icon={Trash2}
              label="Remove this persona"
              confirmLabel="Remove it"
              pending={pending}
              onConfirm={() =>
                start(async () => {
                  const res = await deletePersonaAction(org, persona.id);
                  setResult(
                    res.ok
                      ? { ok: true, message: res.message }
                      : { ok: false, error: res.error },
                  );
                })
              }
            />
          )}
          {onDone && !persona && (
            <Button size="sm" variant="ghost" onClick={onDone} disabled={pending}>
              Cancel
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * A fixed set of choices plus whatever older free-text values the profile
 * already holds, so switching the field to presets loses nothing.
 */
function PresetField({
  label,
  options,
  values,
  onChange,
  disabled,
  error,
}: {
  label: string;
  options: readonly string[];
  values: string[];
  onChange: (next: string[]) => void;
  disabled: boolean;
  error?: string;
}) {
  const toggle = (value: string) =>
    onChange(values.includes(value) ? values.filter((v) => v !== value) : [...values, value]);
  const custom = values.filter((v) => !options.includes(v));

  return (
    <Group title={label} note={error ? <span className="text-danger-text">{error}</span> : undefined}>
      <div role="group" aria-label={label} className="c-chips px-[18px] py-4">
        {[...options, ...custom].map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={values.includes(option)}
            disabled={disabled}
            onClick={() => toggle(option)}
            title={options.includes(option) ? undefined : "Saved earlier as free text"}
            className="c-chip hl-focusable hl-press disabled:opacity-60"
          >
            {option}
          </button>
        ))}
      </div>
    </Group>
  );
}
