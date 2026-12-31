import { Announce, CardBone, ExplorerBone, HeaderBone, InnerBone } from "../_skeleton/Bone";

/** Performance, before it arrives: the figures, their days, then the answers under them. */
export default function Loading() {
  return (
    <div className="c-page">
      <Announce />
      <div className="mb-6 min-h-14">
        <HeaderBone title="w-52" line="w-72" />
      </div>
      <ExplorerBone figures={5} />
      <div className="c-g2 mt-[18px]">
        {[0, 1].map((i) => (
          <CardBone key={i} className="p-6">
            <InnerBone className="h-6 w-44" />
            <div className="mt-5 space-y-4">
              {["w-full", "w-3/4", "w-1/2", "w-1/3"].map((w) => (
                <InnerBone key={w} className={`h-5 ${w}`} />
              ))}
            </div>
          </CardBone>
        ))}
      </div>
    </div>
  );
}
