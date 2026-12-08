import type { CSSProperties, ReactNode } from "react";
import {
  BarChart3,
  Filter,
  Layers,
  PenLine,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  Users,
  Waypoints,
  type LucideIcon,
} from "lucide-react";

/* The loop's parts, shared by the wide diagram (LoopFlow.tsx, a client
   component) and the narrow column (LoopHero.tsx, a server one), so they
   live in a module that is neither. */
export const STAGES: readonly [string, string, LucideIcon][] = [
  ["Discover", "312 new", Search],
  ["Research", "267 read", Layers],
  ["Qualify", "84 fit", Filter],
  ["Find people", "186 contacts", Users],
  ["Reach out", "92 sent", Send],
  ["Track", "28 replies", BarChart3],
];

export const ENGINE: readonly [string, LucideIcon][] = [
  ["Patterns found", Waypoints],
  ["Rules updated", SlidersHorizontal],
  ["Scores adjusted", BarChart3],
  ["Drafts improved", PenLine],
];

export function Stage({
  name,
  count,
  Icon,
  style,
  className = "lp-st",
}: {
  name: string;
  count: string;
  Icon: LucideIcon;
  style?: CSSProperties;
  className?: string;
}) {
  return (
    <li className={className} style={style}>
      <span aria-hidden className="lp-ic">
        <Icon size={17} />
      </span>
      <span className="lp-nm">{name}</span>
      <span className="lp-ct">{count}</span>
    </li>
  );
}

export function Engine({ wide = false }: { wide?: boolean }) {
  return (
    <div className={wide ? "lp-en lh-en" : "lp-en"}>
      <div className="lp-eh">
        <span aria-hidden className="lp-spark">
          <Sparkles size={21} />
        </span>
        <div>
          <p className="lp-et">Learning engine</p>
          <p className="lp-es">Turns every outcome into a better next decision.</p>
        </div>
      </div>
      <ul className="lp-tiles">
        {ENGINE.map(([label, Icon], i) => (
          <li key={label} style={{ "--i": i } as CSSProperties}>
            <Icon aria-hidden size={17} />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Tag({ children, blue = false, style }: { children: ReactNode; blue?: boolean; style?: CSSProperties }) {
  return (
    <span className={blue ? "lp-tag lp-blue" : "lp-tag"} style={style}>
      {children}
    </span>
  );
}

