"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  ClaimBadge,
  Field,
  FormMessage,
  Input,
  ListInput,
  Note,
  Textarea,
} from "@huntloop/ui";
import { Check, ClipboardPaste, Copy, Globe, MessagesSquare, RefreshCw, Save, Send } from "lucide-react";
import {
  assistantBriefPrompt,
  BRIEF_TOPICS,
  briefGaps,
  briefTopic,
  briefValuesOf,
  MAX_BRIEF_PASTE,
  MAX_BRIEF_TURNS,
  parseAssistantBrief,
  type BriefKey,
  type BriefState,
  type BriefValues,
} from "@huntloop/db/brief";
import type { ProjectBrief } from "../../../../../lib/data/brief";
import { briefTurnAction, connectWebsiteAction, saveBriefAction, type BriefTurnView } from "./actions";

/**
 * The project brief, in one place: connect the website, answer a few
 * questions or paste a draft, then read it and save it. All three fill the
 * same form, and nothing counts until it is saved.
 */

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;
type Origin = "website" | "guess" | "conversation" | "assistant";

const ORIGIN: Record<Origin, string> = {
  website: "From your website, not saved yet.",
  guess: "Huntloop's reading of your website. Check it before you save.",
  conversation: "From your answers, not saved yet.",
  assistant: "From your assistant's draft, not saved yet.",
};

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function starting(brief: ProjectBrief): { values: BriefValues; origins: Partial<Record<BriefKey, Origin>> } {
  const values: BriefValues = { ...brief.values };
  const origins: Partial<Record<BriefKey, Origin>> = {};
  for (const [key, s] of Object.entries(brief.suggestions)) {
    values[key as BriefKey] = s.value;
    origins[key as BriefKey] = s.kind === "fact" ? "website" : "guess";
  }
  return { values, origins };
}

