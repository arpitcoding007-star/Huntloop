"use client";

import { useState } from "react";
import { Check, Copy, Download, PenLine, Plus, Reply, Search, SquareArrowOutUpRight, SquarePlus, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import {
  ButtonGroup,
  SplitButton,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmButton,
  EmptyState,
  Field,
  Figure,
  Figures,
  FormMessage,
  Input,
  Note,
  SegmentedNav,
  Select,
  Textarea,
  ThemeToggle,
  type BadgeVariant,
  type ButtonSize,
  type ButtonVariant,
  type NoteTone,
} from "@huntloop/ui";

/**
 * The design system's foundations and its generic components, every variant
 * and state, as specified in docs/architecture/design-system.md. The rest of
 * this page shows the product components in context.
 *
 * Values are read from the tokens at render time (`var(--…)`), so a change
 * to tokens.css shows up here with nothing to update.
 */

const SECTIONS = [
  ["foundations", "Foundations"],
  ["type", "Type"],
  ["colour", "Colour"],
  ["shape", "Shape and depth"],
  ["buttons", "Buttons"],
  ["forms", "Forms"],
  ["feedback", "Feedback"],
  ["navigation", "Navigation"],
  ["overview", "In context"],
] as const;

const TYPE: [string, string, string][] = [
  ["text-micro", "11", "Badges, table headers, the floor"],
  ["text-caption", "12", "Metadata, hints, timestamps"],
  ["text-ui", "13", "Controls, rows, descriptions, the workhorse"],
  ["text-body", "14", "Reading text, form fields"],
  ["text-lead", "15", "A page's introductory line"],
  ["text-subhead", "16", "Card and item titles"],
  ["text-section", "18", "Section titles"],
  ["text-heading", "20", "A headline figure"],
  ["text-metric", "28", "Stat values"],
];

const SWATCHES: [string, string][] = [
  ["canvas", "bg-canvas"],
  ["panel", "bg-panel"],
  ["surface", "bg-surface"],
  ["surface-hover", "bg-surface-hover"],
  ["field", "bg-field"],
  ["brand", "bg-brand"],
  ["brand-surface", "bg-brand-surface"],
  ["ai-surface", "bg-ai-surface"],
  ["success", "bg-success"],
  ["warning", "bg-warning"],
  ["danger", "bg-danger"],
  ["info", "bg-info"],
];

const TEXT: [string, string][] = [
  ["fg", "text-fg"],
  ["fg-secondary", "text-fg-secondary"],
  ["fg-muted", "text-fg-muted"],
  ["brand-text", "text-brand-text"],
  ["ai-text", "text-ai-text"],
  ["success-text", "text-success-text"],
  ["warning-text", "text-warning-text"],
  ["danger-text", "text-danger-text"],
];

const RADII: [string, string][] = [
  ["xs · 4", "rounded-xs"],
  ["sm · 6", "rounded-sm"],
  ["tile · 10", "rounded-tile"],
  ["md · 12", "rounded-md"],
  ["callout · 14", "rounded-callout"],
  ["lg · 20", "rounded-lg"],
  ["xl · 28", "rounded-xl"],
  ["control · 8", "rounded-control"],
];

const SHADOWS: [string, string][] = [
  ["card", "shadow-card"],
  ["raised", "shadow-raised"],
  ["popover", "shadow-popover"],
  ["modal", "shadow-modal"],
];

const SPACING = [1, 2, 3, 4, 5, 6, 8, 10, 12];

const VARIANTS: ButtonVariant[] = ["primary", "secondary", "neutral", "ghost", "danger", "destructive"];
const SIZES: ButtonSize[] = ["sm", "md", "lg"];
const BADGES: BadgeVariant[] = ["neutral", "brand", "ai", "success", "warning", "danger", "info"];
const NOTES: NoteTone[] = ["neutral", "quiet", "info", "success", "warning", "danger"];

/**
 * One checkbox in the gallery's grid: the real element, with the label that
 * makes it a 20px box plus a text-sized tap target. `indeterminate` is a DOM
 * property, not an attribute, so it is set from a ref.
 */
function CheckboxDemo({
  label,
  indeterminate,
  ...input
}: { label: string; indeterminate?: boolean } & React.ComponentProps<"input">) {
  return (
    <label className="inline-flex items-center gap-2 text-ui text-fg">
      <input
        type="checkbox"
        {...input}
        ref={(el) => {
          if (el) el.indeterminate = Boolean(indeterminate);
        }}
      />
      {label}
    </label>
  );
}

const GROUP = ["Email", "LinkedIn", "Phone"];

/** The select-all pattern: a parent that reads "some" while only some are ticked. */
function CheckboxGroupDemo() {
  const [picked, setPicked] = useState<string[]>(["Email"]);
  const all = picked.length === GROUP.length;
  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">Channels</legend>
      <CheckboxDemo
        label="All channels"
        checked={all}
        indeterminate={picked.length > 0 && !all}
        onChange={() => setPicked(all ? [] : GROUP)}
      />
      <div className="ml-7 space-y-2">
        {GROUP.map((g) => (
          <div key={g}>
            <CheckboxDemo
              label={g}
              checked={picked.includes(g)}
              onChange={(e) => setPicked((prev) => (e.target.checked ? [...prev, g] : prev.filter((x) => x !== g)))}
            />
          </div>
        ))}
      </div>
    </fieldset>
  );
}

