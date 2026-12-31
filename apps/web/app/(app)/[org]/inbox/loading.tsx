import { Announce, SplitBone } from "../_skeleton/Bone";

/** The inbox, before it arrives. */
export default function Loading() {
  return (
    <>
      <Announce />
      <SplitBone title="Inbox" />
    </>
  );
}