export function BriefWorkspace({ org, brief, canWrite }: { org: string; brief: ProjectBrief; canWrite: boolean }) {
  const [initial] = useState(() => starting(brief));
  const [values, setValues] = useState(initial.values);
  const [origins, setOrigins] = useState(initial.origins);
  const [door, setDoor] = useState<"questions" | "assistant" | null>(null);
  const [result, setResult] = useState<Result>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const form = useRef<HTMLDivElement>(null);
  const gaps = briefGaps(values);

  const fill = (next: BriefValues, origin: Origin) => {
    const changed = (Object.entries(next) as [BriefKey, string][]).filter(([k, v]) => v && v !== values[k]);
    setValues((v) => ({ ...v, ...Object.fromEntries(changed) }));
    setOrigins((o) => ({ ...o, ...Object.fromEntries(changed.map(([k]) => [k, origin])) }));
    setResult(null);
  };

  const edit = (key: BriefKey, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setOrigins((o) => ({ ...o, [key]: undefined }));
    setResult(null);
  };

  const save = () =>
    start(async () => {
      const res = await saveBriefAction(org, { projectId: brief.projectId, values });
      setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
      setErrors(res.ok ? {} : (res.fieldErrors ?? {}));
      if (res.ok) {
        setOrigins({});
        setDoor(null);
      }
    });

  return (
    <div className="space-y-stack">
      <WebsiteCard org={org} brief={brief} canWrite={canWrite} />

      {canWrite && (
        <Card>
          <CardHeader
            title="Fill in what the website doesn't say"
            description="Your goals, how you charge and what the other side gets are rarely on a website. Pick whichever is quicker."
          />
          <CardBody>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={door === "questions" ? "secondary" : "primary"}
                icon={MessagesSquare}
                aria-expanded={door === "questions"}
                onClick={() => setDoor(door === "questions" ? null : "questions")}
              >
                Answer a few questions
              </Button>
              <Button
                variant="secondary"
                icon={ClipboardPaste}
                aria-expanded={door === "assistant"}
                onClick={() => setDoor(door === "assistant" ? null : "assistant")}
              >
                Use a draft from my AI assistant
              </Button>
            </div>
            {door === "questions" && (
              <Conversation
                org={org}
                initial={stateFrom(values, origins)}
                onChange={(state) => fill(briefValuesOf(state), "conversation")}
                onDone={() => form.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              />
            )}
            {door === "assistant" && (
              <AssistantDraft
                projectName={brief.projectName}
                onRead={(draft) => {
                  fill(draft, "assistant");
                  form.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              />
            )}
          </CardBody>
        </Card>
      )}

      <div ref={form} className="scroll-mt-20">
        <Card id="brief">
          <CardHeader
            title="The brief"
            description={
              gaps.missing.length === 0
                ? "Complete. Scoring, matches, drafts and the assistant all read it."
                : `${gaps.known} of ${gaps.total} filled in. Still open: ${gaps.missing.map((t) => t.label.toLowerCase()).join(", ")}.`
            }
          />
          <CardBody className="space-y-5">
            {!canWrite && <Note>Your role is read-only. You can see the brief, but not change it.</Note>}
            {BRIEF_TOPICS.map((t) => {
              const origin = origins[t.key];
              const Control = t.list ? ListInput : Textarea;
              return (
                <Field key={t.key} label={t.label} required={t.key === "sells"} hint={origin ? ORIGIN[origin] : t.question} error={errors[t.key]}>
                  {(a) => (
                    <Control
                      {...a}
                      rows={t.list ? 3 : 2}
                      maxLength={1500}
                      value={values[t.key] ?? ""}
                      disabled={!canWrite || pending}
                      onChange={(e) => edit(t.key, e.target.value)}
                    />
                  )}
                </Field>
              );
            })}
            <FormMessage result={result} />
            {canWrite && (
              <Button variant="primary" icon={Save} onClick={save} disabled={pending || !values.sells?.trim()}>
                {pending ? "Saving…" : "Save the brief"}
              </Button>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

/** What is on the form, as the conversation sees it: a guess is still a question. */
function stateFrom(values: BriefValues, origins: Partial<Record<BriefKey, Origin>>): BriefState {
  const state: BriefState = {};
  for (const t of BRIEF_TOPICS) {
    const value = values[t.key]?.trim();
    if (value) state[t.key] = { value, kind: origins[t.key] === "guess" ? "inference" : "fact" };
  }
  return state;
}

/* ── The website ─────────────────────────────────────────────────────────── */

function WebsiteCard({ org, brief, canWrite }: { org: string; brief: ProjectBrief; canWrite: boolean }) {
  const router = useRouter();
  const site = brief.website;
  const [url, setUrl] = useState(site?.url ?? "");
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  const readIt = Boolean(site?.readAt);

  const connect = () =>
    start(async () => {
      const res = await connectWebsiteAction(org, url);
      setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
      if (res.ok) router.refresh();
    });

  return (
    <Card id="website">
      <CardHeader
        title={readIt ? "Your website" : "Connect your website"}
        description={
          readIt
            ? `Read on ${shortDate(site!.readAt!)}. Read it again when the site changes.`
            : "Huntloop reads it to learn what you sell, who for and how you differ, then asks about what it couldn't find."
        }
      />
      <CardBody className="space-y-4">
        {canWrite ? (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              connect();
            }}
          >
            <Field label="Website" className="min-w-[220px] flex-1">
              {(a) => (
                <Input {...a} inputMode="url" value={url} placeholder="https://example.com" disabled={pending} onChange={(e) => setUrl(e.target.value)} />
              )}
            </Field>
            <Button type="submit" size="lg" variant={readIt ? "secondary" : "primary"} icon={readIt ? RefreshCw : Globe} disabled={pending || !url.trim()}>
              {pending ? "Reading the site…" : readIt ? "Read it again" : "Connect and read"}
            </Button>
          </form>
        ) : (
          <p className="text-ui text-fg-secondary">{site?.url ?? "No website connected yet."}</p>
        )}
        {pending && <p className="text-caption text-fg-muted">This usually takes a minute or two. You can keep this page open and carry on below.</p>}
        <FormMessage result={result} />

        {site && site.findings.length > 0 && (
          <details className="group">
            <summary className="hl-focusable cursor-pointer rounded-sm text-ui font-medium text-brand-text">
              What Huntloop read
            </summary>
            <dl className="mt-3 space-y-3">
              {site.findings.map((f) => (
                <div key={f.field}>
                  <dt className="flex flex-wrap items-center gap-2 text-ui font-medium text-fg">
                    {f.label}
                    <ClaimBadge kind={f.kind} />
                  </dt>
                  <dd className="mt-0.5 text-ui text-fg-secondary">
                    {f.value}
                    {f.sourceUrl && /^https?:\/\//.test(f.sourceUrl) && (
                      <>
                        {" "}
                        <a
                          href={f.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hl-focusable rounded-sm text-brand-text underline underline-offset-2"
                        >
                          Source
                        </a>
                      </>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        )}
      </CardBody>
    </Card>
  );
}

/* ── A few questions ─────────────────────────────────────────────────────── */

interface Said {
  from: "huntloop" | "you";
  text: string;
}

function Conversation({
  org,
  initial,
  onChange,
  onDone,
}: {
  org: string;
  initial: BriefState;
  onChange: (state: BriefState) => void;
  onDone: () => void;
}) {
  const [view, setView] = useState<BriefTurnView | null>(null);
  const [log, setLog] = useState<Said[]>([]);
  const [answer, setAnswer] = useState("");
  const [turns, setTurns] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const box = useRef<HTMLFormElement>(null);

  const take = (text: string | null) =>
    start(async () => {
      setError(null);
      const at = text === null ? 0 : turns + 1;
      const res = await briefTurnAction(org, { state: view?.state ?? initial, asked: view?.asked ?? null, answer: text, turns: at });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setLog((l) => [...l, ...(text ? [{ from: "you" as const, text }] : []), { from: "huntloop", text: res.data.question }]);
      setView(res.data);
      setTurns(at);
      setAnswer("");
      if (text) onChange(res.data.state);
      if (res.message) setError(res.message);
      requestAnimationFrame(() => box.current?.querySelector("textarea")?.focus());
    });

  if (!view) {
    return (
      <div className="mt-4">
        <p className="text-ui text-fg-secondary">
          Up to {MAX_BRIEF_TURNS} short questions, only about what is still open. Answer in your own words, skip any, stop any time.
        </p>
        <Button className="mt-3" variant="secondary" onClick={() => take(null)} disabled={pending}>
          {pending ? "Starting…" : "Start"}
        </Button>
        <FormMessage className="mt-2" result={error ? { ok: false, error } : null} />
      </div>
    );
  }

  return (
    <div className="mt-4">
      <ol aria-live="polite" aria-label="Questions and answers" className="space-y-2.5">
        {log.map((m, i) => (
          <li key={i} className={m.from === "you" ? "flex justify-end" : "flex"}>
            <p
              className={[
                "max-w-[85%] rounded-lg px-3 py-2 text-ui whitespace-pre-wrap",
                m.from === "you" ? "bg-brand-surface text-fg" : "bg-well text-fg",
              ].join(" ")}
            >
              <span className="sr-only">{m.from === "you" ? "You: " : "Huntloop: "}</span>
              {m.text}
            </p>
          </li>
        ))}
      </ol>

      {view.asked ? (
        <>
          {view.replies.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {view.replies.map((r) => (
                <Button key={r} size="sm" variant="secondary" disabled={pending} onClick={() => take(r)}>
                  {r}
                </Button>
              ))}
            </div>
          )}
          <form
            ref={box}
            className="mt-3 flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (answer.trim()) take(answer.trim());
            }}
          >
            <Textarea
              aria-label={`Your answer: ${briefTopic(view.asked).label}`}
              rows={2}
              value={answer}
              maxLength={2000}
              disabled={pending}
              onChange={(e) => setAnswer(e.target.value)}
              className="flex-1"
            />
            <Button type="submit" variant="primary" icon={Send} disabled={pending || !answer.trim()}>
              {pending ? "Reading…" : "Answer"}
            </Button>
          </form>
          <p className="mt-2 text-caption text-fg-muted">Each answer appears in the brief below. Nothing is kept until you save it.</p>
        </>
      ) : (
        <Button className="mt-3" variant="primary" icon={Check} onClick={onDone}>
          Check the brief
        </Button>
      )}
      <FormMessage className="mt-2" result={error ? { ok: false, error } : null} />
    </div>
  );
}

/* ── A draft from their own assistant ────────────────────────────────────── */

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li>
      <p className="text-ui font-medium text-fg">
        {n}. {title}
      </p>
      <div className="mt-2">{children}</div>
    </li>
  );
}

function AssistantDraft({ projectName, onRead }: { projectName: string; onRead: (values: BriefValues) => void }) {
  const prompt = assistantBriefPrompt(projectName);
  const [copied, setCopied] = useState(false);
  const [text, setText] = useState("");
  const [result, setResult] = useState<Result>(null);

  const read = () => {
    const { values, missing } = parseAssistantBrief(text);
    const found = BRIEF_TOPICS.length - missing.length;
    if (found === 0) {
      setResult({ ok: false, error: `None of the headings were found. Paste the whole brief, with headings such as “${BRIEF_TOPICS[0]!.label}”.` });
      return;
    }
    setResult({
      ok: true,
      message: missing.length
        ? `Filled in ${found} of ${BRIEF_TOPICS.length}. Not in the draft: ${missing.map((t) => t.label.toLowerCase()).join(", ")}.`
        : "Filled in every part. Check it, then save.",
    });
    onRead(values);
  };

  return (
    <ol className="mt-4 space-y-5">
      <Step n={1} title="Ask your assistant">
        <p className="text-ui text-fg-secondary">
          Claude, ChatGPT or another assistant that already knows your work can write this. It is told to leave out anything confidential and
          not to guess.
        </p>
        <Button
          className="mt-2"
          size="sm"
          variant="secondary"
          icon={copied ? Check : Copy}
          onClick={() => {
            void navigator.clipboard?.writeText(prompt).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            });
          }}
        >
          {copied ? "Copied" : "Copy the request"}
        </Button>
        <details className="mt-2">
          <summary className="hl-focusable cursor-pointer rounded-sm text-caption text-brand-text">See what it says</summary>
          <pre className="mt-2 rounded-md bg-well p-3 font-sans text-caption whitespace-pre-wrap text-fg-secondary">
            {prompt}
          </pre>
        </details>
      </Step>
      <Step n={2} title="Paste what it wrote">
        <Textarea
          aria-label="Your assistant's draft"
          rows={6}
          value={text}
          maxLength={MAX_BRIEF_PASTE}
          onChange={(e) => {
            setText(e.target.value);
            setResult(null);
          }}
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={read} disabled={!text.trim()}>
            Fill in the brief
          </Button>
          <FormMessage result={result} />
        </div>
        <p className="mt-2 text-caption text-fg-muted">You check and save it yourself. The draft is not kept.</p>
      </Step>
    </ol>
  );
}
