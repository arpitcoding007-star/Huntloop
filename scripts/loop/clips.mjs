/**
 * Every clip Loop plays, at 12 fps on the 96 × 72 stage, and how they chain.
 *
 * A piece of work has three parts: a START clip played once (the tool comes
 * out), a LOOP played while the work is genuinely in flight (only the
 * repeating middle — never the setup or the ending again), and a FINISH that
 * depends on how it ended. Outcome clips never play on a timer: the player
 * reaches them only when the app reports the outcome.
 *
 * Sources: fishing, welcome, research, discover, process, verify and success
 * are the supplied sheet's own frames, split at points where the frames meet
 * (measured with scripts/loop/build.mjs --report). Everything else is drawn
 * here on the same figure.
 */
import { clone, get } from "./pixels.mjs";
import * as A from "./art96.mjs";

const { C, PROP } = A;
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export function buildClips(sheet) {
  const src = A.source(sheet);
  const F = (i) => src.frame(i);
  const sheetClip = (a, b) => range(a, b).map(F);
  const welcome = (i) => src.welcome(i);

  /** A new frame on the rest pose: scarf as in welcome frame t, then the edit. */
  const R = (t, edit = (g) => g) => edit(A.scarf(clone(src.rest), src, t));
  const many = (n, make) => Array.from({ length: n }, (_, t) => make(t));

  /* Where the raised hand's fingertips are in each welcome frame, for things held up (a flag, an envelope). */
  const tip = range(0, 47).map((i) => {
    const g = welcome(i);
    let best = null;
    for (let y = 20; y < 52; y++)
      for (let x = 56; x < 80; x++) {
        const c = get(g, x, y);
        if ((c === C.S || c === C.s) && (!best || y < best[1])) best = [x, y];
      }
    return best ?? [57, 46];
  });

  /** The welcome clip's sparkle marks, which belong only to a hello. */
  const unsparkle = (g) => {
    g.px = g.px.map((c) => (c === C.A ? null : c));
    return g;
  };

  const clips = {};
  const add = (name, frames, fps = 12) => (clips[name] = { frames, fps });

  /* ── Supplied clips ───────────────────────────────────────────── */

  add("fishCast", sheetClip(0, 27));
  add("fishWait", sheetClip(28, 43));
  add("fishDoze", sheetClip(604, 619));
  add("fishCatch", sheetClip(44, 95));
  add("fishGold", sheetClip(140, 191));
  add("fishEmpty", sheetClip(236, 287));
  add("fishError", sheetClip(332, 383));
  add("fishCancel", sheetClip(428, 479));
  add("fishBoot", sheetClip(524, 575));
  add("fishWake", sheetClip(620, 671));

  add("welcome", sheetClip(672, 719));
  add("welcomeRaise", sheetClip(672, 680));
  add("welcomeWave", sheetClip(681, 708));
  add("welcomeLower", sheetClip(709, 719));

  add("researchStart", sheetClip(720, 744));
  add("researchLoop", sheetClip(745, 753));
  add("researchFinish", sheetClip(754, 767));

  add("discoverStart", sheetClip(768, 792));
  add("discoverLoop", sheetClip(793, 801));
  add("discoverFinish", sheetClip(802, 815));

  add("processStart", sheetClip(816, 826));
  add("processLoop", sheetClip(827, 838));
  add("processFinish", sheetClip(839, 863));

  add("verifyStart", sheetClip(864, 872));
  add("verifyLoop", sheetClip(873, 882));
  /* The check is drawn here — only after the app confirms. */
  add("verifyDone", sheetClip(883, 911));
  add("verifyFinish", sheetClip(864, 872).reverse());

  add("success", sheetClip(912, 959));
  add(
    "achievement",
    sheetClip(912, 959).map((g, t) => (t >= 8 && t < 40 ? A.confetti(g, t - 8, 18) : g)),
  );

  /* ── Rest ─────────────────────────────────────────────────────── */

  add(
    "idle",
    many(48, (t) =>
      R(t, (g) => {
        if (t === 20 || t === 21) A.blink(g);
        else if (t >= 26 && t <= 29) A.look(g, -1);
        else if (t >= 40 && t <= 43) A.look(g, 1);
        if ((t >= 8 && t < 16) || (t >= 32 && t < 40)) A.breathe(g);
        return g;
      }),
    ),
  );

  /* ── Walking: weight shift, alternate steps with the arm opposite, brake ── */

  const stride = (t, g) => {
    const p = t % 8;
    if (p === 0 || p === 1) A.swing(A.lift(g, "left", p === 0 ? 1 : 2, 1), -1);
    if (p === 4 || p === 5) A.swing(A.lift(g, "right", p === 4 ? 1 : 2, 1), 1);
    if (p === 1 || p === 5) A.breathe(g);
    return g;
  };
  add("walkStart", many(3, (t) => R(t, (g) => (t > 0 ? A.lift(g, "left", 1, 0) : g))));
  add("walkLoop", many(8, (t) => R(t + 3, (g) => stride(t, g))));
  add("walkStop", many(4, (t) => R(t + 11, (g) => (t < 2 ? A.lift(g, "right", 1, 0) : g))));

  /* ── Goodbye: turn, wave (happy), lower, walk out of frame ── */
  add("goodbye", [
    ...range(0, 36).map((i) => A.mouth(A.blink(welcome(i), { happy: i > 4 }), "smile")),
    ...range(37, 47).map(welcome),
    ...many(16, (t) => A.slide(R(t, (g) => stride(t, g)), t * 4 + 2)),
  ]);

  /* ── Thinking: look up, hand to the head and scratch, lower and refocus ── */
  const thoughtful = (g, q) => {
    unsparkle(g);
    A.look(g, 0, -1);
    A.mouth(g, "flat");
    if (q !== null) A.draw(g, PROP.question, 62, 10 + q);
    return g;
  };
  add("thinkStart", range(0, 8).map((i) => thoughtful(welcome(i), i >= 5 ? (i === 5 ? 2 : 0) : null)));
  add(
    "thinkLoop",
    many(16, (t) => {
      const i = [8, 9, 8, 7][Math.floor(t / 2) % 4];
      const g = thoughtful(welcome(i), t >= 8 && t < 12 ? 1 : 0);
      return t === 13 ? A.blink(g) : g;
    }),
  );
  add("thinkFinish", range(38, 47).map((i, t) => (t < 3 ? thoughtful(welcome(i), null) : welcome(i))));

  /* ── Matching: compare two cards, line them up; the bulb only when there is a match ── */
  const cards = (g, t, shiftB) => {
    A.look(g, 1, 1);
    A.hold(g, PROP.card, 0, 0);
    A.draw(g, PROP.cardB, 61 + shiftB, 42);
    return g;
  };
  add(
    "matchStart",
    many(6, (t) =>
      R(t, (g) => {
        A.hold(g, PROP.card, 0, 6 - t);
        if (t >= 3) A.draw(g, PROP.cardB, 70 - (t - 3) * 3, 42);
        return A.look(g, 1, 1);
      }),
    ),
  );
  add("matchLoop", many(16, (t) => R(t + 6, (g) => cards(g, t, [2, 1, 0, 1][Math.floor(t / 4)]))));
  add(
    "matchDone",
    many(18, (t) =>
      R(t + 22, (g) => {
        if (t < 6) cards(g, t, 0);
        else A.hold(g, PROP.card, 0, Math.min(6, t - 6));
        A.draw(g, t < 4 ? PROP.bulbOff : PROP.bulbOn, 46, 8);
        if (t >= 4 && t % 4 < 2) A.draw(g, PROP.rays, 46, 9);
        if (t >= 4) A.mouth(g, "smile");
        /* The nod. */
        if (t === 8 || t === 9) A.shift(g, 30, 8, 36, 34, 0, 1);
        return g;
      }),
    ),
  );
  add("matchFinish", many(6, (t) => R(t + 22, (g) => A.hold(g, PROP.card, 0, t + 1))));

  /* ── Website scanning: a browser panel unfolds, its sections are read and scrolled, it folds away ── */
  const panel = (g, cols, scroll, line) => {
    A.look(g, 1);
    A.browser(g, 62, 30, cols, scroll);
    if (line !== null && cols >= 13) A.fill(g, 63, 32 + line, 11, 1, C.d);
    return g;
  };
  add("scanStart", many(7, (t) => R(t, (g) => panel(g, 2 + t * 2, 0, null))));
  add("scanLoop", many(28, (t) => R(t + 7, (g) => panel(g, 13, Math.floor(t / 4) % 7, t % 7))));
  add("scanFinish", many(7, (t) => R(t + 35, (g) => (t < 6 ? panel(g, 13 - t * 2, 0, null) : g))));

  /* ── Finding contacts: the address book opens, pages turn; a found record lifts out ── */
  const book = (g, open, turn) => {
    A.look(g, 1, 1);
    if (!open) return A.hold(g, PROP.book, 0, 0);
    return A.hold(g, turn ? PROP.bookTurn : PROP.bookOpen, 0, 0);
  };
  add(
    "contactsStart",
    many(8, (t) => R(t, (g) => (t < 3 ? A.hold(g, PROP.book, 0, 6 - t * 2) : book(g, t >= 5, false)))),
  );
  add("contactsLoop", many(16, (t) => R(t + 8, (g) => book(g, true, t % 8 >= 4 && t % 8 < 6))));
  add(
    "contactsDone",
    many(16, (t) =>
      R(t + 24, (g) => {
        book(g, t < 12, false);
        if (t >= 2 && t < 12) {
          A.draw(g, PROP.card, 62, 34 - Math.min(6, t - 2));
          if (t >= 7) A.draw(g, PROP.mark, 68, 28);
          A.mouth(g, "smile");
        }
        if (t >= 12) A.hold(g, PROP.book, 0, (t - 12) * 2);
        return g;
      }),
    ),
  );
  add("contactsFinish", many(6, (t) => R(t + 24, (g) => (t < 2 ? book(g, true, false) : A.hold(g, PROP.book, 0, (t - 1) * 2)))));

  /* ── Email check: pick up the envelope, turn it over; stamp it only when verified ── */
  const env = (g, back, dy = 0) => {
    A.look(g, 1, 1);
    return A.hold(g, back ? PROP.envelopeBack : PROP.envelope, 0, dy);
  };
  add("emailStart", many(5, (t) => R(t, (g) => env(g, false, 8 - t * 2))));
  add("emailLoop", many(16, (t) => R(t + 5, (g) => env(g, t % 8 >= 4, t % 8 === 4 ? 1 : 0))));
  add(
    "emailDone",
    many(14, (t) =>
      R(t + 21, (g) => {
        env(g, false);
        if (t < 5) A.draw(g, PROP.stamp, 59, 30 + t * 2);
        if (t >= 4) A.draw(g, PROP.mark, 60, 44);
        if (t >= 5) A.mouth(g, "smile");
        return g;
      }),
    ),
  );
  add("emailFinish", many(6, (t) => R(t + 21, (g) => (t < 5 ? env(g, false, t * 2) : g))));

  /* ── CRM: open the folder, the record goes in only once saved, close it ── */
  const folder = (g, open) => {
    A.look(g, 1, 1);
    return A.hold(g, open ? PROP.folderOpen : PROP.folder, 0, 0);
  };
  add("crmStart", many(6, (t) => R(t, (g) => (t < 3 ? A.hold(g, PROP.folder, 0, 6 - t * 2) : folder(g, true)))));
  add(
    "crmLoop",
    many(12, (t) =>
      R(t + 6, (g) => {
        folder(g, true);
        return A.draw(g, PROP.card, 57, 34 + (t % 6 < 3 ? 0 : 1));
      }),
    ),
  );
  add(
    "crmDone",
    many(12, (t) =>
      R(t + 18, (g) => {
        folder(g, t < 5);
        if (t < 5) A.draw(g, PROP.card, 57, 35 + t * 2, { under: false });
        if (t >= 6) A.draw(g, PROP.mark, 63, 42);
        if (t >= 5) A.mouth(g, "smile");
        return g;
      }),
    ),
  );
  add("crmFinish", many(6, (t) => R(t + 18, (g) => (t < 3 ? folder(g, false) : A.hold(g, PROP.folder, 0, (t - 2) * 2)))));

  /* ── Outreach: fold the message, seal it; launch only when it has been sent ── */
  const envAt = (g, i, rows = PROP.envelope) => {
    const [x, y] = tip[i];
    return A.draw(g, rows, x - 2, y - rows.length);
  };
  add(
    "outreachStart",
    many(8, (t) =>
      R(t, (g) => {
        A.look(g, 1, 1);
        if (t < 3) return A.hold(g, PROP.paper, 0, 0);
        if (t < 6) return A.hold(g, PROP.envelopeOpen, 0, 0);
        return A.hold(g, PROP.envelope, 0, 0);
      }),
    ),
  );
  add("outreachLoop", many(12, (t) => R(t + 8, (g) => A.hold(A.look(g, 1, 1), PROP.envelope, 0, t % 12 < 6 ? 0 : -1))));
  add("outreachDone", [
    ...range(0, 8).map((i) => envAt(welcome(i), i)),
    ...many(6, (t) => {
      const g = welcome(9);
      A.draw(g, PROP.envelope, 62 + t * 5, 24 - t * 4);
      if (t > 0) A.draw(g, PROP.dots, 56 + t * 5, 30 - t * 4);
      return g;
    }),
    ...range(37, 47).map(welcome),
  ]);
  add("outreachFinish", many(5, (t) => R(t + 20, (g) => (t < 4 ? A.hold(g, PROP.envelope, 0, t * 2) : g))));

  /* ── Loading: check the watch, tap a foot and look about, refocus ── */
  const watch = (g) => {
    A.look(g, 1, 1);
    return A.draw(g, PROP.watch, 54, 46);
  };
  add("loadStart", many(6, (t) => (t < 4 ? A.look(welcome(t + 1), 1, 1) : watch(R(t)))));
  add(
    "loadLoop",
    many(24, (t) =>
      R(t + 6, (g) => {
        if (t % 4 < 2) A.lift(g, "right", 1, 0);
        if (t >= 8 && t < 12) A.look(g, -1);
        else if (t >= 16 && t < 20) A.look(g, 1);
        else if (t === 22) A.blink(g);
        return g;
      }),
    ),
  );
  add("loadFinish", many(4, (t) => (t < 2 ? watch(R(t + 30)) : R(t + 30))));

  /* ── Error: stop, notice, recoil, react, reset ── */
  add(
    "error",
    many(30, (t) => {
      const g = R(t, (f) => {
        if (t >= 3 && t < 24) A.mouth(f, "worry");
        if (t >= 3 && t < 18) A.draw(f, PROP.exclaim, 61, 14 - (t < 5 ? t - 5 : 0));
        if (t >= 6 && t < 24) A.draw(f, PROP.drop, 57, 26 + Math.min(5, Math.floor((t - 6) / 3)));
        if (t >= 8 && t < 11) A.look(f, -1);
        if (t >= 24) A.mouth(f, "flat");
        return f;
      });
      return t >= 4 && t < 9 ? A.slide(g, -1) : g;
    }),
  );

  /* ── No results: look both ways, empty hands and a shrug, back to neutral ── */
  const shrug = (g) => {
    A.hunch(A.mouth(A.blink(g), "flat"));
    A.draw(g, [".kk.", "kSSk", "kSSk"], 61, 40);
    A.draw(g, [".kk.", "kSSk", "kSSk"], 25, 40);
    return g;
  };
  add(
    "noResults",
    many(28, (t) =>
      R(t, (g) => {
        if (t < 5) return A.look(g, -1);
        if (t < 10) return A.look(g, 1);
        if (t < 24) return shrug(g);
        return t < 26 ? A.mouth(g, "flat") : g;
      }),
    ),
  );

  /* ── Inactive: yawn, doze (breathing, z's), wake with a stretch ── */
  const asleep = (g, t) => {
    A.mouth(A.blink(g), "o");
    if (t % 16 >= 8) A.breathe(g);
    [0, 5, 10].forEach((d, i) => {
      const age = (t + 16 - d) % 16;
      if (age < 12) A.draw(g, i === 0 ? PROP.zs : PROP.z, 60 + Math.floor(age / 3), 24 - age);
    });
    return g;
  };
  add("sleepStart", many(12, (t) => R(t, (g) => (t < 8 ? A.mouth(A.blink(g), "yawn") : A.mouth(A.blink(g), "o")))));
  add("sleepLoop", many(16, (t) => R(t + 12, (g) => asleep(g, t))));
  add("sleepWake", [
    ...many(3, (t) => R(t, (g) => (t < 2 ? A.blink(g) : g))),
    ...range(0, 9).map((i) => A.mouth(A.blink(welcome(i), { happy: true }), "yawn")),
    ...range(39, 47).map(welcome),
  ]);

  /* ── Notification: notice, raise and wave a flag, fold it away ── */
  const flagAt = (g, i, waving) => {
    const [x, y] = tip[i];
    A.fill(g, x, y - 9, 1, 9, C.k);
    return A.draw(g, waving ? PROP.flagWave : PROP.flag, x + 1, y - 9);
  };
  add("notification", [
    ...many(4, (t) => R(t, (g) => A.look(g, 1, -1))),
    ...range(0, 8).map((i) => flagAt(welcome(i), i, false)),
    ...range(9, 36).map((i, t) => flagAt(welcome(i), i, Math.floor(t / 3) % 2 === 1)),
    ...range(37, 40).map((i) => flagAt(welcome(i), i, false)),
    ...range(41, 47).map(welcome),
  ]);

  return clips;
}

