import { Announce, Bone, CardBone, HeaderBone, InnerBone } from "../_skeleton/Bone";

/**
 * The board, not a list: the view switch, the shape chart (one bar per
 * stage, `h-20`), then 260px stage columns of compact cards. On a phone the
 * real board is one stage at a time, so below `lg` the columns become a
 * single full-width stage under the same chart.
 *
 * Ten columns: the nine stages in `PipelineBoard.tsx` plus "Closed".
 */
const COLUMNS = 10;
const CARDS = [3, 2, 2, 1, 1, 1, 0, 0, 1, 2];

export default function Loading() {
  return (
    <div className="hl-page max-w-[1600px]">
      <Announce />
      <HeaderBone title="w-44" line="w-96" />

      {/* Board / Table switch. */}
      <Bone className="mt-3 h-8 w-36" />

      <div className="mt-section">
        {/* The shape chart: on a phone it is the stage pager's tab strip. */}
      <div aria-hidden className="grid auto-cols-fr grid-flow-col gap-1.5">
          {Array.from({ length: COLUMNS }, (_, i) => (
            <div key={i} className="flex min-w-0 flex-col p-1">
              <div className="flex h-20 items-end">
                <Bone className={`w-full rounded-sm ${["h-8", "h-6", "h-5", "h-3", "h-4", "h-2", "h-1.5", "h-1.5", "h-2", "h-3"][i]}`} />
              </div>
              <Bone className="mt-1.5 h-5 w-6" />
              <Bone className="mt-1 h-3.5 w-16 max-w-full" />
            </div>
            ))}
        </div>

        {/* Desktop: the columns. */}
        <div className="mt-4 max-lg:hidden">
          <div className="flex gap-3 overflow-hidden pb-4">
            {Array.from({ length: COLUMNS }, (_, i) => (
              <div key={i} className="w-[260px] shrink-0">
                <div className="flex items-center justify-between px-1 pb-2">
                  <Bone className="h-3 w-20" />
                  <Bone className="h-3 w-5" />
                </div>
                <div className="space-y-2">
                  {Array.from({ length: CARDS[i] ?? 0 }, (_, j) => (
                    <PipelineCardBone key={j} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Phone: one stage at a time. */}
        <div className="mt-4 lg:hidden">
          <div className="flex items-center justify-between px-1 pb-2">
            <Bone className="h-3 w-20" />
            <Bone className="h-3 w-5" />
          </div>
          <div className="space-y-2">
            <PipelineCardBone />
            <PipelineCardBone />
            <PipelineCardBone />
          </div>
        </div>
      </div>
    </div>
  );
}

/** `PipelineCard`: mark and name, badges, two fact lines, the stage control. */
function PipelineCardBone() {
  return (
    <CardBone className="p-3">
      <div className="flex items-center gap-2">
        <InnerBone className="size-6 shrink-0 rounded-sm" />
        <InnerBone className="h-4 w-32" />
      </div>
      <div className="mt-2 flex gap-1.5">
        <InnerBone className="h-5 w-14" />
        <InnerBone className="h-5 w-16" />
      </div>
      <div className="mt-2 space-y-1">
        <InnerBone className="h-3 w-44 max-w-full" />
        <InnerBone className="h-3 w-36 max-w-full" />
      </div>
      <InnerBone className="mt-2 h-8 w-full max-lg:h-11" />
    </CardBone>
  );
}
