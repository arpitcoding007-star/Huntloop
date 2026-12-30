import { Announce, CardBone, ExplorerBone, HeaderBone, InnerBone } from "../_skeleton/Bone";

/** Performance while its rows are read: the figures, the line, and two cards of bars. */
export default function Loading() {
  return (
    <div className="hl-page max-w-[1200px]">
      <Announce />
      <HeaderBone title="w-48" line="w-96" />
      <ExplorerBone figures={5} />
      <div className="mt-section grid gap-4 @4xl:grid-cols-2">
        {[0, 1].map((i) => (
          <CardBone key={i} className="p-card">
            <InnerBone className="h-5 w-40" />
            <div className="mt-5 space-y-4">
              {["w-full", "w-3/4", "w-1/2", "w-1/3"].map((w) => (
                <InnerBone key={w} className={`h-6 ${w}`} />
              ))}
            </div>
          </CardBone>
        ))}
      </div>
    </div>
  );
}
