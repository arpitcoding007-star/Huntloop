import { Badge, Card, CardBody, CardHeader, type BadgeVariant } from "@huntloop/ui";
import type { ScoreHealth } from "../../../../lib/data/score-health";

/**
 * Score health (0082): do scores still predict replies?
 *
 * The number is the chance that an opportunity which went on to a positive
 * reply was scored above one that did not (0.50 is a coin toss, 1.00 is
 * perfect). It is shown with the earlier period's figure, because a ranking
 * is only "worse" against something.
 */

const STATUS: Record<string, { label: string; variant: BadgeVariant }> = {
  healthy: { label: "Predicting well", variant: "success" },
  insufficient: { label: "Not enough data yet", variant: "neutral" },
  drifted: { label: "Predicting less well", variant: "warning" },
  inverted: { label: "Not predicting replies", variant: "danger" },
  miscalibrated: { label: "Scores have shifted", variant: "warning" },
};

export function ScoreHealthCard({ health, enabled }: { health: ScoreHealth; enabled: boolean }) {
  const latest = health.latest;
  const status = latest ? (STATUS[latest.status] ?? STATUS.insufficient!) : null;

  return (
    <section id="score-health" aria-labelledby="score-health-heading">
      <Card>
        <CardHeader
          title={<span id="score-health-heading">Do scores still predict replies?</span>}
          description={
            enabled
              ? "Checked weekly: how well scores ranked the opportunities that went on to a positive reply, recently against before. Owners and admins are told when it gets clearly worse."
              : "Weekly checks are switched off under How changes are tested."
          }
        />
        <CardBody className="space-y-3">
          {!latest && (
            <p className="text-caption text-fg-muted">
              No check has run yet. The first runs once the engine has scored opportunities and some have had a full
              observation window to reply.
            </p>
          )}
          {latest && status && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={status.variant}>{status.label}</Badge>
                <span className="text-caption text-fg-muted">Checked {latest.checkedAt.slice(0, 10)}</span>
              </div>
              {latest.aucRecent !== null && (
                <dl className="grid grid-cols-2 gap-3 text-caption">
                  <div className="rounded-md border border-border px-3 py-2">
                    <dt className="text-fg-muted">Ranking quality, recent</dt>
                    <dd className="text-title tabular-nums text-fg">{latest.aucRecent.toFixed(2)}</dd>
                  </div>
                  <div className="rounded-md border border-border px-3 py-2">
                    <dt className="text-fg-muted">Before</dt>
                    <dd className="text-title tabular-nums text-fg">
                      {latest.aucBaseline === null ? "—" : latest.aucBaseline.toFixed(2)}
                    </dd>
                  </div>
                </dl>
              )}
              {latest.reason && <p className="text-caption text-fg">{latest.reason}</p>}
              <p className="text-caption text-fg-muted">
                0.50 means scores rank replies no better than a coin toss; 1.00 means every opportunity that replied
                was scored above every one that did not.
              </p>
            </>
          )}
        </CardBody>
      </Card>
    </section>
  );
}
