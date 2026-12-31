import { Announce, HeaderBone, InnerBone } from "../_skeleton/Bone";

/** The board, before it arrives. */
export default function Loading() {
  return (
    <div className="c-page" style={{ maxWidth: "none" }}>
      <Announce />
      <div className="mb-6 min-h-14">
        <HeaderBone title="w-40" line="w-80" />
      </div>
      <div aria-hidden className="c-bd !overflow-hidden">
        {[3, 3, 3, 2, 2].map((cards, i) => (
          <div key={i} className="c-lane">
            <InnerBone className="mx-1.5 my-1 h-5 w-24" />
            {Array.from({ length: cards }, (_, j) => (
              <div key={j} className="c-kcard h-[182px]" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
