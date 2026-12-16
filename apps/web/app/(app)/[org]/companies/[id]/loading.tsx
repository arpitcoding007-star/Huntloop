import { Announce, Bone, CardBone, HeaderBone, InnerBone } from "../../_skeleton/Bone";

/**
 * A company's page: name and facts, a short description, then a main column
 * (Opportunities, History) beside a 340px side column (People on file,
 * Funding and leadership) once the page is 60rem wide, stacked below that.
 * Same container and grid as `page.tsx`, so nothing jumps when it arrives.
 */
export default function Loading() {
  return (
    <div className="hl-page max-w-[1200px]">
      <Announce />
      <HeaderBone title="w-64" line="w-96" />
      {/* Description. */}
      <div className="mt-3 max-w-3xl space-y-2">
        <Bone className="h-4 w-full" />
        <Bone className="h-4 w-2/3" />
      </div>

      <div className="mt-section grid gap-stack @min-[60rem]:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-stack">
          <CardBone className="p-card">
            <SectionHead />
            <div className="mt-5 space-y-4">
              {[0, 1].map((i) => (
                <div key={i} className="flex items-center gap-2">
                  <InnerBone className="h-4 w-48 max-w-full" />
                  <InnerBone className="ml-auto h-5 w-14" />
                  <InnerBone className="h-5 w-20" />
                </div>
              ))}
            </div>
          </CardBone>
          <CardBone className="p-card">
            <SectionHead />
            <div className="mt-5 space-y-3">
              {["w-3/4", "w-2/3", "w-5/6", "w-1/2", "w-2/3"].map((w, i) => (
                <InnerBone key={i} className={`h-4 ${w}`} />
              ))}
            </div>
          </CardBone>
        </div>

        <div className="min-w-0 space-y-stack">
          <CardBone className="p-card">
            <InnerBone className="h-5 w-32" />
            <div className="mt-5 space-y-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-1.5">
                  <InnerBone className="h-4 w-36" />
                  <InnerBone className="h-3 w-24" />
                </div>
              ))}
            </div>
          </CardBone>
          <CardBone className="p-card">
            <InnerBone className="h-5 w-44" />
            <div className="mt-5 space-y-2">
              <InnerBone className="h-4 w-full" />
              <InnerBone className="h-4 w-1/2" />
            </div>
          </CardBone>
        </div>
      </div>
    </div>
  );
}

/** A card's title and the line under it, as `CardHeader` draws them. */
function SectionHead() {
  return (
    <div className="space-y-2">
      <InnerBone className="h-5 w-36" />
      <InnerBone className="h-4 w-72 max-w-full" />
    </div>
  );
}
