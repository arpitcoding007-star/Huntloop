"use client";

import { useState, useTransition } from "react";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmButton,
  Field,
  FormMessage,
  Input,
  joinList,
  ListInput,
  Note,
  splitList,
  Textarea,
} from "@huntloop/ui";
import { Globe, Save, Trash2 } from "lucide-react";
import type { Product } from "../../../../../lib/data/product";
import { deleteProductAction, draftProductFromWebsiteAction, saveProductAction } from "./actions";
import { trackLoop } from "../../../../../lib/loop/bus";

/**
 * The product editor — master context §8.
 *
 * Controlled inputs plus `useTransition` rather than `useActionState`: the
 * delete button and the save button are two actions against one form, and
 * `useActionState` binds a form to exactly one. The pending flag has to cover
 * both or the second one looks inert while it runs.
 *
 * `canWrite` is passed rather than inferred. A viewer gets the same screen
 * with the controls replaced by an explanation — hiding the form entirely
 * would leave them unable to read the product their opportunities are scored
 * against, which is information they are entitled to.
 */
export function ProductForm({
  org,
  product,
  canWrite,
  onCreated,
  onRemoved,
}: {
  org: string;
  product: Product | null;
  canWrite: boolean;
  /** Called with the new id after a create, so the list can select it. */
  onCreated?: (id: string, message?: string) => void;
  /** Called after this product is removed. */
  onRemoved?: (message?: string) => void;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [website, setWebsite] = useState(product?.website ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [valueProps, setValueProps] = useState(joinList(product?.valueProps));
  const [proofPoints, setProofPoints] = useState(joinList(product?.proofPoints));
  const [audience, setAudience] = useState(product?.audience ?? "");
  const [positioning, setPositioning] = useState(product?.positioning ?? "");
  const [aiNotes, setAiNotes] = useState(product?.aiNotes ?? "");

  const [result, setResult] = useState<
    { ok: true; message?: string } | { ok: false; error: string } | null
  >(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const [draftUrl, setDraftUrl] = useState("");
  const [drafting, startDraft] = useTransition();
  const [draftResult, setDraftResult] = useState<
    { ok: true; message?: string } | { ok: false; error: string } | null
  >(null);

  /* Fills the form; saving stays a separate, deliberate step. */
  function draft() {
    setDraftResult(null);
    startDraft(async () => {
      const res = await trackLoop("websiteScanning", draftProductFromWebsiteAction(org, draftUrl));
      if (!res.ok) {
        setDraftResult({ ok: false, error: res.error });
        return;
      }
      setName(res.data.name);
      setWebsite(res.data.website);
      setDescription(res.data.description);
      setValueProps(joinList(res.data.valueProps));
      setProofPoints(joinList(res.data.proofPoints));
      setAudience(res.data.audience);
      setPositioning(res.data.positioning);
      setDraftResult({ ok: true, message: res.message });
    });
  }

  function save() {
    setResult(null);
    setFieldErrors({});
    start(async () => {
      const res = await saveProductAction(org, {
        id: product?.id && !product.id.startsWith("demo-") ? product.id : undefined,
        name,
        website,
        description,
        valueProps: splitList(valueProps),
        proofPoints: splitList(proofPoints),
        audience,
        positioning,
        aiNotes,
      });
      if (res.ok) {
        const created = !product?.id || product.id.startsWith("demo-");
        if (created && onCreated) onCreated(res.data.id, res.message);
        else setResult({ ok: true, message: res.message });
      } else {
        setResult({ ok: false, error: res.error });
        setFieldErrors(res.fieldErrors ?? {});
      }
    });
  }

  function remove() {
    if (!product?.id) return;
    setResult(null);
    start(async () => {
      const res = await deleteProductAction(org, product.id);
      if (res.ok && onRemoved) onRemoved(res.message);
      else setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
    });
  }

  return (
    <Card>
      <CardHeader
        title={product ? "Your product" : "Describe your product"}
        description="Everything downstream is judged against this. The customer profile, what counts as a fit, and every why-now."
        actions={
          canWrite && product ? (
            <ConfirmButton
              icon={Trash2}
              label="Remove this product"
              confirmLabel="Remove it"
              pending={pending}
              onConfirm={remove}
            />
          ) : null
        }
      />
      <CardBody className="space-y-5">
        {!canWrite && (
          <Note>
            Your role is read-only. You can see what your opportunities are scored
            against, but not change it.
          </Note>
        )}

        {canWrite && !product && (
          <div className="rounded-md border border-line bg-canvas p-3">
            <div className="flex flex-wrap items-end gap-2">
              <Field
                label="Draft from a website"
                hint="Huntloop reads the site and fills the form. Nothing is saved until you create the product."
                className="min-w-[220px] flex-1"
              >
                {(a) => (
                  <Input
                    {...a}
                    value={draftUrl}
                    onChange={(e) => setDraftUrl(e.target.value)}
                    disabled={drafting}
                    placeholder="https://product.example.com"
                  />
                )}
              </Field>
              <Button
                variant="neutral"
                icon={Globe}
                onClick={draft}
                disabled={drafting || pending}
                pending={draftUrl.trim() ? undefined : "Enter the product's website first."}
              >
                {drafting ? "Reading the site…" : "Draft it"}
              </Button>
            </div>
            <FormMessage result={draftResult} className="mt-2" />
          </div>
        )}

        <Field label="Name" required error={fieldErrors.name}>
          {(a) => (
            <Input
              {...a}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!canWrite || pending}
              placeholder="What you sell"
            />
          )}
        </Field>

        <Field
          label="Website"
          hint="Used when researching how you're positioned."
          error={fieldErrors.website}
        >
          {(a) => (
            <Input
              {...a}
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              disabled={!canWrite || pending}
              placeholder="https://example.com"
            />
          )}
        </Field>

        <Field
          label="What it does"
          hint="Plain language. This is the sentence every qualification judgement is made against."
          error={fieldErrors.description}
        >
          {(a) => (
            <Textarea
              {...a}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={!canWrite || pending}
              rows={3}
            />
          )}
        </Field>

        <Field
          label="Value propositions"
          hint="One per line."
          error={fieldErrors.valueProps}
        >
          {(a) => (
            <ListInput
              {...a}
              value={valueProps}
              onChange={(e) => setValueProps(e.target.value)}
              disabled={!canWrite || pending}
              rows={4}
            />
          )}
        </Field>

        <Field
          label="Proof points"
          hint="Customers, numbers, results, one per line. Outreach cites these rather than inventing them."
          error={fieldErrors.proofPoints}
        >
          {(a) => (
            <ListInput
              {...a}
              value={proofPoints}
              onChange={(e) => setProofPoints(e.target.value)}
              disabled={!canWrite || pending}
              rows={4}
            />
          )}
        </Field>

        <Field label="Who it's for" hint="The buyers this product is for, in your words. Writing and scoring for this product use it." error={fieldErrors.audience}>
          {(a) => (
            <Textarea {...a} value={audience} maxLength={2000} onChange={(e) => setAudience(e.target.value)} disabled={!canWrite || pending} rows={2} />
          )}
        </Field>

        <Field label="Positioning" hint="How it differs from the alternatives a buyer would consider." error={fieldErrors.positioning}>
          {(a) => (
            <Textarea {...a} value={positioning} maxLength={2000} onChange={(e) => setPositioning(e.target.value)} disabled={!canWrite || pending} rows={2} />
          )}
        </Field>

        <Field
          label="Notes for the AI"
          hint="Standing guidance for anything written about this product: claims to avoid, tone, words to use. Only work about this product reads it."
          error={fieldErrors.aiNotes}
        >
          {(a) => (
            <Textarea {...a} value={aiNotes} maxLength={4000} onChange={(e) => setAiNotes(e.target.value)} disabled={!canWrite || pending} rows={3} />
          )}
        </Field>

        <FormMessage result={result} />

        {canWrite && (
          <div className="flex items-center gap-2">
            <Button variant="primary" icon={Save} onClick={save} disabled={pending}>
              {pending ? "Saving…" : product ? "Save changes" : "Create product"}
            </Button>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
