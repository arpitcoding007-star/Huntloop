import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Note, PageHeader } from "@huntloop/ui";
import { listIcps } from "../../../../../lib/data/icp";
import { currentViewer } from "../../../../../lib/data/membership";
import { listProducts } from "../../../../../lib/data/product";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { DemoFigures } from "../../DemoFigures";

/**
 * Learn → AI Assistant → Business knowledge (redesign, screen 60).
 *
 * What you sell and who buys it, summarised as the assistant and every draft
 * read it. Editing stays on the two existing forms (What you sell, Who buys
 * it), now filed under this page, so there is one editor for each.
 */
export default async function BusinessKnowledgePage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: products, source }, { data: icps }] = await Promise.all([listProducts(org), listIcps(org)]);

  return (
    <div className="hl-page max-w-[880px]">
      <PageHeader
        title="Business knowledge"
        description="What you sell and who buys it. The assistant, scoring and every draft start from this."
      />
      <div className="mt-section space-y-stack">
        {source !== "live" && <DemoFigures what="This is an example company's knowledge, not yours." />}

        <section aria-labelledby="sell" className="rounded-lg border border-line-subtle bg-surface">
          <header className="flex items-center justify-between gap-2 border-b border-line-subtle px-4 py-3">
            <h2 id="sell" className="text-ui font-semibold text-fg">What you sell</h2>
            <Link href={`/${org}/settings/product`} className="hl-focusable rounded-sm text-ui text-brand-text hover:underline">
              Edit
            </Link>
          </header>
          {products.length === 0 ? (
            <div className="p-4">
              <Note>
                Nothing yet. Add your website and Huntloop drafts this for you to check.
              </Note>
            </div>
          ) : (
            <ul className="divide-y divide-line-subtle">
              {products.map((p) => (
                <li key={p.id} className="px-4 py-3">
                  <p className="text-ui font-medium text-fg">{p.name}</p>
                  {p.description && <p className="mt-0.5 text-ui text-fg-secondary">{p.description}</p>}
                  {p.valueProps.length > 0 && (
                    <ul className="mt-2 list-disc space-y-0.5 pl-5 text-caption text-fg-secondary">
                      {p.valueProps.slice(0, 4).map((v) => (
                        <li key={v}>{v}</li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-2 text-caption text-fg-muted">
                    {p.proofPoints.length} proof point{p.proofPoints.length === 1 ? "" : "s"}
                    {p.updatedAt ? ` · updated ${p.updatedAt.slice(0, 10)}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="buys" className="rounded-lg border border-line-subtle bg-surface">
          <header className="flex items-center justify-between gap-2 border-b border-line-subtle px-4 py-3">
            <h2 id="buys" className="text-ui font-semibold text-fg">Who buys it</h2>
            <Link href={`/${org}/settings/icp`} className="hl-focusable rounded-sm text-ui text-brand-text hover:underline">
              Edit
            </Link>
          </header>
          {icps.length === 0 ? (
            <div className="p-4">
              <Note>No customer profile yet. Huntloop suggests one from what you sell.</Note>
            </div>
          ) : (
            <ul className="divide-y divide-line-subtle">
              {icps.map((i) => (
                <li key={i.id} className="px-4 py-3">
                  <p className="flex items-center gap-2 text-ui font-medium text-fg">
                    {i.name}
                    {!i.isActive && <Badge size="sm">Paused</Badge>}
                  </p>
                  <dl className="mt-1 grid gap-x-4 gap-y-0.5 text-caption @2xl:grid-cols-[auto_1fr]">
                    {[
                      ["Industries", i.segments],
                      ["Size", i.sizes],
                      ["Regions", i.regions],
                      ["Buying signals", i.triggers],
                      ["Roles", i.personas.map((p) => p.name).filter(Boolean)],
                    ]
                      .filter(([, v]) => (v as string[]).length > 0)
                      .map(([k, v]) => (
                        <div key={k as string} className="contents">
                          <dt className="text-fg-muted">{k as string}</dt>
                          <dd className="text-fg-secondary">{(v as string[]).join(", ")}</dd>
                        </div>
                      ))}
                  </dl>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export const metadata = routeMetadata("assistant.knowledge");
