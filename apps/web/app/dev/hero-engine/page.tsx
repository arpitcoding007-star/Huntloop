import { notFound } from "next/navigation";
import { continueTarget, resolveVisitorDestination } from "../../../lib/data/destination";
import { EngineHero } from "../../(marketing)/_hero-engine/EngineHero";
import { PipelineHero } from "../../(marketing)/_hero-engine/PipelineHero";
import { PixelHero } from "../../(marketing)/_hero-engine/PixelHero";
import { TourHero } from "../../(marketing)/_home-v2/TourHero";
import { HomeV2 } from "../../(marketing)/_home-v2/HomeV2";

/**
 * Development only: the home page with the hero directions the owner
 * reviewed on 6 Dec 2026. The product tour won and is live at `/`.
 *
 *   /dev/hero-engine        the product tour, as on `/`
 *   /dev/hero-engine?v=3    The Pixel Hunter (third direction)
 *   /dev/hero-engine?v=2    the lens pipeline (second direction)
 *   /dev/hero-engine?v=1    the circular dial (first direction)
 *
 * `next build` inlines NODE_ENV, so every deployed bundle answers 404 here,
 * and the proxy hides the path on production too (HIDDEN_IN_PRODUCTION).
 */
export default async function HeroEnginePreview({ searchParams }: { searchParams: Promise<{ v?: string; snap?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { v, snap } = await searchParams;
  const next = continueTarget(await resolveVisitorDestination());
  const hero =
    v === "1" ? <EngineHero next={next} /> : v === "2" ? <PipelineHero next={next} /> : v === "3" ? <PixelHero next={next} /> : <TourHero next={next} />;
  // `?snap=0`: the sections at their natural height, scrolling freely.
  return <HomeV2 next={next} hero={hero} snap={snap !== "0"} />;
}

export const metadata = { title: "Hero engine (preview)", robots: { index: false } };
export const dynamic = "force-dynamic";
