"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { Button, ConfirmButton, Field, FormMessage, Input, Modal, Textarea } from "@huntloop/ui";
import type { Company } from "../../../../lib/data/company";
import { deleteCompanyAction, saveCompanyAction } from "./actions";

/**
 * Who a company is, where, and how big: the identifying facts only. A box that
 * let someone type a problem straight into the record would make rows that
 * look the same as researched ones (§7), so everything judgemental arrives
 * through research.
 */
export function CompanyForm({
  org,
  company,
  canWrite,
  onDone,
}: {
  org: string;
  company: Company | null;
  canWrite: boolean;
  onDone: (message?: string) => void;
}) {
  const [name, setName] = useState(company?.name ?? "");
  const [domain, setDomain] = useState(company?.canonicalDomain ?? "");
  const [website, setWebsite] = useState(company?.website ?? "");
  const [industry, setIndustry] = useState(company?.industry ?? "");
  const [country, setCountry] = useState(company?.country ?? "");
  const [region, setRegion] = useState(company?.region ?? "");
  const [employees, setEmployees] = useState(
    company?.employeeCount === null || company?.employeeCount === undefined
      ? ""
      : String(company.employeeCount),
  );
  const [businessModel, setBusinessModel] = useState(company?.businessModel ?? "");
  const [description, setDescription] = useState(company?.description ?? "");

  const [result, setResult] = useState<
    { ok: true; message?: string } | { ok: false; error: string } | null
  >(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  /* On a phone a new company asks for its name and domain; the rest is a press away, or open where something in it needs fixing. */
  const [asked, setAsked] = useState(false);
  const more = asked || Boolean(company) || Object.keys(fieldErrors).some((k) => k !== "name" && k !== "domain");
  const [pending, start] = useTransition();

  const isDemo = Boolean(company?.id.startsWith("demo-"));

  function save() {
    setResult(null);
    setFieldErrors({});
    start(async () => {
      const res = await saveCompanyAction(org, {
        id: company && !isDemo ? company.id : undefined,
        name,
        domain,
        website,
        industry,
        country,
        region,
        businessModel,
        description,
        /* An empty box is "not known", which is NULL — not 0. A 0 here would
           assert a company with no employees, which is a finding nobody made.
           `Number("")` is 0, so the empty case is handled before parsing. */
        employeeCount: employees.trim() === "" ? null : Number(employees),
      });
      if (res.ok) {
        onDone(res.message ?? "Saved.");
      } else {
        setResult({ ok: false, error: res.error });
        setFieldErrors(res.fieldErrors ?? {});
      }
    });
  }

  return (
    <Modal
      open
      onClose={() => onDone()}
      title={company ? `Edit ${company.name}` : "Add a company"}
      action={
        canWrite ? (
          <Button variant="primary" onClick={save} disabled={pending}>
            {pending ? "Saving…" : company ? "Save changes" : "Add company"}
          </Button>
        ) : undefined
      }
    >
      <p className="c-sm c-sec">The facts that identify it. Problems and reasons to talk come from research, with evidence behind them.</p>
        <div className="grid gap-5 @2xl:grid-cols-2">
          <Field label="Name" required error={fieldErrors.name}>
            {(a) => (
              <Input
                {...a}
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={!canWrite || pending}
                placeholder="Acme"
              />
            )}
          </Field>

          <Field
            label="Domain"
            required
            hint="The company's own domain. Paste a URL if that is easier. It is reduced to the host."
            error={fieldErrors.domain}
          >
            {(a) => (
              <Input
                {...a}
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                disabled={!canWrite || pending}
                placeholder="acme.com"
              />
            )}
          </Field>
        </div>

        {!more && (
          <Button variant="ghost" onClick={() => setAsked(true)} className="self-start text-brand-text hover:text-brand-text lg:hidden">
            Add more details
          </Button>
        )}
        <div className={more ? "contents" : "hidden lg:contents"}>
        <div className="grid gap-5 @2xl:grid-cols-2">
          <Field label="Website" error={fieldErrors.website}>
            {(a) => (
              <Input
                {...a}
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                disabled={!canWrite || pending}
                placeholder="https://acme.com"
              />
            )}
          </Field>

          <Field label="Industry" error={fieldErrors.industry}>
            {(a) => (
              <Input
                {...a}
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                disabled={!canWrite || pending}
                placeholder="AI infrastructure"
              />
            )}
          </Field>
        </div>

        <div className="grid gap-5 @2xl:grid-cols-3">
          <Field label="Country" error={fieldErrors.country}>
            {(a) => (
              <Input
                {...a}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                disabled={!canWrite || pending}
                placeholder="US"
              />
            )}
          </Field>

          <Field label="Region" error={fieldErrors.region}>
            {(a) => (
              <Input
                {...a}
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                disabled={!canWrite || pending}
                placeholder="San Francisco, CA"
              />
            )}
          </Field>

          <Field
            label="People"
            hint="Leave blank if unknown."
            error={fieldErrors.employeeCount}
          >
            {(a) => (
              <Input
                {...a}
                type="number"
                min={0}
                value={employees}
                onChange={(e) => setEmployees(e.target.value)}
                disabled={!canWrite || pending}
                placeholder=""
              />
            )}
          </Field>
        </div>

        <Field label="Business model" error={fieldErrors.businessModel}>
          {(a) => (
            <Input
              {...a}
              value={businessModel}
              onChange={(e) => setBusinessModel(e.target.value)}
              disabled={!canWrite || pending}
              placeholder="B2B SaaS"
            />
          )}
        </Field>

        <Field
          label="What they do"
          hint="Plain description. Not a judgement about whether they are a fit."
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
        </div>

        <FormMessage result={result} />

        {company && canWrite && (
          <div>
            <ConfirmButton
              icon={Trash2}
              label={`Remove ${company.name}`}
              confirmLabel="Remove it"
              pending={pending}
              onConfirm={() =>
                start(async () => {
                  const res = await deleteCompanyAction(org, company.id);
                  if (res.ok) onDone(res.message ?? `${company.name} removed.`);
                  else setResult({ ok: false, error: res.error });
                })
              }
            />
          </div>
        )}
    </Modal>
  );
}
