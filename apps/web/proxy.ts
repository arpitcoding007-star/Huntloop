import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { isBuyerHost, SELLER_PAGES } from "./lib/buyer-host";
import { siteUrl } from "./lib/site-url";
import { buildCsp, createNonce } from "./lib/csp";
import { isProtectedRoute, workspaceSlug } from "./lib/protected-routes";
import { needsSecondStep, SECOND_STEP_PATH } from "./lib/two-step";
import { hasSessionCookie } from "./lib/sign-out";

/** Mirrors `LAST_ORG_COOKIE` in lib/data/destination.ts, which is server-only. */
const LAST_ORG_COOKIE = "huntloop.org";
import {
  isProductionDeployment,
  probeSchema,
  supabaseEnv,
  type SchemaState,
} from "./lib/schema";

/**
 * Session refresh, route guard, and the per-request CSP nonce.
 *
 * ── The file name ────────────────────────────────────────────────────────
 *
 * This was `middleware.ts` until the Next 16 upgrade, which deprecated that
 * convention in favour of `proxy.ts` and warns on every build until you move.
 * Renamed by hand rather than by codemod, because the codemod also rewrites
 * the comments and this file's comments are the reason it is readable. The
 * matcher config and the semantics are unchanged; only the file name and the
 * exported function name are different.
 *
 * Three jobs, in this order:
 *
 *   1. Refresh the Supabase session. Server Components cannot set cookies, so
 *      if this doesn't do it, tokens expire mid-session and the user is
 *      silently logged out on a page navigation.
 *   2. Bounce anonymous visitors off `/[org]/*`.
 *   3. Mint a CSP nonce and put it on both the request and the response. It
 *      has to be here because it must be per-request, and this is the only
 *      place that runs before the document is rendered. See lib/csp.ts.
 *
 * The guard here is a *convenience*, not the security boundary. The boundary
 * is Row Level Security in Postgres (plan D2) — middleware can be bypassed by
 * a bug, a matcher mistake, or a direct API call, and RLS cannot. Anything
 * that relies on this file alone to keep tenants apart is wrong.
 *
 * When Supabase is unconfigured the app runs on fixtures, and this passes
 * everything through — otherwise the demo mode would be unreachable. The
 * exception is the production deployment, which answers 503 instead of
 * showing fixtures at the real domain (see SERVED_WHILE_NOT_READY).
 */

/**
 * Route groups are a Next.js folder convention, not URL segments.
 *
 * `/api/csp-report` is public of necessity: a browser sends a violation report
 * on its own initiative, often for a visitor who has no session and sometimes
 * for a page that failed before any session could be read. Behind the guard it
 * would be answered with a 307 to /login, and the report stream — the entire
 * point of shipping the policy report-only first — would be silently empty.
 * The endpoint is written for that exposure; see the route file.
 *
 * Listed as the exact path rather than `/api`, so a future authenticated API
 * route does not inherit this by accident.
 */
