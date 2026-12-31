import { Card, CardHeader, Delta, Donut, HeatGrid, MetricExplorer, RangeBar, SectionLabel, SegmentBar, Sparkline, StackedColumns, changeOf } from "@huntloop/ui";

/**
 * Every chart, in the states that are easy to get wrong: an unknown day, an
 * empty measure, a group too small for a rate, a sixth part folded away.
 * Invented figures, for this page only.
 */
const DAYS = Array.from({ length: 14 }, (_, i) => ({ short: `${i + 1} Dec`, long: i === 13 ? "Today so far" : `${i + 1} December` }));
const FOUND = [2, 4, 3, 6, 5, 7, 4, 8, 6, 9, 7, 10, 8, 3];
const BEFORE = [1, 2, 4, 3, 3, 4, 5, 4, 6, 4, 5, 6, 5, 7];
const sum = (n: readonly number[]) => n.reduce((a, b) => a + b, 0);

export function ChartsGallery() {
  return (
    <section className="space-y-4">
      <SectionLabel>Charts</SectionLabel>
      <Card>
        <CardHeader title="Metric explorer" description="A figure and its line. Unknown days are gaps; an empty measure says so." />
        <div className="mt-4">
          <MetricExplorer
            points={DAYS}
            grain="day by day"
            period="30 days"
            metrics={[
              { key: "found", noun: ["company found", "companies found"], label: "Found", total: sum(FOUND), previousTotal: sum(BEFORE), values: FOUND, previous: BEFORE, behind: FOUND.map((n) => (n > 0 ? [{ label: "Example company", note: "Hot" }] : [])) },
              { key: "rate", noun: ["read from cache"], label: "Cache hit rate", format: "percent", total: 0.88, values: FOUND.map((n, i) => (i % 5 === 4 ? null : 0.8 + n / 100)) },
              { key: "spend", noun: ["spent on AI"], label: "Spend", format: "money", total: 591, previousTotal: 560, values: FOUND.map((n) => n * 9), previous: BEFORE.map((n) => n * 9) },
              { key: "won", noun: ["deal won", "deals won"], label: "Won", total: 0, previousTotal: 0, values: DAYS.map(() => 0) },
            ]}
          />
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader title="Stacked columns" />
          <StackedColumns
            className="mt-4"
            caption="Reach-outs by day"
            points={DAYS}
            series={[
              { key: "a", label: "Replied", tone: "won", values: FOUND.map((n) => Math.floor(n / 3)) },
              { key: "b", label: "Waiting", tone: "found", values: BEFORE },
              { key: "c", label: "No response", tone: "rest", values: FOUND },
            ]}
          />
        </Card>
        <Card>
          <CardHeader title="Donut" description="Past five, the rest fold into one." />
          <Donut className="mt-4" center="in all" parts={[40, 22, 14, 9, 6, 4, 2].map((value, i) => ({ label: `Part ${i + 1}`, value, note: `${value} runs` }))} />
        </Card>
        <Card>
          <CardHeader title="Heat grid" description="Tinted by value, with the value written." />
          <HeatGrid
            className="mt-4"
            caption="Example"
            corner="Week"
            columns={["2 days", "7 days", "14 days"]}
            rows={[
              { key: "1", label: "1 Dec", cells: [{ level: 0.1, text: "10%" }, { level: 0.4, text: "40%" }, { level: 0.9, text: "90%" }] },
              { key: "2", label: "8 Dec", cells: [{ level: null, text: "1 of 4" }, { level: null, text: "too soon" }, { level: null, text: "too soon" }] },
            ]}
          />
        </Card>
        <Card>
          <CardHeader title="Range, segments, sparkline, change" />
          <div className="mt-4 space-y-5">
            <RangeBar value={0.27} range={[0.13, 0.48]} />
            <RangeBar value={0.5} range={[0.15, 0.85]} />
            <SegmentBar
              of={12}
              className="h-3"
              parts={[
                { label: "Hot", value: 3, className: "bg-hot-dot" },
                { label: "Warm", value: 4, className: "bg-warm-dot" },
                { label: "Watch", value: 1, className: "bg-watch-dot" },
              ]}
            />
            <Sparkline values={FOUND} tone="replied" />
            <p className="flex flex-wrap gap-4">
              <Delta change={changeOf(34, 22)} />
              <Delta change={changeOf(3, 2)} />
              <Delta change={changeOf(8, 14)} good="down" />
              <Delta change={changeOf(0.18, 0.23, "percent")} />
              <Delta change={changeOf(12, 12)} />
            </p>
          </div>
        </Card>
      </div>
    </section>
  );
}