export function Foundations() {
  const [saved, setSaved] = useState<{ ok: true; message: string } | null>(null);

  return (
    <div className="space-y-section">
      {/* Jump list and theme — the gallery is reviewed in both themes. */}
      <nav
        aria-label="Gallery sections"
        className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-line-subtle bg-surface px-card py-3 shadow-card"
      >
        <span className="hl-label">Sections</span>
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="hl-focusable hl-hit rounded-sm text-ui text-brand-text hover:underline">
            {label}
          </a>
        ))}
        <ThemeToggle className="ml-auto" />
      </nav>

      <section id="foundations" aria-labelledby="foundations-h" className="scroll-mt-6">
        <h2 id="foundations-h" className="text-section font-semibold tracking-heading text-fg">
          Foundations
        </h2>
        <p className="mt-1 max-w-[70ch] text-ui text-fg-muted">
          The scales every screen chooses from. A value that is not on one of them is added here, with its reason, before
          it is used.
        </p>

        <Card className="mt-3">
          <CardHeader title="Spacing" description="4px base. Steps in use: 1, 2, 3, 4, 5, 6, 8. Gutters 16 / 24 / 32." />
          <CardBody>
            <ul className="flex flex-wrap items-end gap-4">
              {SPACING.map((s) => (
                <li key={s} className="flex flex-col items-center gap-1.5">
                  <span className="block bg-brand-vivid" style={{ width: s * 4, height: s * 4 }} aria-hidden />
                  <span className="hl-tabular text-caption text-fg-muted">
                    {s} · {s * 4}px
                  </span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </section>

      <section id="type" aria-labelledby="type-h" className="scroll-mt-6">
        <Card>
          <CardHeader title="Type scale" description="Outfit, with Geist Mono for labels. Size utilities set font size only; line height stays with the element." />
          <CardBody>
            <dl>
              {TYPE.map(([cls, px, role]) => (
                <div key={cls} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 py-2 sm:grid-cols-[140px_minmax(0,1fr)_auto]">
                  <dt className="font-mono text-caption text-fg-muted max-sm:col-span-2">{cls}</dt>
                  <dd className={`${cls} min-w-0 truncate font-medium text-fg`}>Know who needs you</dd>
                  <dd className="text-caption text-fg-muted max-sm:hidden">
                    {px}px · {role}
                  </dd>
                </div>
              ))}
              <div className="py-2">
                <dt className="sr-only">Page title</dt>
                <dd className="hl-heading text-fg">Page title · hl-heading</dd>
              </div>
              <div className="py-2">
                <dt className="sr-only">Eyebrow</dt>
                <dd className="hl-label">Eyebrow · hl-label</dd>
              </div>
            </dl>
          </CardBody>
        </Card>
      </section>

      <section id="colour" aria-labelledby="colour-h" className="scroll-mt-6">
        <Card>
          <CardHeader
            title="Colour"
            description="Semantic tokens only. Blue: act on this. Violet: a model said it. Green: confirmed. Grey: unknown."
          />
          <CardBody className="space-y-4">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {SWATCHES.map(([name, cls]) => (
                <li key={name} className="min-w-0">
                  <span className={`block h-12 rounded-tile border border-line-subtle ${cls}`} aria-hidden />
                  <span className="mt-1 block truncate font-mono text-caption text-fg-muted">{name}</span>
                </li>
              ))}
            </ul>
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {TEXT.map(([name, cls]) => (
                <li key={name} className={`text-ui font-medium ${cls}`}>
                  {name}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              {BADGES.map((v) => (
                <Badge key={v} variant={v} dot={v !== "ai"}>
                  {v}
                </Badge>
              ))}
            </div>
          </CardBody>
        </Card>
      </section>

      <section id="shape" aria-labelledby="shape-h" className="scroll-mt-6 grid gap-stack lg:grid-cols-2">
        <Card>
          <CardHeader title="Radius" description="Concentric: a child's radius is its parent's minus the padding between them." />
          <CardBody>
            <ul className="flex flex-wrap gap-3">
              {RADII.map(([name, cls]) => (
                <li key={name} className="flex flex-col items-center gap-1.5">
                  <span className={`block size-14 border border-line bg-surface-hover ${cls}`} aria-hidden />
                  <span className="text-caption text-fg-muted">{name}</span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Elevation and layers" description="Light lifts with a hairline and a shadow; dark lifts by surface value." />
          <CardBody className="space-y-4">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {SHADOWS.map(([name, cls]) => (
                <li key={name} className={`flex h-16 items-center justify-center rounded-md bg-surface text-caption text-fg-muted ${cls}`}>
                  {name}
                </li>
              ))}
            </ul>
            <p className="text-caption leading-normal text-fg-muted">
              Layers, lowest first: raised 1 · sticky 10 · scrim 40 · drawer 50 · skip 60 · popover 80 · toast 90. Native
              dialogs sit in the top layer.
            </p>
          </CardBody>
        </Card>
      </section>

      <section id="buttons" aria-labelledby="buttons-h" className="scroll-mt-6">
        <Card>
          <CardHeader
            title="Buttons"
            description="md (32px) is the app default, page headers included. One primary per view."
          />
          <CardBody className="space-y-4">
            {SIZES.map((size) => (
              <div key={size} className="flex flex-wrap items-center gap-2">
                <span className="w-8 font-mono text-caption text-fg-muted">{size}</span>
                {VARIANTS.map((v) => (
                  <Button key={v} variant={v} size={size} icon={v === "primary" ? Plus : undefined}>
                    {v}
                  </Button>
                ))}
                <Button size={size} variant="secondary" icon={Search} aria-label={`Search, ${size}`} />
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-2 border-t border-line-subtle pt-4">
              <span className="w-8 font-mono text-caption text-fg-muted">state</span>
              <Button variant="primary" disabled>
                Disabled
              </Button>
              <Button variant="secondary" pending="Nothing to send yet. Add a draft first.">
                Pending, with a reason
              </Button>
              <Button variant="secondary" disabled>
                Disabled
              </Button>
              <Button variant="primary" loading>
                Saving
              </Button>
              <Button variant="secondary" icon={Download} loading>
                Exporting
              </Button>
              <Button variant="ghost" aria-pressed>
                Selected
              </Button>
              <Button variant="secondary" icon={Copy} done>
                Copied
              </Button>
              <ConfirmButton icon={Trash2} label="Remove the example" confirmLabel="Remove" onConfirm={() => undefined} />
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-4">
              <span className="w-8 font-mono text-caption text-fg-muted">flow</span>
              <Button variant="primary" size="lg" icon={Reply}>
                Reply
              </Button>
              <Button variant="secondary" size="lg" icon={SquareArrowOutUpRight}>
                Open
              </Button>
              <Button variant="ghost" size="lg" icon={SquarePlus}>
                Log touch
              </Button>
              <Button variant="neutral" size="lg" icon={PenLine}>
                Draft
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-4">
              <span className="w-8 font-mono text-caption text-fg-muted">join</span>
              <ButtonGroup label="Zoom">
                <Button variant="neutral" icon={ZoomOut} aria-label="Zoom out" />
                <Button variant="neutral" icon={ZoomIn} aria-label="Zoom in" />
              </ButtonGroup>
              <SplitButton
                variant="primary"
                icon={PenLine}
                menuLabel="More ways to draft"
                items={[{ label: "Draft a follow-up" }, { label: "Draft in Spanish" }]}
              >
                Draft
              </SplitButton>
              <SplitButton
                variant="secondary"
                size="sm"
                icon={Download}
                menuLabel="More export formats"
                items={[{ label: "CSV" }, { label: "JSON" }]}
              >
                Export
              </SplitButton>
            </div>
          </CardBody>
        </Card>
      </section>

      <section id="forms" aria-labelledby="forms-h" className="scroll-mt-6">
        <Card>
          <CardHeader title="Forms" description="40px fields in forms; 32px (h-8 mt-0 text-ui) in toolbars and rows." />
          <CardBody className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Name" required hint="Shown to your team.">
                {(a) => <Input {...a} placeholder="Your company" />}
              </Field>
              <Field label="Region" error="Choose where this team sells.">
                {(a) => (
                  <Select {...a} defaultValue="">
                    <option value="">Choose…</option>
                    <option>Europe</option>
                  </Select>
                )}
              </Field>
              <Field label="Disabled" hint="Read-only facts render as text, not as disabled fields, where they can.">
                {(a) => <Input {...a} disabled value="acme.example" readOnly />}
              </Field>
              <Field label="Notes">{(a) => <Textarea {...a} rows={3} placeholder="One per line" />}</Field>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-line-subtle pt-4">
              <Select aria-label="Compact status" className="mt-0 h-8 w-[140px] text-ui" defaultValue="open">
                <option value="open">open</option>
                <option value="closed">closed</option>
              </Select>
              <Button variant="secondary">Beside a 32px select</Button>
              <Button variant="primary" icon={Check} onClick={() => setSaved({ ok: true, message: "Saved." })}>
                Save
              </Button>
              <FormMessage result={saved} />
            </div>
            {/* Checkbox. No class: one rule in tokens.css paints every native
                checkbox (20px, 6px radius, hairline when empty, brand fill and a
                white tick when ticked), and the markup stays a plain input. */}
            <div className="space-y-3 border-t border-line-subtle pt-4">
              <p className="hl-label">Checkbox</p>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <CheckboxDemo label="Unchecked" />
                <CheckboxDemo label="Checked" defaultChecked />
                <CheckboxDemo label="Some (indeterminate)" indeterminate />
                <CheckboxDemo label="Disabled" disabled />
                <CheckboxDemo label="Disabled, checked" disabled defaultChecked />
                <CheckboxDemo label="Invalid" aria-invalid />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <CheckboxGroupDemo />
                <div className="space-y-2">
                  <p className="text-caption text-fg-muted">
                    In a table row (hover wash, 32px tap target around the box). Hover and press Tab to see the hover
                    step and the focus ring.
                  </p>
                  <div className="flex items-center rounded-md bg-hover px-card py-1">
                    <label className="-m-1.5 inline-flex size-8 cursor-pointer items-center justify-center">
                      <input type="checkbox" aria-label="Select this row" />
                    </label>
                    <span className="ml-3 text-ui text-fg-secondary">Acme Robotics</span>
                  </div>
                  <div className="flex items-center rounded-md bg-nav-active px-card py-1">
                    <label className="-m-1.5 inline-flex size-8 cursor-pointer items-center justify-center">
                      <input type="checkbox" aria-label="Select this selected row" defaultChecked />
                    </label>
                    <span className="ml-3 text-ui text-fg-secondary">Selected row</span>
                  </div>
                </div>
              </div>
            </div>
          </CardBody>
        </Card>
      </section>

      <section id="feedback" aria-labelledby="feedback-h" className="scroll-mt-6 grid gap-stack lg:grid-cols-2">
        <Card>
          <CardHeader title="Notes" description="The in-page callout: an icon and a sentence, never colour alone." />
          <CardBody className="space-y-2">
            {NOTES.map((t) => (
              <Note key={t} tone={t}>
                <strong>{t}.</strong> What happened, and what to do about it.
              </Note>
            ))}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Empty state" description="Inside a card it drops its own frame. It names the one next action." />
          <CardBody>
            <EmptyState
              icon={Search}
              title="Nothing is waiting for a verdict"
              description="When a scan turns up a company that fits, it appears here with the evidence behind it."
              action={<Button variant="secondary">Add a source</Button>}
            />
          </CardBody>
        </Card>
      </section>

      <section id="navigation" aria-labelledby="navigation-h" className="scroll-mt-6">
        <Card>
          <CardHeader title="Segmented navigation and figures" description="Choices that are URLs never wrap; they scroll in their own frame." />
          <CardBody className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <SegmentedNav
                label="Whose work (example)"
                items={[
                  { href: "#navigation", label: "Mine" },
                  { href: "#navigation?u", label: "Unassigned" },
                  { href: "#navigation?e", label: "Everyone", current: true },
                ]}
              />
              <SegmentedNav
                label="Period (example)"
                items={["Last 7 days", "Last 30 days", "Last 90 days", "This month", "Last month"].map((label, i) => ({
                  href: `#navigation?p=${i}`,
                  label,
                  current: i === 1,
                }))}
              />
            </div>
            <Figures label="Example counts">
              <Figure label="Waiting for approval" value={1} />
              <Figure label="Conversations" value={2} />
              <Figure label="Waiting on you" value={1} />
              <Figure label="With a delivery failure" value={0} />
            </Figures>
          </CardBody>
        </Card>
      </section>
    </div>
  );
}
