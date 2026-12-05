"use client";

import { useEffect, useRef, useState } from "react";
import { buildCloudIdle, createParticleEngine, STAGE_NAMES, type EngineStats, type ParticleEngine } from "../../../lib/particles/engine";
import { fullLayout, pickTier, readPalette } from "../../../lib/particles/device";

/** The engine full screen with fps, count and stage, for tuning and for the performance check. */
export function ParticlesLab() {
  const ref = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ParticleEngine | null>(null);
  const [stats, setStats] = useState<EngineStats | null>(null);
  const [buildMs, setBuildMs] = useState<number | null>(null);
  const [tierName, setTierName] = useState("");

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const q = new URLSearchParams(window.location.search);
    const tier = pickTier(Number(q.get("n")) || undefined);
    setTierName(tier.name);
    const engine = createParticleEngine(canvas, {
      mode: q.get("reduced") === "1" ? "reduced" : "full",
      renderer: q.get("r") === "2d" ? "2d" : "auto",
      simple: tier.simple,
    });
    if (!engine) return;
    engineRef.current = engine;
    (window as unknown as { __particles?: ParticleEngine }).__particles = engine;
    const abort = new AbortController();
    const size = () => engine.setLayout(fullLayout(canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio || 1, tier.dprMax)));
    engine.setPalette(readPalette(canvas), false);
    const t0 = performance.now();
    void buildCloudIdle(engine.renderer === "2d" ? Math.min(tier.count, 4000) : tier.count, abort.signal)
      .then((cloud) => {
        setBuildMs(Math.round(performance.now() - t0));
        engine.load(cloud);
        size();
        engine.start();
        const hold = q.get("stage");
        if (hold !== null) {
          engine.pause();
          engine.jump(Number(hold)); // draws the still while paused
        }
      })
      .catch(() => {});
    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      engine.pointer(e.clientX - r.left, e.clientY - r.top, 1);
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("resize", size);
    const id = window.setInterval(() => setStats(engine.stats()), 250);
    return () => {
      abort.abort();
      clearInterval(id);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("resize", size);
      engine.destroy();
    };
  }, []);

  const e = engineRef.current;
  return (
    <div className="fixed inset-0 bg-canvas">
      <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden="true" data-testid="lab-particles" />
      <div className="absolute left-4 top-4 rounded-md border border-line bg-surface/90 p-3 font-mono text-caption leading-5 text-fg-secondary">
        <div>
          fps <b className="text-fg">{stats ? stats.fps.toFixed(0) : "–"}</b> · frame {stats ? stats.frameMs.toFixed(1) : "–"}ms
        </div>
        <div>
          particles <b className="text-fg">{stats?.drawn.toLocaleString() ?? "–"}</b> / {stats?.total.toLocaleString() ?? "–"}
          {stats?.governed ? " (governed)" : ""}
        </div>
        <div>
          stage <b className="text-fg">{stats && stats.stage >= 0 ? `${stats.stage + 1} · ${STAGE_NAMES[stats.stage]}` : "–"}</b>
        </div>
        <div>
          {stats?.renderer ?? "–"} · {stats?.state ?? "loading"} · {tierName} · build {buildMs ?? "–"}ms
        </div>
        <div className="mt-2 flex gap-2">
          <button type="button" className="rounded-sm border border-line px-2" onClick={() => e?.jump((stats?.stage ?? 0) - 1)}>
            ‹ stage
          </button>
          <button type="button" className="rounded-sm border border-line px-2" onClick={() => e?.jump((stats?.stage ?? 0) + 1)}>
            stage ›
          </button>
          <button type="button" className="rounded-sm border border-line px-2" onClick={() => (stats?.state === "paused" ? e?.resume() : e?.pause())}>
            {stats?.state === "paused" ? "play" : "pause"}
          </button>
        </div>
      </div>
    </div>
  );
}
