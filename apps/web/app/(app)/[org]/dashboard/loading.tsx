import { Announce, Bone, CardBone, HeaderBone, InnerBone } from "../_skeleton/Bone";

/**
 * Home: the title with its action buttons on the right, then the main
 * column of stacked cards (start hub, changes, the role-ordered sections).
 *
 * The real page varies by role and by what is waiting, so this draws the
 * common case: header, one wide card and two section cards side by side.
 * The "Needs you" focus block is left out because it only appears when
 * something is waiting, and a placeholder for it would make an empty
 * workspace jump up when it loads.
 */
export default function Loading() {
  return (
    <div className="hl-page grid max-w-[1600px] gap-section">
      <Announce />
      <div className="flex min-w-0 items-start justify-between gap-4 @max-lg:flex-col">
        <HeaderBone title="w-32" line="w-72" />
        <div className="flex gap-2 @max-lg:w-full">
          <Bone className="size-8 shrink-0" />
          <Bone className="h-8 w-24 shrink-0 @max-2xl:w-8" />
          <Bone className="h-8 w-28 shrink-0 @max-lg:flex-1" />
          <Bone className="h-8 w-40 shrink-0 @max-lg:flex-1" />
        </div>
      </div>

      <div className="min-w-0 space-y-stack">
        {/* Start hub / changes: one wide card with a heading and rows. */}
        <CardBone className="p-card">
          <InnerBone className="h-5 w-48" />
          <InnerBone className="mt-2 h-4 w-80 max-w-full" />
          <div className="mt-5 grid gap-3 @2xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <InnerBone key={i} className="h-20" />
            ))}
          </div>
        </CardBone>

        {/* Two section cards with breakdown rows. */}
        <div className="grid gap-stack @3xl:grid-cols-2">
          {[0, 1].map((i) => (
            <CardBone key={i} className="p-card">
              <InnerBone className="h-5 w-40" />
              <InnerBone className="mt-2 h-4 w-64 max-w-full" />
              <div className="mt-5 space-y-3">
                {["w-full", "w-5/6", "w-2/3", "w-1/2"].map((w, j) => (
                  <InnerBone key={j} className={`h-4 ${w}`} />
                ))}
              </div>
            </CardBone>
          ))}
        </div>
      </div>
    </div>
  );
}
