import { Announce, HeaderBone, InnerBone, RowsBone } from "../_skeleton/Bone";

/** Companies, before they arrive. */
export default function Loading() {
  return (
    <div className="c-page">
      <Announce />
      <div className="mb-6 min-h-14">
        <HeaderBone title="w-48" line="w-32" />
      </div>
      <InnerBone className="mb-[18px] h-11 w-52 rounded-button" />
      <RowsBone rows={10} />
    </div>
  );
}
