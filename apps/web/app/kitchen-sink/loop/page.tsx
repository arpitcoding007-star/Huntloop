import { notFound } from "next/navigation";
import { LoopLab } from "./LoopLab";

/**
 * Loop's development preview: every clip, every request and outcome, sizes,
 * speeds, motion modes, themes and a phone-width frame. Development only:
 * /kitchen-sink is hidden in production by proxy.ts, and this page refuses
 * itself there too.
 */
export const metadata = { title: "Loop — preview", robots: { index: false } };

export default function LoopPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <LoopLab />;
}
