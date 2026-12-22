import { Announce, CardBone, HeaderBone, InnerBone } from "../../_skeleton/Bone";

/**
 * A person's page: name, then title and company, then a main column (How to
 * reach them, History) beside a 320px side column (Opportunities, Lists, the
 * small facts card) from `lg`, stacked below that. Same container and grid as
 * `page.tsx`.
 */
export default function Loading() {
  return (
    <div className="hl-page max-w-[1200px]">
      <Announce />
      <HeaderBone title="w-56" line="w-72" />

      <div className="mt-section grid gap-grid lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-stack">
          <CardBone className="p-card">
            <SectionHead />
            <div className="mt-5 space-y-4">
              {["w-52", "w-44", "w-36"].map((w, i) => (
                <div key={i} className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <InnerBone className={`h-4 ${w} max-w-full`} />
                    <InnerBone className="h-3 w-10" />
                    <InnerBone className="h-5 w-16" />
                  </div>
                  <InnerBone className="h-3 w-48 max-w-full" />
                </div>
              ))}
            </div>
          </CardBone>
          <CardBone className="p-card">
            <SectionHead />
            <div className="mt-5 space-y-3">
              {["w-3/4", "w-2/3", "w-5/6", "w-1/2"].map((w, i) => (
                <InnerBone key={i} className={`h-4 ${w}`} />
              ))}
            </div>
          </CardBone>
        </div>

        <div className="min-w-0 space-y-stack">
          <CardBone className="p-card">
            <SectionHead />
            <div className="mt-5 space-y-3">
              {[0, 1].map((i) => (
                <div key={i} className="flex items-center gap-2">
                  <InnerBone className="h-5 w-12" />
                  <InnerBone className="h-4 w-32" />
                </div>
              ))}
            </div>
          </CardBone>
          <CardBone className="p-card">
            <InnerBone className="h-5 w-16" />
            <div className="mt-5 space-y-2">
              <InnerBone className="h-8 w-full" />
              <InnerBone className="h-8 w-full" />
            </div>
          </CardBone>
          <CardBone className="p-card">
            <div className="space-y-2">
              <InnerBone className="h-3 w-32" />
              <InnerBone className="h-3 w-40" />
              <InnerBone className="h-3 w-36" />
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
      <InnerBone className="h-4 w-64 max-w-full" />
    </div>
  );
}
