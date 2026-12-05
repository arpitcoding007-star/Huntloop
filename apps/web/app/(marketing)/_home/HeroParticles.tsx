"use client";

import { useEffect, useRef, useState } from "react";

/* lib/particles/shapes.ts STAGE_NAMES, repeated so the page does not load the
   shape code before the engine is wanted. */
const STAGE_NAMES = ["Discover", "Research", "Qualify", "Find contacts", "Reach out", "Track", "Learn"] as const;

/**
 * The hero's background: one cloud of dots that keeps rebuilding itself into
 * the seven stages of the engine (design/hero-particles/PLAN.md).
 *
 * Atmosphere, never content: `aria-hidden`, no pointer events, never focus.
 * Before the engine runs (no JavaScript, or still loading) a CSS dot field
 * stands in, and the engine fades in over it. The engine itself is loaded
 * with `import()` only here, after the page has painted, so the headline is
 * still the largest paint and the shared bundle does not grow.
 */
export function HeroParticles() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const hero = canvas?.closest<HTMLElement>("section");
    if (!canvas || !hero) return;
    const text = hero.querySelector<HTMLElement>(".hzt");
    const abort = new AbortController();
    const cleanups: (() => void)[] = [];
    let cancelled = false;

    const begin = async () => {
      const [{ createParticleEngine, buildCloudIdle }, { pickTier, heroLayout, readPalette }] = await Promise.all([
        import("../../../lib/particles/engine"),
        import("../../../lib/particles/device"),
      ]);
      if (cancelled) return;
      const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      const reduced = reducedQuery.matches;
      const tier = pickTier();
      const engine = createParticleEngine(canvas, {
        mode: reduced ? "reduced" : "full",
        staticIfSlow: tier.staticIfSlow,
        simple: tier.simple,
        floor: 4000,
        cap2d: 4000,
      });
      if (!engine) return; // the CSS dot field stays
      // Readable from the element for the performance check (e2e/hero-particles.spec.ts).
      (canvas as HTMLCanvasElement & { particles?: typeof engine }).particles = engine;
      cleanups.push(() => engine.destroy());
      hero.dataset.particlesRenderer = engine.renderer;
      hero.dataset.particlesTier = tier.name;

      const measure = () => {
        const box = hero.getBoundingClientRect();
        let rect = null;
        if (text) {
          // The headline, sub-line and buttons, not the full-width column.
          const parts = [...text.children].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
          if (parts.length) {
            rect = {
              left: Math.min(...parts.map((r) => r.left)) - box.left,
              top: Math.min(...parts.map((r) => r.top)) - box.top,
              right: Math.max(...parts.map((r) => r.right)) - box.left,
              bottom: Math.max(...parts.map((r) => r.bottom)) - box.top,
            };
          }
        }
        const dpr = Math.min(window.devicePixelRatio || 1, tier.dprMax);
        engine.setLayout(heroLayout(box.width, box.height, dpr, rect, tier.name));
      };
      engine.setPalette(readPalette(canvas), false);
      engine.on("stage", setStage);

      /* Thousands of fine dots, not a solid ink: past ~24k the icons' strokes
         merge, so every tier stops there (owner, 5 Dec 2026). */
      const cloud = await buildCloudIdle(engine.renderer === "2d" ? 4000 : Math.min(tier.count, 24000), abort.signal).catch(() => null);
      if (!cloud || cancelled) return;
      engine.load(cloud);
      measure();

      // Run only while the hero is on screen and the tab is in front. Time
      // pauses rather than skips: on return the cycle resumes where it was.
      let inView = true;
      const sync = () => {
        if (inView && document.visibilityState === "visible") {
          engine.start();
          engine.resume();
        } else {
          engine.pause();
        }
      };
      const io = new IntersectionObserver(([e]) => {
        inView = Boolean(e?.isIntersecting);
        sync();
      });
      io.observe(hero);
      document.addEventListener("visibilitychange", sync);
      cleanups.push(() => {
        io.disconnect();
        document.removeEventListener("visibilitychange", sync);
      });

      // A resize moves the frame; the shapes are never rebuilt.
      let t = 0;
      const ro = new ResizeObserver(() => {
        clearTimeout(t);
        t = window.setTimeout(measure, 150);
      });
      ro.observe(hero);
      cleanups.push(() => {
        ro.disconnect();
        clearTimeout(t);
      });

      // The theme changes in place: particles keep their places.
      const onTheme = () => engine.setPalette(readPalette(canvas), true);
      const mo = new MutationObserver(onTheme);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
      const scheme = window.matchMedia("(prefers-color-scheme: dark)");
      scheme.addEventListener("change", onTheme);
      cleanups.push(() => {
        mo.disconnect();
        scheme.removeEventListener("change", onTheme);
      });

      if (!reduced && tier.pointer) {
        const move = (e: PointerEvent) => {
          if (e.pointerType !== "mouse") return;
          const r = canvas.getBoundingClientRect();
          const inside = e.clientY >= r.top && e.clientY <= r.bottom;
          engine.pointer(e.clientX - r.left, e.clientY - r.top, inside ? 1 : 0);
        };
        const leave = () => engine.pointer(-1e4, -1e4, 0);
        window.addEventListener("pointermove", move, { passive: true });
        document.documentElement.addEventListener("pointerleave", leave, { passive: true });
        cleanups.push(() => {
          window.removeEventListener("pointermove", move);
          document.documentElement.removeEventListener("pointerleave", leave);
        });
      }
      if (!reduced && tier.ripple) {
        const tap = (e: PointerEvent) => {
          const r = canvas.getBoundingClientRect();
          engine.ripple(e.clientX - r.left, e.clientY - r.top);
        };
        hero.addEventListener("pointerdown", tap, { passive: true });
        cleanups.push(() => hero.removeEventListener("pointerdown", tap));
      }

      sync();
      hero.dataset.particles = "on";
    };

    // After the hero's text has painted and the page has loaded (PLAN.md §8).
    const kick = () => {
      const run = () => void begin().catch((err) => console.warn("particles:", err));
      if ("requestIdleCallback" in window) {
        const id = window.requestIdleCallback(run, { timeout: 1200 });
        cleanups.push(() => window.cancelIdleCallback(id));
      } else {
        const id = setTimeout(run, 200);
        cleanups.push(() => clearTimeout(id));
      }
    };
    if (document.readyState === "complete") kick();
    else {
      window.addEventListener("load", kick, { once: true });
      cleanups.push(() => window.removeEventListener("load", kick));
    }

    return () => {
      cancelled = true;
      abort.abort();
      cleanups.forEach((fn) => fn());
      delete hero.dataset.particles;
    };
  }, []);

  return (
    <>
      <div className="hzp-static" aria-hidden="true" />
      <canvas ref={canvasRef} className="hzp" aria-hidden="true" data-testid="hero-particles" />
      {/* Names the shape on screen. Not a live region: an announcement every
          five seconds would be noise, and the hero's own words already say
          what Huntloop does. */}
      <p className="hzp-cap" aria-hidden="true">
        {String(stage + 1).padStart(2, "0")} · {STAGE_NAMES[stage]!.toUpperCase()}
      </p>
    </>
  );
}