const PUBLIC_PREFIXES = [
  "/login",
  "/signup",
  "/auth",
  "/kitchen-sink",
  "/api/csp-report",
  /* Both halves of unsubscribe. The person following that link is a prospect
     with no account, and requiring one in order to stop being emailed is not
     something this product may do. RFC 8058 aside, a redirect to /login is a
     dead unsubscribe, and a dead unsubscribe is a spam report. */
  "/unsubscribe",
  "/api/unsubscribe",
  /* The daily digest's own off switch. A signed token is its authority, and
     the person clicking it from their mail app may not be signed in. */
  "/api/notifications/unsubscribe",
  /* The Exchange emails' off switch (0064): the same reasoning, its own token. */
  "/api/notifications/exchange-unsubscribe",
  /* The top of the funnel. A visitor who has typed their domain into the
     landing page has not signed in yet by construction — bouncing them to
     /login here would put the sign-up wall back in front of the value, which
     is precisely what the domain-first funnel exists to move. */
  "/discover",
  /* The use-case pages. Marketing content, submitted in the sitemap, and
     therefore reached by people and crawlers with no session — a guard here
     would answer every one of them with a 307 to /login and make the pages
     invisible to exactly the audience they were written for. */
  "/for",
  "/compare",
  /* The legal pages. Every outreach footer, the sign-up form and the
     landing page link to them, and the people following those links are by
     definition not signed in: a privacy policy behind a login is, for them,
     no privacy policy at all. They were missing from this list, so on a
     migrated deployment all three answered a 307 to /login. */
  "/privacy",
  "/terms",
  "/acceptable-use",
  /* The rest of the legal set (lib/legal.ts LEGAL_PAGES): the DPA, the
     sub-processor list, cookies, AI, security and data requests. Read by
     procurement teams and by people who are not users, so for the same reason. */
  "/legal",
  /* The public changelog: release notes for anyone, signed in or not. */
  "/changelog",
  /* A company taking itself out of the shared record. The page says "no
     account needed" and was missing here, so from its release until 23 Dec
     2026 everybody it was written for was answered "not found". */
  "/remove",
  /* Generated images, which have no file extension and so are not excluded
     by the matcher below. Scrapers fetching the Open Graph card are never
     signed in; before this, every shared link previewed as a login redirect. */
  "/opengraph-image",
  "/apple-icon",
  /* The install manifest, fetched by the browser before anyone signs in. */
  "/manifest.webmanifest",
  /* Machine callers that authenticate themselves. The job tick is called by a
     scheduler with `Authorization: Bearer $CRON_SECRET` and the Inngest route
     checks an HMAC signature — neither carries a session, so behind the guard
     both were answered with a 307 to /login and the engine never ran, on
     every configured deployment, whatever the scheduler was. Each route
     refuses unauthenticated callers itself (404 / 401), which is where that
     check belongs. */
  "/api/jobs/tick",
  "/api/inngest",
  /* Outside assistants (0106). Each carries its own proof, a bearer token, a
     one-time code or nothing but public facts, and none has a session; behind
     the guard they were a redirect no assistant can follow. The consent page
     itself, /connect, is not here: it needs the person signed in. */
  "/api/mcp",
  "/api/oauth/register",
  "/api/oauth/token",
  "/api/oauth/revoke",
  "/.well-known/oauth-protected-resource",
  "/.well-known/oauth-authorization-server",
  /* Booleans about configuration, never values. See the route. */
  "/api/health",
  /* The development-only jump into the workspace. Public here so a signed-out
     developer gets the route's own redirect to /login rather than a 404; the
     route answers 404 itself outside `next dev`, and HIDDEN_IN_PRODUCTION
     blocks it on the real domain. The exact path, not `/dev`, which is a
     legal workspace slug. */
  "/dev/onboarded",
];

/**
 * What a *production* deployment may serve while its database is not ready.
 *
 * Everything else answers 503. Before this, production with no Supabase
 * variables — or with a half-migrated schema — ran the demo: fixture
 * companies, a fake workspace, no login, at the real domain. A visitor could
 * not tell it from the product, and a customer who had signed up the day
 * before would find their data "gone". Previews and local builds keep the
 * demo; production says it is unavailable, which is true.
 *
 * `/` stays up because the landing page is static and renders without a
 * database. The machine routes stay up so a health check and the scheduler
 * report the real failure instead of a maintenance page.
 */
const SERVED_WHILE_NOT_READY = [
  "/changelog",
  "/privacy",
  "/terms",
  "/acceptable-use",
  "/legal",
  "/for",
  "/compare",
  /* Email carries the message, not the database. */
  "/contact",
  /* The free plan's seeded limits stand in when the database cannot answer. */
  "/pricing",
  "/opengraph-image",
  "/apple-icon",
  "/api/csp-report",
  "/api/health",
  "/api/jobs/tick",
  "/api/inngest",
];

/**
 * Public pages matched exactly: an older workspace may have the same name, and
 * its screens (`/find/dashboard`) must still ask for a sign-in.
 */
const PUBLIC_EXACT = ["/find", "/contact", "/pricing"];

/** Development-only pages. They are fixtures by design and have no place on the real domain. */
const HIDDEN_IN_PRODUCTION = ["/kitchen-sink", "/dev/onboarded"];

