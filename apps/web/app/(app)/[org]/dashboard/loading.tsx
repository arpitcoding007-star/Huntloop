import { Announce, CardBone, HeaderBone, InnerBone, RowsBone } from "../_skeleton/Bone";

/** Today, before it arrives: what waits first, your pace, then the queue. */
export default function Loading() {
  return (
    <div className="c-page">
      <Announce />
      <div className="mb-6 min-h-14">
        <HeaderBone title="w-40" line="w-32" />
      </div>
      <div className="c-hero">
        <CardBone className="h-[330px] p-[30px]">
          <InnerBone className="h-4 w-32" />
          <InnerBone className="mt-4 h-10 w-3/4" />
          <InnerBone className="mt-4 h-5 w-5/6" />
        </CardBone>
        <CardBone className="grid h-[330px] place-items-center p-6">
          <InnerBone className="size-44 rounded-full" />
        </CardBone>
      </div>
      <InnerBone className="mt-[34px] mb-4 h-6 w-28" />
      <RowsBone rows={4} />
      <div className="c-g3 mt-[34px]">
        {[0, 1, 2].map((i) => (
          <CardBone key={i} className="h-40" />
        ))}
      </div>
    </div>
  );
}
