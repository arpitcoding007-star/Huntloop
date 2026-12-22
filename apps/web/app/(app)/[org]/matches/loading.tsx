import { Announce, CardBone, HeaderBone, InnerBone } from "../_skeleton/Bone";

/**
 * Matches: a 960px column with the "What these are matched on" card, then
 * match cards (company mark, name, a line of facts, a score ring on the
 * right, three reason rows and a button).
 */
export default function Loading() {
  return (
    <div className="hl-page max-w-[1200px]">
      <Announce />
      <HeaderBone title="w-36" line="w-[28rem]" />

      <div className="mt-section space-y-stack">
        {/* The brief card. */}
        <CardBone className="p-card">
          <div className="flex items-center justify-between gap-4">
            <InnerBone className="h-5 w-52" />
            <InnerBone className="h-4 w-28" />
          </div>
          <div className="mt-4 space-y-2">
            {["w-3/4", "w-2/3", "w-1/2"].map((w, i) => (
              <div key={i} className="flex gap-3">
                <InnerBone className="h-4 w-20 shrink-0 @max-2xl:hidden" />
                <InnerBone className={`h-4 ${w}`} />
              </div>
            ))}
          </div>
        </CardBone>

        {[0, 1, 2].map((i) => (
          <CardBone key={i} className="space-y-4 p-card">
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3">
                <InnerBone className="size-9 shrink-0 rounded-md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <InnerBone className="h-5 w-40" />
                    <InnerBone className="h-5 w-14" />
                  </div>
                  <InnerBone className="mt-1.5 h-3.5 w-56 max-w-full" />
                </div>
              </div>
              <InnerBone className="size-10 shrink-0 rounded-full" />
            </div>
            <div className="space-y-2">
              {["w-5/6", "w-2/3", "w-3/4"].map((w, j) => (
                <div key={j} className="flex gap-3">
                  <InnerBone className="h-4 w-24 shrink-0 @max-2xl:hidden" />
                  <InnerBone className={`h-4 ${w}`} />
                </div>
              ))}
            </div>
            <InnerBone className="h-8 w-36" />
          </CardBone>
        ))}
      </div>
    </div>
  );
}
