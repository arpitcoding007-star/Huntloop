"use client";

import { useState, useTransition } from "react";
import { Save, X } from "lucide-react";
import { Button, Card, CardBody, CardHeader, Field, FormMessage, Input, Select } from "@huntloop/ui";
import {
  DEPARTMENTS,
  DEPARTMENT_LABELS,
  EMPLOYMENT_LABELS,
  EMPLOYMENT_TYPES,
  MAX_SPECIALIZATION_CHARS,
  MAX_SPECIALIZATIONS,
  MAX_TITLE_CHARS,
  SENIORITIES,
  SENIORITY_LABELS,
  TITLE_SUGGESTIONS,
  readTitle,
} from "../../../../../lib/onboarding/profile-taxonomy";
import type { ProfileDetails } from "../../../../../lib/data/profile";
import { saveProfileDetailsAction } from "./profile-actions";

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

/**
 * The optional half of the professional profile, asked here rather than in
 * onboarding so sign-up stays three fields. Every field may be left blank.
 */
export function ProfileDetailsCard({ org, details, live }: { org: string; details: ProfileDetails; live: boolean }) {
  const [title, setTitle] = useState(details.jobTitle);
  const [department, setDepartment] = useState<string>(details.department ?? "");
  const [seniority, setSeniority] = useState<string>(details.seniority ?? "");
  const [employment, setEmployment] = useState<string>(details.employmentType ?? "");
  const [specializations, setSpecializations] = useState<string[]>(details.specializations);
  const [draft, setDraft] = useState("");
  const [consent, setConsent] = useState(details.networkConsent);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  const disabled = !live || pending;
  const full = specializations.length >= MAX_SPECIALIZATIONS;

  const addSpecialization = () => {
    const value = draft.trim().replace(/\s+/g, " ").slice(0, MAX_SPECIALIZATION_CHARS);
    if (!value || specializations.length >= MAX_SPECIALIZATIONS) return;
    if (!specializations.some((s) => s.toLowerCase() === value.toLowerCase())) setSpecializations([...specializations, value]);
    setDraft("");
  };

  const save = () =>
    start(async () => {
      setResult(null);
      setErrors({});
      const res = await saveProfileDetailsAction(org, {
        jobTitle: title,
        department,
        seniority,
        employmentType: employment,
        specializations,
        networkConsent: consent,
      });
      if (res.ok) setResult({ ok: true, message: res.message });
      else {
        setResult({ ok: false, error: res.error });
        setErrors(res.fieldErrors ?? {});
      }
    });

  return (
    <Card id="professional">
      <CardHeader
        title="Your work"
        description="Optional, and visible to your teammates. Nothing here limits what you can use."
      />
      <CardBody className="space-y-4">
        <div className="grid gap-4 @2xl:grid-cols-2">
          <Field label="Job title" hint="Any title. Department and seniority follow it until you change them." error={errors.jobTitle}>
            {(a) => (
              <>
                <Input
                  {...a}
                  list="hl-title-suggestions"
                  value={title}
                  maxLength={MAX_TITLE_CHARS}
                  disabled={disabled}
                  onChange={(e) => {
                    const next = e.target.value;
                    const before = readTitle(title);
                    const after = readTitle(next);
                    /* Follow the title only while the field still shows what the old title implied. */
                    if (department === (before.department ?? "")) setDepartment(after.department ?? "");
                    if (seniority === (before.seniority ?? "")) setSeniority(after.seniority ?? "");
                    setTitle(next);
                  }}
                />
                <datalist id="hl-title-suggestions">
                  {TITLE_SUGGESTIONS.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
          <Field label="Employment" error={errors.employmentType}>
            {(a) => (
              <Select {...a} value={employment} disabled={disabled} onChange={(e) => setEmployment(e.target.value)}>
                <option value="">Not said</option>
                {EMPLOYMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {EMPLOYMENT_LABELS[t]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Department" error={errors.department}>
            {(a) => (
              <Select {...a} value={department} disabled={disabled} onChange={(e) => setDepartment(e.target.value)}>
                <option value="">Not said</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {DEPARTMENT_LABELS[d]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Seniority" error={errors.seniority}>
            {(a) => (
              <Select {...a} value={seniority} disabled={disabled} onChange={(e) => setSeniority(e.target.value)}>
                <option value="">Not said</option>
                {SENIORITIES.map((s) => (
                  <option key={s} value={s}>
                    {SENIORITY_LABELS[s]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        <Field
          label="Specialisations"
          hint={`What you know best, in a few words each: "hardware wallets", "SOC 2", "EMEA channel". Up to ${MAX_SPECIALIZATIONS}.`}
          error={errors.specializations}
        >
          {(a) => (
            <div className="space-y-2">
              <div className="flex gap-2">
                <Input
                  {...a}
                  value={draft}
                  maxLength={MAX_SPECIALIZATION_CHARS}
                  disabled={disabled || full}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSpecialization();
                    }
                  }}
                />
                <Button disabled={disabled || full || !draft.trim()} onClick={addSpecialization}>
                  Add
                </Button>
              </div>
              {specializations.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {specializations.map((s) => (
                    <li key={s} className="inline-flex items-center gap-1.5 rounded-control border border-line bg-surface py-1 pl-2.5 pr-1 text-ui text-fg">
                      {s}
                      <button
                        type="button"
                        aria-label={`Remove ${s}`}
                        disabled={disabled}
                        className="hl-focusable rounded p-0.5 text-fg-muted hover:bg-hover hover:text-fg"
                        onClick={() => setSpecializations(specializations.filter((x) => x !== s))}
                      >
                        <X className="size-3.5" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Field>

        <label className="flex cursor-pointer items-start gap-2.5 text-ui text-fg-secondary">
          <input
            type="checkbox"
            checked={consent}
            disabled={disabled}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 size-4 accent-[var(--color-brand)]"
          />
          <span>
            Let my title, department and seniority improve matching across Huntloop. Never my name, email or
            workspace data, and you can turn it off at any time.
          </span>
        </label>

        <Button variant="primary" icon={Save} disabled={disabled} onClick={save}>
          Save details
        </Button>
        <FormMessage result={result} />
      </CardBody>
    </Card>
  );
}
