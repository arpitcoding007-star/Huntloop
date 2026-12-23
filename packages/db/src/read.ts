/**
 * Reads that cannot be mistaken for "nothing there".
 *
 * The database client returns an error instead of throwing one. Code that
 * takes only `data` then treats "the database did not answer" as "there is
 * nothing": a list looks empty, a settings form opens on its defaults and
 * saves them over the real ones, a member's own workspace is "not found".
 *
 * `must` throws, so a page shows its error screen and an action says it did
 * not happen. `optional` is for decoration: a name or a count the page is
 * still true without. Both write the database's own words to the log, and
 * REL-C11 (scripts/audit.mjs) fails a read that uses neither and ignores its
 * error.
 */
interface DbError {
  message: string;
  code?: string;
  details?: string | null;
}

/** Said to a person, so it names what was being read and never the database. */
export class ReadFailed extends Error {
  constructor(what: string, cause: DbError) {
    super(`Huntloop couldn’t read ${what} just now. Try again in a moment.`, { cause });
    this.name = "ReadFailed";
  }
}

/**
 * A table, column or function this database does not have yet (the code is
 * ahead of a migration), or `.single()` finding no row. Both are answers:
 * the caller sees `data: null`, as before.
 */
const NOT_THERE = new Set(["PGRST202", "PGRST204", "PGRST205", "42703", "42P01", "42883"]);
function isAnswer(error: DbError): boolean {
  return NOT_THERE.has(error.code ?? "") || (error.code === "PGRST116" && /\b0 rows/.test(error.details ?? ""));
}

/** The query's result. Throws {@link ReadFailed} when it could not be read. */
export async function must<R extends { error: DbError | null }>(query: PromiseLike<R>, what: string): Promise<R> {
  const result = await query;
  if (!result.error) return result;
  console.error(`[read] ${what}: ${result.error.code ?? ""} ${result.error.message}`);
  if (isAnswer(result.error)) return result;
  throw new ReadFailed(what, result.error);
}

/** The query's result, failed or not. Only for what the screen is still true without. */
export async function optional<R extends { error: DbError | null }>(query: PromiseLike<R>, what: string): Promise<R> {
  const result = await query;
  if (result.error) console.error(`[read] ${what} (left out): ${result.error.code ?? ""} ${result.error.message}`);
  return result;
}

/** The same for a save. Said to a person, so it names what was not kept. */
export class SaveFailed extends Error {
  constructor(what: string, cause: DbError) {
    super(`Huntloop couldn’t save ${what} just now. Try again in a moment.`, { cause });
    this.name = "SaveFailed";
  }
}

/**
 * A save the rest depends on. Throws {@link SaveFailed} when it did not
 * happen. `repeatIsFine`: the row being there already is the wanted result.
 */
export async function mustSave<R extends { error: DbError | null }>(
  query: PromiseLike<R>,
  what: string,
  options: { repeatIsFine?: boolean } = {},
): Promise<R> {
  const result = await query;
  if (!result.error || (options.repeatIsFine && result.error.code === "23505")) return result;
  console.error(`[save] ${what}: ${result.error.code ?? ""} ${result.error.message}`);
  throw new SaveFailed(what, result.error);
}

/**
 * A save that comes after the one that mattered: a counter, a note, a stamp.
 * Said as an error, it would have the person, or the job, do the finished
 * thing twice. Logged instead.
 */
export async function trySave<R extends { error: DbError | null }>(query: PromiseLike<R>, what: string): Promise<R> {
  const result = await query;
  if (result.error) console.error(`[save] ${what} (left): ${result.error.code ?? ""} ${result.error.message}`);
  return result;
}
