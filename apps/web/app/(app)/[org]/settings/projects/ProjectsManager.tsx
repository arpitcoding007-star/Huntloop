"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmButton,
  Field,
  FormMessage,
  Input,
  Select,
  Textarea,
} from "@huntloop/ui";
import { Archive, ArchiveRestore, Download, Globe, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { PROJECT_SWATCH } from "../../ProjectSwitcher";
import {
  archiveProjectAction,
  createProjectAction,
  deleteProjectAction,
  setCurrentProjectAction,
  setProjectMembersAction,
  updateProjectAction,
} from "./actions";

interface Project {
  id: string;
  name: string;
  description: string | null;
  color: string;
  isDefault: boolean;
  visibility: "workspace" | "members";
  createdBy: string | null;
  archived: boolean;
}

interface Teammate {
  userId: string;
  name: string;
  role: string;
  isYou: boolean;
}

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

const COLORS = ["blue", "teal", "green", "amber", "red", "violet", "slate"] as const;

function toResult(r: { ok: true; message?: string } | { ok: false; error: string }): Result {
  return r.ok ? { ok: true, message: r.message } : { ok: false, error: r.error };
}

function ColorPicker({ value, onChange, disabled, name }: { value: string; onChange: (c: string) => void; disabled: boolean; name: string }) {
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="text-ui font-medium text-fg">Colour</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {COLORS.map((c) => (
          <label
            key={c}
            className="flex size-8 cursor-pointer items-center justify-center rounded-control border border-line has-[:checked]:border-fg has-[:focus-visible]:shadow-[0_0_0_2px_var(--hl-brand-vivid)]"
          >
            <input
              type="radio"
              name={name}
              value={c}
              checked={value === c}
              onChange={() => onChange(c)}
              className="sr-only"
              aria-label={c}
            />
            <span aria-hidden className={`size-4 rounded-xs ${PROJECT_SWATCH[c]}`} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function CreateProject({ org, disabled }: { org: string; disabled: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("teal");
  const [result, setResult] = useState<Result>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const create = () =>
    start(async () => {
      const r = await createProjectAction(org, { name, description, color });
      setResult(toResult(r));
      setErrors(r.ok ? {} : (r.fieldErrors ?? {}));
      if (r.ok) {
        setName("");
        setDescription("");
        router.refresh();
      }
    });

  return (
    <Card id="new">
      <CardHeader
        title="New project"
        description="For a separate product line, client or market. It gets its own products, customer profiles, opportunities, campaigns, lists and AI memory. The team, mailboxes and do-not-contact list stay shared."
      />
      <CardBody className="space-y-5">
        <Field label="Name" required error={errors.name}>
          {(a) => <Input {...a} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} disabled={disabled || pending} />}
        </Field>
        <Field label="What it's for" hint="Optional. One line your team will recognise." error={errors.description}>
          {(a) => (
            <Textarea {...a} rows={2} value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} disabled={disabled || pending} />
          )}
        </Field>
        <ColorPicker name="new-color" value={color} onChange={setColor} disabled={disabled || pending} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="primary" icon={Plus} onClick={create} disabled={disabled || pending || !name.trim()}>
            {pending ? "Creating…" : "Create project"}
          </Button>
          <FormMessage result={result} />
        </div>
      </CardBody>
    </Card>
  );
}

function EditProject({
  org,
  project,
  teammates,
  initialMembers,
  onDone,
}: {
  org: string;
  project: Project;
  teammates: Teammate[];
  initialMembers: string[];
  onDone: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? "");
  const [color, setColor] = useState(project.color);
  const [visibility, setVisibility] = useState(project.visibility);
  const [members, setMembers] = useState<string[]>(initialMembers);
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  /* Owners and admins see every project; the list is for everyone else. */
  const pickable = teammates.filter((t) => t.role !== "owner" && t.role !== "admin");

  const save = () =>
    start(async () => {
      const r = await updateProjectAction(org, project.id, { name, description, color, visibility });
      if (r.ok && visibility === "members") {
        const m = await setProjectMembersAction(org, project.id, members);
        if (!m.ok) {
          setResult(toResult(m));
          return;
        }
      }
      setResult(toResult(r));
      if (r.ok) {
        router.refresh();
        onDone();
      }
    });

  return (
    <div className="space-y-5 pt-4">
      <Field label="Name" required>
        {(a) => <Input {...a} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} disabled={pending} />}
      </Field>
      <Field label="What it's for">
        {(a) => <Textarea {...a} rows={2} value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} disabled={pending} />}
      </Field>
      <ColorPicker name={`color-${project.id}`} value={color} onChange={setColor} disabled={pending} />
      <Field
        label="Who can see it"
        hint={
          project.isDefault
            ? "The main project stays open to everyone: work without a project goes here."
            : "Members only hides its opportunities, campaigns, lists and memory from everyone not listed. Owners and admins always see it."
        }
      >
        {(a) => (
          <Select
            {...a}
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as Project["visibility"])}
            disabled={pending || project.isDefault}
          >
            <option value="workspace">Everyone in the workspace</option>
            <option value="members">Members only</option>
          </Select>
        )}
      </Field>
      {visibility === "members" && (
        <fieldset className="min-w-0" disabled={pending}>
          <legend className="text-ui font-medium text-fg">Members</legend>
          {pickable.length === 0 ? (
            <p className="mt-1 text-caption text-fg-muted">Everyone else here is an owner or admin, and they see every project.</p>
          ) : (
            <ul className="mt-2">
              {pickable.map((t) => (
                <li key={t.userId}>
                  <label className="flex min-h-10 cursor-pointer items-center gap-3 py-1.5">
                    <input
                      type="checkbox"
                      checked={members.includes(t.userId)}
                      onChange={(e) =>
                        setMembers((m) => (e.target.checked ? [...m, t.userId] : m.filter((id) => id !== t.userId)))
                      }
                      className="size-4 accent-[var(--hl-brand-vivid)]"
                    />
                    <span className="min-w-0 truncate text-ui text-fg">
                      {t.name}
                      {t.isYou ? " (you)" : ""}
                    </span>
                    <span className="ml-auto text-caption text-fg-muted capitalize">{t.role}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </fieldset>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="primary" icon={Save} onClick={save} disabled={pending || !name.trim()}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <FormMessage result={result} />
      </div>
    </div>
  );
}

function ProjectRow({
  org,
  project,
  projects,
  current,
  teammates,
  members,
  me,
  live,
  isAdmin,
}: {
  org: string;
  project: Project;
  projects: Project[];
  current: boolean;
  teammates: Teammate[];
  members: string[];
  me: string | null;
  live: boolean;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  const targets = projects.filter((p) => p.id !== project.id && !p.archived);
  const [moveTo, setMoveTo] = useState(targets.find((p) => p.isDefault)?.id ?? targets[0]?.id ?? "");
  const canManage = live && (isAdmin || (me !== null && project.createdBy === me));

  const run = (fn: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>) =>
    start(async () => {
      const r = await fn();
      setResult(toResult(r));
      if (r.ok) router.refresh();
    });

  const access =
    project.visibility === "members"
      ? `Members only · ${members.length} ${members.length === 1 ? "person" : "people"} plus owners and admins`
      : "Everyone in the workspace";

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden className={`mt-1.5 size-2.5 shrink-0 rounded-xs ${PROJECT_SWATCH[project.color] ?? PROJECT_SWATCH.blue}`} />
          <div className="min-w-0">
            <p className="text-ui font-semibold text-fg">
              {project.name}
              {project.isDefault && <span className="font-normal text-fg-muted"> · main project</span>}
              {project.archived && <span className="font-normal text-fg-muted"> · archived</span>}
              {current && <span className="font-normal text-fg-muted"> · working in it</span>}
            </p>
            {project.description && <p className="text-caption text-fg-muted">{project.description}</p>}
            <p className="text-caption text-fg-muted">{access}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {!current && !project.archived && (
            <Button size="sm" variant="secondary" disabled={!live || pending} onClick={() => run(() => setCurrentProjectAction(org, project.id))}>
              Work in it
            </Button>
          )}
          {current && live && (
            <Button size="sm" variant="ghost" icon={Globe} href={`/${org}/assistant/knowledge`}>
              Website and brief
            </Button>
          )}
          {canManage && !editing && (
            <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(true)} disabled={pending}>
              Edit
            </Button>
          )}
          {live && isAdmin && (
            <Button size="sm" variant="ghost" icon={Download} href={`/${org}/settings/projects/${project.id}/export`}>
              Export
            </Button>
          )}
          {canManage && !project.isDefault && (
            <Button
              size="sm"
              variant="ghost"
              icon={project.archived ? ArchiveRestore : Archive}
              disabled={pending}
              onClick={() => run(() => archiveProjectAction(org, project.id, !project.archived))}
            >
              {project.archived ? "Restore" : "Archive"}
            </Button>
          )}
        </div>
      </div>

      {editing && (
        <EditProject org={org} project={project} teammates={teammates} initialMembers={members} onDone={() => setEditing(false)} />
      )}

      {isAdmin && live && !project.isDefault && targets.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label htmlFor={`move-${project.id}`} className="text-caption text-fg-muted">
            Delete, moving its work to
          </label>
          <Select
            id={`move-${project.id}`}
            className="h-9 w-auto min-w-40"
            value={moveTo}
            onChange={(e) => setMoveTo(e.target.value)}
            disabled={pending}
          >
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
          <ConfirmButton
            icon={Trash2}
            label={`Delete ${project.name}`}
            confirmLabel="Delete project"
            size="sm"
            pending={pending}
            onConfirm={() => run(() => deleteProjectAction(org, project.id, moveTo || null))}
          />
        </div>
      )}
      {result && (
        <div className="mt-2">
          <FormMessage result={result} />
        </div>
      )}
    </li>
  );
}

export function ProjectsManager({
  org,
  projects,
  currentId,
  members,
  memberIds,
  me,
  live,
  canCreate,
  isAdmin,
}: {
  org: string;
  projects: Project[];
  currentId: string | null;
  members: Teammate[];
  memberIds: Record<string, string[]>;
  me: string | null;
  live: boolean;
  canCreate: boolean;
  isAdmin: boolean;
}) {
  return (
    <div className="space-y-section">
      <Card id="projects">
        <CardHeader
          title="Projects"
          description="Switch between them from the sidebar. Lists, the pipeline, campaigns and the assistant follow the project you're working in, and new work goes into it."
        />
        <CardBody className="py-0">
          <ul>
            {projects.map((p) => (
              <ProjectRow
                key={p.id}
                org={org}
                project={p}
                projects={projects}
                current={p.id === currentId}
                teammates={members}
                members={memberIds[p.id] ?? []}
                me={me}
                live={live}
                isAdmin={isAdmin}
              />
            ))}
          </ul>
        </CardBody>
      </Card>
      {canCreate && <CreateProject org={org} disabled={!live} />}
    </div>
  );
}