/**
 * How clips chain. An activity is START once, LOOP while pending, then the
 * finish for its outcome. `done`, `empty`, `queued` and `error` fall back to
 * `finish` (the tool put away) and then the reaction named in REACTION.
 * `cancel` always reverses the start: no catch, no celebration.
 */
export const CHOREOGRAPHY = {
  searching: {
    start: "fishCast",
    loop: "fishWait",
    doze: "fishDoze",
    wake: "fishWake",
    done: "fishCatch",
    gold: "fishGold",
    empty: "fishEmpty",
    error: "fishError",
    cancel: "fishCancel",
    rejected: "fishBoot",
    finish: "fishCancel",
  },
  discovering: { start: "discoverStart", loop: "discoverLoop", finish: "discoverFinish" },
  researching: { start: "researchStart", loop: "researchLoop", finish: "researchFinish" },
  processing: { start: "processStart", loop: "processLoop", finish: "processFinish" },
  websiteScanning: { start: "scanStart", loop: "scanLoop", finish: "scanFinish" },
  findingContacts: { start: "contactsStart", loop: "contactsLoop", done: "contactsDone", finish: "contactsFinish" },
  verifying: { start: "verifyStart", loop: "verifyLoop", done: "verifyDone", finish: "verifyFinish" },
  emailVerification: { start: "emailStart", loop: "emailLoop", done: "emailDone", finish: "emailFinish" },
  matching: { start: "matchStart", loop: "matchLoop", done: "matchDone", finish: "matchFinish" },
  addingToCrm: { start: "crmStart", loop: "crmLoop", done: "crmDone", finish: "crmFinish" },
  outreach: { start: "outreachStart", loop: "outreachLoop", done: "outreachDone", finish: "outreachFinish" },
  thinking: { start: "thinkStart", loop: "thinkLoop", finish: "thinkFinish" },
  loading: { start: "loadStart", loop: "loadLoop", finish: "loadFinish" },
  walking: { start: "walkStart", loop: "walkLoop", finish: "walkStop" },
  inactive: { start: "sleepStart", loop: "sleepLoop", finish: "sleepWake" },
};

/** What plays after an activity's finish, by outcome (only when the activity has no clip of its own for it). */
export const REACTION = { empty: "noResults", error: "error", queued: "notification" };
