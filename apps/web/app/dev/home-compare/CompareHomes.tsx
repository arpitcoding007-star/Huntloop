"use client";

import { ExternalLink, Link2, Maximize2, Minimize2, RotateCw } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import "./compare.css";

const VERSIONS = {
  v1: { name: "Original", note: "Production, at /", src: "/dev/home-v1" },
  v2: { name: "Redesign", note: "Waiting for approval", src: "/dev/home-v2" },
} as const;
type Version = keyof typeof VERSIONS;

const VIEWS = [
  { id: "both", label: "Side by side", key: "1" },
  { id: "v1", label: "Original", key: "2" },
  { id: "v2", label: "Redesign", key: "3" },
] as const;
type View = (typeof VIEWS)[number]["id"];

/** Common widths: a 1440 laptop, an 834 tablet held upright, a 390 phone. */
const DEVICES = [
  { id: "desktop", label: "Desktop", w: 1440, h: 900, key: "d" },
  { id: "tablet", label: "Tablet", w: 834, h: 1112, key: "t" },
  { id: "mobile", label: "Phone", w: 390, h: 844, key: "m" },
] as const;
type Device = (typeof DEVICES)[number]["id"];

const THEMES = [
  { id: "light", label: "Light", key: "l" },
  { id: "dark", label: "Dark", key: "k" },
  { id: "system", label: "System", key: "s" },
] as const;
type Theme = (typeof THEMES)[number]["id"];

type Settings = { view: View; device: Device; theme: Theme; sync: boolean };
const DEFAULTS: Settings = { view: "both", device: "desktop", theme: "system", sync: true };

function readUrl(): Settings {
  const q = new URLSearchParams(window.location.search);
  const pick = <T extends string>(k: string, ok: readonly { id: T }[], d: T): T =>
    (ok.find((o) => o.id === q.get(k))?.id as T | undefined) ?? d;
  return {
    view: pick("view", VIEWS, DEFAULTS.view),
    device: pick("device", DEVICES, DEFAULTS.device),
    theme: pick("theme", THEMES, DEFAULTS.theme),
    sync: q.get("sync") !== "0",
  };
}

/** The frame's own document, or null while it loads (same origin, so readable). */
const docOf = (f: HTMLIFrameElement | null) => {
  try {
    return f?.contentDocument ?? null;
  } catch {
    return null;
  }
};

/**
 * Puts a theme on a framed page the way its own bootstrap does (lib/theme.ts):
 * the preference on `data-theme-preference`, the resolved theme on
 * `data-theme`. Not saved: the visitor's own setting is untouched.
 */
