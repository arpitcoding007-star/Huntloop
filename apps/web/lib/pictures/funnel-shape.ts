/** A step that happened at all stays visible beside one fifty times its size. */
const MIN_VISIBLE = 4;

/**
 * Each step's height, 0–100, against the largest, and the height it runs into.
 * Linear: twice the count is twice the height. Zero is zero.
 */
export function funnelShape(values: readonly number[]): { own: number; next: number }[] {
  const max = Math.max(1, ...values);
  const height = (v: number) => (v <= 0 ? 0 : Math.max(MIN_VISIBLE, Math.round((v / max) * 1000) / 10));
  return values.map((v, i) => ({ own: height(v), next: height(values[i + 1] ?? v) }));
}
