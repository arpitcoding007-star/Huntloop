import { notFound } from "next/navigation";
import { ParticlesLab } from "./ParticlesLab";

/**
 * Development only: the hero particle engine on its own, full screen, with a
 * debug overlay (design/hero-particles/PLAN.md §12, phase 1).
 *
 * `next build` inlines NODE_ENV, so every deployed bundle answers 404 here,
 * and the proxy hides the path on production too (HIDDEN_IN_PRODUCTION).
 *
 * Query: `?n=120000` particle count, `?r=2d` force the Canvas 2D renderer,
 * `?reduced=1` reduced motion, `?stage=3` start on a stage and hold it.
 */
export default function ParticlesPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <ParticlesLab />;
}

export const metadata = { title: "Particles (dev)", robots: { index: false } };
