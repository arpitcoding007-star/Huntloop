import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, CardBody, CardHeader, PageHeader } from "@huntloop/ui";
import { challengeIcp } from "@huntloop/db/icp-challenge";
import { getBusiness } from "../../../../../lib/data/business";
import { getProjectBrief } from "../../../../../lib/data/brief";
import { listIcps } from "../../../../../lib/data/icp";
import { canSpend, canWrite, currentViewer } from "../../../../../lib/data/membership";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { BusinessAccount } from "../../BusinessAccount";
import { BusinessCatalogue } from "../../BusinessCatalogue";
import { DemoFigures } from "../../DemoFigures";
import { IcpChallenges } from "../../settings/icp/IcpChallenges";
import { BriefWorkspace } from "./BriefWorkspace";
import { DraftProfile, ProfileFacts } from "./DraftProfile";

/**
 * Learn → AI Assistant → Business knowledge: the current project's brief.
 *
 * What the assistant, scoring, matches and every draft start from. The website
 * reading, the conversation and a pasted draft all fill the one form here. It
 * adds no store: what you sell is the project's product (edited in full under
 * What you sell), the rest are project notes (listed under Memory), and who
 * buys it is the customer profile.
 */
export default async function BusinessKnowledgePage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: brief, source }, { data: icps }, { data: sold }] = await Promise.all([getProjectBrief(org), listIcps(org), getBusiness(org)]);
  const write = canWrite(viewer);
  const business = {
    proofPoints: (brief.values.proof ?? "").split("\n").filter(Boolean),
    otherSide: brief.values.other_side ?? null,
  };
  const active = icps.find((i) => i.isActive) ?? icps[0];

  return (
    <div className="hl-page max-w-[1120px] c-read">
      <PageHeader
        title="Business knowledge"
        description={`What Huntloop knows about ${brief.projectName}. Scoring, matches, drafts and the assistant start from this, and only work in this project reads it.`}
      />
      <div className="mt-section space-y-stack">
        {source !== "live" && <DemoFigures what="This is an example company's knowledge, not yours." />}

        {/* A new reading or a switch of project starts the form again. */}
        <BriefWorkspace key={`${brief.projectId}:${brief.website?.readAt}`} org={org} brief={brief} canWrite={write} />

        {sold.business?.overview && (
          <Card id="account">
            <CardHeader title="How Huntloop understands your business" description={`Worked out from ${sold.site ?? "your website"}. Scoring, drafts and the assistant use it.`} />
            <CardBody>
              <BusinessAccount name={sold.companyName} overview={sold.business.overview} />
            </CardBody>
          </Card>
        )}

        {(sold.canRead || sold.business) && (
          <Card id="products">
            <CardBody>
              <BusinessCatalogue org={org} view={sold} mayRead={canSpend(viewer)} mayEdit={write && sold.canRead} heading="h2" />
            </CardBody>
          </Card>
        )}

        {brief.productCount > 1 && (
          <p className="text-caption text-fg-muted">
            This project has {brief.productCount} products. The brief describes the first; the others are under{" "}
            <Link href={`/${org}/settings/product`} className="text-brand-text underline underline-offset-2">
              What you sell
            </Link>
            .
          </p>
        )}

        <Card id="buyers">
          <CardHeader
            title="Who buys it"
            description="The customer profile every company is judged against."
            actions={
              icps.length > 0 ? (
                <Link href={`/${org}/settings/icp`} className="hl-focusable rounded-sm text-ui text-brand-text hover:underline">
                  Edit
                </Link>
              ) : undefined
            }
          />
          <CardBody className="space-y-4">
            {icps.length === 0 ? (
              write ? (
                <DraftProfile org={org} business={business} />
              ) : (
                <p className="text-ui text-fg-secondary">No customer profile in this project yet.</p>
              )
            ) : (
              <ul className="space-y-4">
                {icps.map((i) => (
                  <li key={i.id}>
                    <p className="flex items-center gap-2 text-ui font-medium text-fg">
                      {i.name}
                      {!i.isActive && <Badge size="sm">Paused</Badge>}
                    </p>
                    <ProfileFacts {...i} roles={i.personas.map((p) => p.name).filter(Boolean)} />
                  </li>
                ))}
              </ul>
            )}
            {active && <IcpChallenges org={org} challenges={challengeIcp({ ...active, industries: active.alsoOnProfile.find((e) => e.label === "Industries")?.values, personas: active.personas.length }, business)} />}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

export const metadata = routeMetadata("assistant.knowledge");