function matches(path: string, prefixes: string[]): boolean {
  return prefixes.some((p) => path === p || path.startsWith(`${p}/`));
}

/**
 * Cached answer to "have the migrations been applied?".
 *
 * The guard exists to protect real tenant data. Before the schema is applied
 * there is no tenant data — every screen is fixtures — so demanding a login to
 * view a demo is friction with nothing behind it. Once the tables exist the
 * guard turns itself on.
 *
 * `complete` is cached per worker for good — it only ever changes forward.
 * The other two are re-probed every 30 seconds, so applying the migrations
 * takes effect without a redeploy. See lib/schema.ts for the three states.
 */
let schemaState: { value: SchemaState; at: number } | null = null;
const RETRY_MS = 30_000;

async function currentSchema(url: string, key: string): Promise<SchemaState> {
  if (
    schemaState &&
    (schemaState.value === "complete" || Date.now() - schemaState.at < RETRY_MS)
  ) {
    return schemaState.value;
  }
  try {
    const value = await probeSchema(url, key);
    schemaState = { value, at: Date.now() };
    return value;
  } catch {
    // Network trouble is not evidence of a missing schema. Fail closed: keep
    // the guard on rather than opening the app because a probe timed out.
    // Not cached, so the next request asks again.
    return "complete";
  }
}

/**
 * The page a production deployment serves instead of the demo. Plain HTML,
 * no framework, because the thing it reports is that the app cannot run.
 */
function unavailable(reason: string): NextResponse {
  const body =
    `<!doctype html><html lang="en"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<meta name="robots" content="noindex"><title>Huntloop is unavailable</title>` +
    `<style>body{font:16px/1.6 system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1rem;color:#1f2937}` +
    `@media(prefers-color-scheme:dark){body{background:#0b0d12;color:#e5e7eb}}</style></head>` +
    `<body><h1>Huntloop is temporarily unavailable</h1>` +
    `<p>We're finishing setting this deployment up. Please try again shortly.</p>` +
    `<p><a href="/">Back to the home page</a></p></body></html>`;
  return new NextResponse(body, {
    status: 503,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "retry-after": "300",
      // For whoever is debugging it. Names the missing piece, never a value.
      "x-huntloop-unavailable": reason,
    },
  });
}

/**
 * Per-request CSP plumbing.
 *
 * The nonce goes on the **request** headers as well as the response, because
 * that is how Next learns it: it reads the incoming
 * `Content-Security-Policy` header, finds the nonce, and stamps it onto the
 * inline bootstrap scripts it injects. Setting it only on the response would
 * produce a policy that blocks the framework's own scripts — which is exactly
 * the silent half-broken page that made SEC-03 a task of its own.
 *
 * Applied to every branch below, including the demo-mode early returns. A
 * security header that is present only on the fully-configured path is a
 * header that is absent from every preview deployment.
 */
function withCsp(request: NextRequest, nonce: string) {
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);

  const { header, policy } = buildCsp(nonce);
  // Next looks for the enforcing name specifically when deciding whether to
  // nonce its scripts, so it is always set on the *request* — the response is
  // where report-only versus enforcing is decided.
  headers.set("Content-Security-Policy", policy);

  return { requestHeaders: headers, responseHeader: header, policy };
}

/** Copies the policy onto whatever response the guard produced. */
function sealCsp<T extends NextResponse>(
  response: T,
  responseHeader: string,
  policy: string,
): T {
  response.headers.set(responseHeader, policy);
  response.headers.set(
    "Reporting-Endpoints",
    'csp-endpoint="/api/csp-report"',
  );
  return response;
}

