import { Building2, FileText, Handshake, Layers, UserPlus, Users } from "lucide-react";
import { BrandMark } from "@huntloop/ui";
import { BUSINESS_TYPE_LABELS } from "../../../lib/onboarding/profile-taxonomy";

/**
 * Who it connects (owner, 9 Dec 2026), drawn (15 Dec): the people who sell on
 * the left, the companies with a reason on the right, Huntloop between. Said
 * plainly, with what it does not do: it finds companies, so every live
 * connection is business to business; the Exchange is a preview that is
 * switched off (HUNTLOOP_EXCHANGE); consumers are out of scope
 * (docs/product/discovery-network-brief.md: "The plan excludes consumers").
 */
const SELLING = [
  { icon: Users, name: "Founders and sales teams", line: "In one workspace" },
  { icon: Layers, name: "Outbound and account-based teams", line: "Working named accounts" },
  { icon: Handshake, name: "Agencies", line: "One project for each client" },
] as const;

const NEEDING = [
  { icon: Building2, name: "One that just bought a rival", line: "Two sets of systems to join" },
  { icon: FileText, name: "One that opened a tender", line: "A need, in writing" },
  { icon: UserPlus, name: "One with a new leader", line: "Looking at what to change" },
] as const;

/** The kinds of business that sell with it: the onboarding list, word for word. */
const SELLERS = Object.entries(BUSINESS_TYPE_LABELS)
  .filter(([k]) => k !== "other")
  .map(([, label]) => label);

function Tile({ icon: Icon, name, line }: { icon: typeof Users; name: string; line: string }) {
  return (
    <li className="v3card cn-t">
      <Icon aria-hidden size={22} strokeWidth={1.6} />
      <div>
        <b>{name}</b>
        <span>{line}</span>
      </div>
    </li>
  );
}

/** Three lines that meet at Huntloop; `out` runs them the other way. */
function Wires({ out }: { out?: boolean }) {
  return (
    <div aria-hidden className="cn-w">
      <svg viewBox="0 0 100 288" preserveAspectRatio="none">
        {[44, 144, 244].map((y) => (
          <path key={y} d={out ? `M0 144 C50 144 50 ${y} 100 ${y}` : `M0 ${y} C50 ${y} 50 144 100 144`} />
        ))}
      </svg>
    </div>
  );
}

export function Connects() {
  return (
    <section className="v3" id="connects">
      <div className="f">
        <div className="hd v3h">
          <h2>Who it connects.</h2>
          <p className="lead">Anyone who sells to businesses, and the companies that need them.</p>
        </div>
        <div className="cn">
          <ul className="cn-col" aria-label="Who sells">
            <li className="cn-h">You sell</li>
            {SELLING.map((t) => (
              <Tile key={t.name} {...t} />
            ))}
          </ul>
          <Wires />
          <div className="cn-hub">
            <span className="v3card">
              <BrandMark className="size-14" title="Huntloop" />
            </span>
          </div>
          <Wires out />
          <ul className="cn-col" aria-label="Who needs them">
            <li className="cn-h">A company has a reason</li>
            {NEEDING.map((t) => (
              <Tile key={t.name} {...t} />
            ))}
          </ul>
        </div>
        <ul className="cn-also">
          <li className="v3card">
            Exchange: a buyer with a need meets suppliers who fit, only when both agree.
            <span className="v3tone">
              <i aria-hidden className="v3dot" />
              Preview, switched off
            </span>
          </li>
          <li className="v3card">
            Consumers: Huntloop finds companies, not people shopping for themselves.
            <span className="v3tone">
              <i aria-hidden className="v3dot" />
              Not covered
            </span>
          </li>
        </ul>
        <div className="v3card cx-sl">
          <h3>Who sells with it</h3>
          <ul>
            {SELLERS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