function applyTheme(f: HTMLIFrameElement | null, theme: Theme) {
  const doc = docOf(f);
  const win = f?.contentWindow;
  if (!doc || !win) return;
  const resolved = theme === "system" ? (win.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : theme;
  doc.documentElement.setAttribute("data-theme-preference", theme);
  doc.documentElement.setAttribute("data-theme", resolved);
}

/**
 * The comparison: the first home page and the redesign, side by side or one
 * at a time across the whole window, at a desktop, tablet or phone width, in
 * light, dark or the system's theme. Each page runs in a frame at the real
 * width and is scaled to fit, so its own breakpoints apply. Scrolling one
 * scrolls the other to the same place in the story (by proportion, as the
 * pages differ in length) unless sync is off.
 *
 * The settings live in the address, so a view can be shared. Keys: 1 2 3
 * view, d t m width, l k s theme, f full screen.
 */
export function CompareHomes() {
  const [s, setS] = useState<Settings>(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [full, setFull] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [copied, setCopied] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const frames = useRef<Record<Version, HTMLIFrameElement | null>>({ v1: null, v2: null });

  useEffect(() => {
    setS(readUrl());
    setReady(true);
  }, []);

  /* The address follows the settings. */
  useEffect(() => {
    if (!ready) return;
    const q = new URLSearchParams();
    if (s.view !== DEFAULTS.view) q.set("view", s.view);
    if (s.device !== DEFAULTS.device) q.set("device", s.device);
    if (s.theme !== DEFAULTS.theme) q.set("theme", s.theme);
    if (!s.sync) q.set("sync", "0");
    const qs = q.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [s, ready]);

  const set = useCallback(<K extends keyof Settings>(k: K, v: Settings[K]) => setS((p) => ({ ...p, [k]: v })), []);

  /* The theme reaches every frame now, and every frame that loads later. */
  useEffect(() => {
    (Object.keys(frames.current) as Version[]).forEach((v) => applyTheme(frames.current[v], s.theme));
  }, [s.theme]);

  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.();
  }, []);
  useEffect(() => {
    const on = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  /* Keyboard shortcuts, never while typing or with a modifier held. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement)?.closest?.("input, textarea, select")) return;
      const k = e.key.toLowerCase();
      const view = VIEWS.find((x) => x.key === k);
      const device = DEVICES.find((x) => x.key === k);
      const theme = THEMES.find((x) => x.key === k);
      if (view) set("view", view.id);
      else if (device) set("device", device.id);
      else if (theme) set("theme", theme.id);
      else if (k === "f") toggleFull();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [set, toggleFull]);

  /* Scroll sync, by proportion. `quiet` swallows the scroll event the other
     frame fires because we moved it, so the two never chase each other. */
  const quiet = useRef<Record<Version, number>>({ v1: 0, v2: 0 });
  const syncRef = useRef(s.sync);
  syncRef.current = s.sync && s.view === "both";
  const onFrameScroll = useCallback((from: Version) => {
    if (!syncRef.current) return;
    if (performance.now() < quiet.current[from]) return;
    const to: Version = from === "v1" ? "v2" : "v1";
    const a = docOf(frames.current[from])?.scrollingElement;
    const b = docOf(frames.current[to])?.scrollingElement;
    if (!a || !b) return;
    const ratio = a.scrollTop / Math.max(1, a.scrollHeight - a.clientHeight);
    quiet.current[to] = performance.now() + 120;
    /* Instant: the home pages scroll smoothly by default, and a glide here
       would trail the hand and fire scroll events back the other way. */
    b.scrollTo({ top: ratio * (b.scrollHeight - b.clientHeight), behavior: "instant" });
  }, []);

  /* Each framed page, once per load: its theme, scroll sync, and the
     shortcuts while it has the focus. A frame often finishes loading before
     this page hydrates, so React's onLoad would miss it: the frame is
     checked now, and listened to for every later load. */
  const theme = useRef(s.theme);
  theme.current = s.theme;
  const wired = useRef(new WeakSet<Window>());
  const shownKey = s.view;
  useEffect(() => {
    if (!ready) return;
    const offs: (() => void)[] = [];
    (Object.keys(VERSIONS) as Version[]).forEach((v) => {
      const f = frames.current[v];
      if (!f) return;
      const wire = () => {
        const win = f.contentWindow;
        const doc = docOf(f);
        if (!win || !doc || doc.URL === "about:blank") return;
        applyTheme(f, theme.current);
        if (wired.current.has(win)) return;
        wired.current.add(win);
        win.addEventListener("scroll", () => onFrameScroll(v), { passive: true });
        win.addEventListener("keydown", (e) => {
          if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement)?.closest?.("input, textarea, select")) return;
          window.dispatchEvent(new KeyboardEvent("keydown", { key: e.key }));
        });
      };
      f.addEventListener("load", wire);
      if (docOf(f)?.readyState === "complete") wire();
      offs.push(() => f.removeEventListener("load", wire));
    });
    return () => offs.forEach((off) => off());
  }, [ready, nonce, shownKey, onFrameScroll]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* No clipboard permission: the address bar still has it. */
    }
  };

  const device = DEVICES.find((d) => d.id === s.device)!;
  const shown: Version[] = s.view === "both" ? ["v1", "v2"] : [s.view];

  return (
    <div className="hcmp" ref={root} data-full={full ? "" : undefined}>
      <header className="hcb">
        <p className="hct">
          <b>Home page</b>
          <span>Original and redesign</span>
        </p>
        <Seg label="View" value={s.view} options={VIEWS} onChange={(v) => set("view", v)} />
        <Seg label="Width" value={s.device} options={DEVICES} onChange={(v) => set("device", v)} />
        <Seg label="Theme" value={s.theme} options={THEMES} onChange={(v) => set("theme", v)} />
        <label className="hck">
          <input type="checkbox" checked={s.sync} disabled={s.view !== "both"} onChange={(e) => set("sync", e.target.checked)} />
          Sync scroll
        </label>
        <span className="hcs" />
        <IconButton label="Reload both" onClick={() => setNonce((n) => n + 1)}>
          <RotateCw aria-hidden className="size-4" />
        </IconButton>
        <IconButton label={copied ? "Link copied" : "Copy a link to this view"} onClick={copyLink}>
          <Link2 aria-hidden className="size-4" />
        </IconButton>
        <IconButton label={full ? "Leave full screen" : "Full screen"} onClick={toggleFull}>
          {full ? <Minimize2 aria-hidden className="size-4" /> : <Maximize2 aria-hidden className="size-4" />}
        </IconButton>
      </header>

      <main className="hcm" data-n={shown.length}>
        {ready &&
          shown.map((v) => (
            <Pane key={v} version={v} width={device.w} height={device.h}>
              <iframe
                key={`${v}-${nonce}`}
                ref={(el) => {
                  frames.current[v] = el;
                }}
                src={VERSIONS[v].src}
                title={`${VERSIONS[v].name} home page`}
              />
            </Pane>
          ))}
      </main>
      <p className="hcf">
        Keys: <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> view · <kbd>D</kbd> <kbd>T</kbd> <kbd>M</kbd> width · <kbd>L</kbd>{" "}
        <kbd>K</kbd> <kbd>S</kbd> theme · <kbd>F</kbd> full screen. The theme set here is not saved.
      </p>
    </div>
  );
}

/** One version: its name, a link to open it alone, and the page at its real width, scaled to fit. */
function Pane({ version, width, height, children }: { version: Version; width: number; height: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  /* Never larger than life; a phone is drawn at its own height and centred. */
  const small = width < 800;
  const room = small ? { w: size.w - 32, h: size.h - 32 } : size;
  const scale = size.w ? Math.max(0.1, Math.min(1, room.w / width, small ? room.h / height : Infinity)) : 1;
  const frameH = small ? height : size.h / scale;
  const v = VERSIONS[version];
  return (
    <section className="hcp" aria-label={`${v.name} home page`}>
      <div className="hch">
        <b>{v.name}</b>
        <span>{v.note}</span>
        <span className="hcz tn">
          {width}px{scale < 1 ? ` · ${Math.round(scale * 100)}%` : ""}
        </span>
        <a href={v.src} target="_blank" rel="noreferrer" className="hco">
          Open alone
          <ExternalLink aria-hidden className="size-3.5" />
        </a>
      </div>
      <div className="hcv" ref={box}>
        <div
          className="hcd"
          data-small={small ? "" : undefined}
          style={{ width: width * scale, height: frameH * scale }}
        >
          <div style={{ width, height: frameH, transform: `scale(${scale})`, transformOrigin: "0 0" }}>{children}</div>
        </div>
      </div>
    </section>
  );
}

function Seg<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { id: T; label: string; key: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="hcg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === value}
          aria-keyshortcuts={o.key}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="hci" aria-label={label} title={label} onClick={onClick}>
      {children}
    </button>
  );
}
