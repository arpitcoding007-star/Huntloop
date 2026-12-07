/**
 * One request at a time per host, at least a second apart (web-reading plan,
 * phase 1), or the site's `Crawl-delay` when that is longer.
 *
 * Per process, like the robots cache: a tick's jobs share it, and a site read
 * (up to 15 pages of one host) is the case it exists for. Two workers reading
 * the same host at the same moment would each keep their own pace; that is a
 * rare overlap of at most two polite crawlers, not a burst.
 */

const MIN_GAP_MS = 1000;

interface Lane {
  /** Settles when the previous request on this host has finished and waited out its gap. */
  tail: Promise<void>;
}

const lanes = new Map<string, Lane>();

/** For tests: forget every host. */
export function resetPacing(): void {
  lanes.clear();
}

let sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** For tests: replace waiting with something that records instead of sleeping. */
export function setPacingSleepForTests(fn: ((ms: number) => Promise<void>) | null): void {
  sleep = fn ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
}

/**
 * Runs `work` when this host's lane is free, then holds the lane for the gap.
 * `crawlDelaySeconds` is the site's own request, if it made one.
 */
export async function paced<T>(host: string, crawlDelaySeconds: number | null, work: () => Promise<T>): Promise<T> {
  const key = host.toLowerCase();
  const gap = Math.max(MIN_GAP_MS, (crawlDelaySeconds ?? 0) * 1000);
  const lane = lanes.get(key) ?? { tail: Promise.resolve() };
  lanes.set(key, lane);

  const before = lane.tail;
  let release!: () => void;
  lane.tail = new Promise<void>((resolve) => (release = resolve));

  await before;
  try {
    return await work();
  } finally {
    void sleep(gap).then(release);
  }
}
