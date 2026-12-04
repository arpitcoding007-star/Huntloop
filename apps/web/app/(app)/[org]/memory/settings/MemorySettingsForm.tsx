"use client";

import { useState, useTransition } from "react";
import { Button, Card, CardBody, CardHeader, Field, FormMessage, Select } from "@huntloop/ui";
import { Save } from "lucide-react";
import {
  MEMORY_MODES,
  MEMORY_MODE_LABELS,
  MEMORY_TASKS,
  effectiveMode,
  narrower,
  type MemoryMode,
  type MemoryPolicy,
  type MemoryTask,
} from "@huntloop/db/ai-context";
import { saveMemoryPolicyAction } from "./actions";

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

/** "Same as …" for a task with no entry of its own. */
const INHERIT = "";

function allowedUnder(ceiling: MemoryMode | null, mode: MemoryMode): boolean {
  return !ceiling || narrower(mode, ceiling) === mode;
}

/**
 * One policy: a default for every feature, and an entry for any feature that
 * should differ. With a ceiling (the person's own policy under the
 * workspace's limit), the wider choices are shown and disabled, so the limit
 * is visible rather than a silent refusal.
 */
function PolicyEditor({
  id,
  policy,
  onChange,
  ceilingFor,
  disabled,
  inheritLabel,
}: {
  id: string;
  policy: MemoryPolicy;
  onChange: (next: MemoryPolicy) => void;
  ceilingFor: (task: MemoryTask | null) => MemoryMode | null;
  disabled: boolean;
  inheritLabel: string;
}) {
  const defaultCeiling = ceilingFor(null);
  const setTask = (task: MemoryTask, value: string) => {
    const tasks = { ...(policy.tasks ?? {}) };
    if (value === INHERIT) delete tasks[task];
    else tasks[task] = value as MemoryMode;
    onChange({ ...policy, tasks });
  };

  return (
    <div className="space-y-5">
      <Field
        label="For every feature"
        hint={MEMORY_MODE_LABELS[policy.default ?? defaultCeiling ?? "workspace"].description}
      >
        {(a) => (
          <Select
            {...a}
            value={policy.default ?? INHERIT}
            disabled={disabled}
            onChange={(e) =>
              onChange({ ...policy, default: e.target.value === INHERIT ? undefined : (e.target.value as MemoryMode) })
            }
          >
            <option value={INHERIT}>{inheritLabel}</option>
            {MEMORY_MODES.map((m) => (
              <option key={m} value={m} disabled={!allowedUnder(defaultCeiling, m)}>
                {MEMORY_MODE_LABELS[m].label}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <div>
        <p id={`${id}-tasks`} className="text-ui font-medium text-fg">
          Feature by feature
        </p>
        <p className="text-caption text-fg-muted">Only where one feature should differ from the choice above.</p>
        <ul aria-labelledby={`${id}-tasks`} className="mt-2 divide-y divide-line-subtle">
          {MEMORY_TASKS.map(({ task, label }) => {
            const ceiling = ceilingFor(task);
            const selectId = `${id}-${task}`;
            return (
              <li key={task} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
                <label htmlFor={selectId} className="min-w-0 text-ui text-fg">
                  {label}
                </label>
                <Select
                  id={selectId}
                  className="w-full @2xl:w-56"
                  value={policy.tasks?.[task] ?? INHERIT}
                  disabled={disabled}
                  onChange={(e) => setTask(task, e.target.value)}
                >
                  <option value={INHERIT}>Same as above</option>
                  {MEMORY_MODES.map((m) => (
                    <option key={m} value={m} disabled={!allowedUnder(ceiling, m)}>
                      {MEMORY_MODE_LABELS[m].label}
                    </option>
                  ))}
                </Select>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function SaveRow({ pending, disabled, onSave, result }: { pending: boolean; disabled: boolean; onSave: () => void; result: Result }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="primary" icon={Save} onClick={onSave} disabled={disabled || pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
      <FormMessage result={result} />
    </div>
  );
}

export function MemorySettingsForm({
  org,
  workspace: initialWorkspace,
  personal: initialPersonal,
  isAdmin,
  available,
  live,
}: {
  org: string;
  workspace: MemoryPolicy;
  personal: MemoryPolicy;
  isAdmin: boolean;
  /** False until migration 0089 is applied. */
  available: boolean;
  /** False in demo mode: nothing is saved. */
  live: boolean;
}) {
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [personal, setPersonal] = useState(initialPersonal);
  const [personalResult, setPersonalResult] = useState<Result>(null);
  const [workspaceResult, setWorkspaceResult] = useState<Result>(null);
  const [pendingPersonal, startPersonal] = useTransition();
  const [pendingWorkspace, startWorkspace] = useTransition();
  const locked = !available || !live;

  /* The saved limit, not the one being edited: a person's choice is checked
     against what is in force. */
  const ceilingFor = (task: MemoryTask | null): MemoryMode =>
    task
      ? effectiveMode({ task, workspace: initialWorkspace, personal: {} }).ceiling
      : (initialWorkspace.default ?? "workspace");

  const save = (target: "personal" | "workspace") => {
    const start = target === "personal" ? startPersonal : startWorkspace;
    const setResult = target === "personal" ? setPersonalResult : setWorkspaceResult;
    start(async () => {
      const result = await saveMemoryPolicyAction(org, target, target === "personal" ? personal : workspace);
      setResult(result.ok ? { ok: true, message: result.message } : { ok: false, error: result.error });
    });
  };

  const inForce = MEMORY_TASKS.map(({ task, label }) => ({
    task,
    label,
    ...effectiveMode({ task, workspace: initialWorkspace, personal: initialPersonal }),
  }));

  return (
    <div className="space-y-section">
      <Card id="yours">
        <CardHeader
          title="Your choice"
          description="How much the AI may remember when it works for you. You can always choose less than the workspace allows, never more."
        />
        <CardBody className="space-y-5">
          <PolicyEditor
            id="personal"
            policy={personal}
            onChange={setPersonal}
            ceilingFor={ceilingFor}
            disabled={locked || pendingPersonal}
            inheritLabel="Whatever the workspace allows"
          />
          <SaveRow pending={pendingPersonal} disabled={locked} onSave={() => save("personal")} result={personalResult} />
        </CardBody>
      </Card>

      <Card id="workspace">
        <CardHeader
          title="Workspace limit"
          description={
            isAdmin
              ? "The most any feature may remember, for everyone here. People can choose less for themselves."
              : "The most any feature may remember, for everyone here. Set by an owner or admin."
          }
        />
        <CardBody className="space-y-5">
          <PolicyEditor
            id="workspace"
            policy={workspace}
            onChange={setWorkspace}
            ceilingFor={() => null}
            disabled={locked || !isAdmin || pendingWorkspace}
            inheritLabel="No limit (everything it knows)"
          />
          {isAdmin && (
            <SaveRow pending={pendingWorkspace} disabled={locked} onSave={() => save("workspace")} result={workspaceResult} />
          )}
        </CardBody>
      </Card>

      <Card id="in-force">
        <CardHeader title="In force for you now" description="What each feature will use on your next request, as saved." />
        <CardBody className="py-0">
          <ul className="divide-y divide-line-subtle">
            {inForce.map((row) => (
              <li key={row.task} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5">
                <span className="min-w-0 text-ui text-fg">{row.label}</span>
                <span className="text-caption text-fg-muted">
                  <span className="font-medium text-fg">{MEMORY_MODE_LABELS[row.mode].label}</span>
                  {row.limitedBy === "workspace" && " · workspace limit"}
                  {row.limitedBy === "you" && " · your choice"}
                </span>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}
