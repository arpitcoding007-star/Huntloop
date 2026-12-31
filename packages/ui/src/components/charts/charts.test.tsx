import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { foldParts } from "./Donut";
import { MetricExplorer, type Metric } from "./MetricExplorer";
import { changeOf, formatValue, ticksFor } from "./shared";
import { linePath } from "./Sparkline";
import { TrendChart } from "./TrendChart";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("changeOf", () => {
  it("says nothing without a known period to compare with", () => {
    expect(changeOf(5, null)).toBeNull();
    expect(changeOf(null, 5)).toBeNull();
    expect(changeOf(0, 0)).toBeNull();
  });
  it("gives the number, not a percentage, while there is little to compare with", () => {
    expect(changeOf(3, 2)).toEqual({ text: "from 2", direction: "up" });
    expect(changeOf(4, 0)).toEqual({ text: "from 0", direction: "up" });
  });
  it("gives a percentage once there is enough", () => {
    expect(changeOf(15, 10)).toEqual({ text: "+50%", direction: "up" });
    expect(changeOf(5, 10)).toEqual({ text: "−50%", direction: "down" });
  });
  it("compares shares in points", () => {
    expect(changeOf(0.3, 0.25, "percent")).toEqual({ text: "+5 points", direction: "up" });
  });
});

describe("formatValue and ticksFor", () => {
  it("never writes unknown as zero", () => {
    expect(formatValue(null)).toBe("–");
    expect(formatValue(0)).toBe("0");
  });
  it("keeps count lines whole and reaches past the largest value", () => {
    expect(ticksFor(3)).toEqual([0, 1, 2, 3]);
    expect(ticksFor(72)).toEqual([0, 20, 40, 60, 80]);
    expect(ticksFor(0)).toEqual([0, 1]);
  });
  it("breaks the line where a value is unknown", () => {
    expect(linePath([1, null, 1], 1)).toBe("M0.00 0.00M100.00 0.00");
  });
});

describe("foldParts", () => {
  it("puts what is past five into one grey part and drops nothing", () => {
    const parts = foldParts([9, 8, 7, 6, 5, 4, 3].map((value) => ({ label: `p${value}`, value })));
    expect(parts).toHaveLength(6);
    expect(parts.at(-1)).toEqual({ label: "2 others", value: 7 });
  });
});

describe("on screen", () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  beforeEach(() => {
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });
  const points = ["Mon", "Tue", "Wed"].map((d) => ({ short: d, long: `${d} 1 Dec` }));

  it("reads each day from a keyboard, and opens one with Enter", () => {
    const onSelect = vi.fn();
    act(() => root.render(<TrendChart label="Replied" points={points} values={[1, 2, 3]} previous={[0, 1, null]} onSelect={onSelect} />));
    const plot = host.querySelector<HTMLElement>('[role="slider"]')!;
    expect(plot.getAttribute("aria-valuetext")).toBe("Wed 1 Dec: 3 replied, – the period before");
    act(() => void plot.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true })));
    expect(plot.getAttribute("aria-valuetext")).toBe("Tue 1 Dec: 2 replied, 1 the period before");
    act(() => void plot.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it("switches figure, and shows who is behind a day", () => {
    const metric = (key: string, values: number[]): Metric => ({
      key,
      label: key,
      noun: ["company", "companies"],
      total: values.reduce((a, b) => a + b, 0),
      values,
      behind: values.map((v) => (v ? [{ label: `${key} co`, href: "/x" }] : [])),
    });
    act(() => root.render(<MetricExplorer metrics={[metric("Found", [1, 0, 3]), metric("Won", [0, 0, 1])]} points={points} grain="day by day" period="3 days" />));
    const [, won] = host.querySelectorAll<HTMLButtonElement>('[role="group"] button');
    act(() => won!.click());
    expect(won!.getAttribute("aria-pressed")).toBe("true");
    const plot = host.querySelector<HTMLElement>('input[type="range"]')!;
    act(() => void plot.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(host.querySelector("h2")?.textContent).toBe("1 company.");
    expect(host.querySelector('a[href="/x"]')?.textContent).toBe("Won co");
    /* The numbers are there without a pointer. */
    expect([...host.querySelectorAll("tbody th")].map((x) => x.textContent)).toEqual(points.map((p) => p.long));
  });
});