export async function proxy(request: NextRequest) {
  const nonce = createNonce();
  const { requestHeaders, responseHeader, policy } = withCsp(request, nonce);
  /* The buyer domain (DN-73): the same app, with /find as its home page and
     the seller site's own pages left to the main domain. */
  const onBuyerHost = isBuyerHost(request.headers.get("host"));
  if (onBuyerHost && matches(request.nextUrl.pathname, SELLER_PAGES)) {
    return sealCsp(NextResponse.redirect(new URL(request.nextUrl.pathname, siteUrl())), responseHeader, policy);
  }
  const buyerHome = onBuyerHost && request.nextUrl.pathname === "/";
  const proceed = () => {
    if (!buyerHome) return NextResponse.next({ request: { headers: requestHeaders } });
    const find = request.nextUrl.clone();
    find.pathname = "/find";
    return NextResponse.rewrite(find, { request: { headers: requestHeaders } });
  };

  const pass = () =>
    sealCsp(
      proceed(),
      responseHeader,
      policy,
    );

  const path = request.nextUrl.pathname;
  const production = isProductionDeployment();

  if (production && matches(path, HIDDEN_IN_PRODUCTION)) {
    return sealCsp(new NextResponse("Not found", { status: 404 }), responseHeader, policy);
  }

  /* The home page, to someone with no session: the same for every such visitor,
     served whatever state the database is in. Asking it anyway held the first
     visitor after a quiet spell on a cold function and a cold database. */
  const mayHaveSession = hasSessionCookie(request.cookies.getAll().map((c) => c.name));
  if (path === "/" && !onBuyerHost && !mayHaveSession) return pass();

  /* Production refuses to run the demo. Everywhere else the two branches
     below are the demo mode they always were. */
  const notReady = (reason: string) =>
    production && path !== "/" && !matches(path, SERVED_WHILE_NOT_READY)
      ? sealCsp(unavailable(reason), responseHeader, policy)
      : pass();

  const env = supabaseEnv();

  // Not configured → demo mode. Guarding here would lock everyone out of an
  // app that has no way to log in yet.
  if (!env) return notReady("supabase-not-configured");
  const { url, key } = env;

  // Configured but not migrated → also demo mode.
  const schema = await currentSchema(url, key);
  if (schema === "none") return notReady("schema-not-applied");

  // Half-migrated. Outside production this stays live with the guard on, as
  // before — a developer mid-migration wants to see which screens break.
  // In production it is an outage with a name, not a product with holes.
  if (schema === "partial" && production) return notReady("migrations-pending");

  let response = proceed();

  const supabase = createServerClient(url, key, {
    /* HttpOnly, as `sessionCookieOptions()` in packages/db/src/server.ts
       (pass 23, A12): a refresh here rewrites the cookies, and must not
       write them back readable. */
    /* SEC-008: Secure on an https:// site, as in @huntloop/db server.ts. */
    cookieOptions: { httpOnly: true, sameSite: "lax", path: "/", secure: siteUrl().protocol === "https:" },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (all: { name: string; value: string; options?: CookieOptions }[]) => {
        for (const { name, value } of all) request.cookies.set(name, value);
        // Rebuilt with the same request headers: dropping them here would
        // lose the nonce for exactly the requests that refresh a session,
        // which is most of them.
        response = proceed();
        for (const { name, value, options } of all) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // getUser(), not getSession(): getSession reads the cookie without verifying
  // it against the auth server, so a forged cookie would satisfy it. This is
  // the one call in the file that must not be "optimised" into the cheaper one.
  /* Only asked when there is a session cookie to verify (pass 23, A18). With
     none, the answer is "nobody" and the round trip bought nothing but
     latency for every anonymous page view. */
  const user = mayHaveSession
    ? (await supabase.auth.getUser()).data.user
    : null;

  const isPublic = matches(path, PUBLIC_PREFIXES) || PUBLIC_EXACT.includes(path);

  if (!user && !isPublic && path !== "/") {
    /* A URL that is no page at all gets the not-found page, not a sign-in
       wall in front of a 404. Rewritten to a path no route serves, so Next
       renders `app/not-found.tsx` with a real 404 status — and the requested
       path itself is never rendered for an anonymous visitor. */
    if (!isProtectedRoute(path)) {
      const missing = request.nextUrl.clone();
      missing.pathname = "/__not-found";
      missing.search = "";
      return sealCsp(
        NextResponse.rewrite(missing, { request: { headers: requestHeaders }, status: 404 }),
        responseHeader,
        policy,
      );
    }

    const login = request.nextUrl.clone();
    /*
     * An invitee is sent to *sign up*, not to sign in.
     *
     * They were invited by email address and, in the common case, have no
     * account at all. `/login` sends a magic link with `shouldCreateUser:
     * false`, so it refuses for exactly the person the link was written for —
     * and refuses with the deliberately vague enumeration-safe message, which
     * makes it unexplainable. `/signup` creates the account if it is needed
     * and signs in the address if it is not.
     */
    login.pathname = path.startsWith("/invite/") ? "/signup" : "/login";
    // Send them back where they were headed after signing in — but only the
    // path, never the full URL, so this cannot be turned into an open redirect.
    // `lib/safe-next.ts` is the other half, where the value is consumed.
    /* FLOW-003: the query too (`?url=…&run=1`), still path-relative;
       `safeNextPath` validates the whole value on the way back. */
    /* Only in `next`: left on the address too, the page the person was after
       could set the sign-in page’s own parameters. */
    login.search = "";
    login.searchParams.set("next", path + request.nextUrl.search);
    return sealCsp(NextResponse.redirect(login), responseHeader, policy);
  }

  /*
   * Two-step sign-in (ML-2). A person who has turned on an authenticator app
   * and has only followed the email link holds a first-step (`aal1`)
   * session; until they enter a code, every page that needs a session sends
   * them to the second-step page, and back here afterwards.
   *
   * The factors come from `getUser()` above, which asked the auth server, so
   * a factor added in another browser counts at once. The level comes from
   * the access token that same call verified; `getSession()` only reads it
   * from the cookie, which is why it is used for the token and nothing else.
   *
   * Public paths (sign-out, the second-step page itself, unsubscribe) and the
   * landing page stay open: the first two must, and the rest need no session.
   * Like everything in this file this is the convenience layer; the database
   * half is ML-2b.
   */
  if (user && !isPublic && path !== "/") {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (needsSecondStep(user.factors, session?.access_token)) {
      const verify = request.nextUrl.clone();
      verify.pathname = SECOND_STEP_PATH;
      verify.search = "";
      verify.searchParams.set("next", path + request.nextUrl.search);
      const redirect = NextResponse.redirect(verify);
      /* Keep any refreshed session cookies the guard just wrote. */
      for (const c of response.cookies.getAll()) redirect.cookies.set(c);
      return sealCsp(redirect, responseHeader, policy);
    }
  }

  /* Remember the workspace a signed-in user is working in, so the next sign-in
     skips the picker (M-03). Set here because this is the one place that sees
     every workspace navigation and may write cookies; the org layout is a
     Server Component and cannot. The value is a pointer, not a grant —
     `resolveDestination` re-checks membership before honouring it. */
  const workspace = user ? workspaceSlug(path) : null;
  if (workspace && request.cookies.get(LAST_ORG_COOKIE)?.value !== workspace) {
    response.cookies.set(LAST_ORG_COOKIE, workspace, {
      httpOnly: true,
      sameSite: "lax",
      secure: production,
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  return sealCsp(response, responseHeader, policy);
}

export const config = {
  matcher: [
    /*
     * Everything except static assets and image files. Written as an exclusion
     * because the alternative — listing protected routes — fails open: a new
     * route added later would be unguarded by default, and nobody would notice
     * until it mattered.
     *
     * `robots.txt` and `sitemap.xml` are excluded explicitly. They are routes
     * (app/robots.ts, app/sitemap.ts), not files, so without this they fall
     * through to the guard below and a crawler is answered with a 307 to
     * /login — which makes a robots policy that nothing can read. They are
     * safe to exclude because neither is generated from a session: see the
     * files themselves, which list only public paths.
     *
     * `llms.txt` and `.well-known/security.txt` are excluded for the same
     * reason (ML-18, ML-8): routes read by machines with no session, built
     * from public facts only (`lib/machine-readable.ts`).
     */
    "/((?!_next/static|_next/image|favicon.ico|robots\\.txt|humans\\.txt|llms\\.txt|\\.well-known/security\\.txt|sitemap\\.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
