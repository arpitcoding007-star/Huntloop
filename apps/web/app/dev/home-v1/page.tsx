/**
 * The first home page, exactly as production serves it at `/`, on a route the
 * comparison (/dev/home-compare) may frame. `/` itself stays unframeable.
 *
 * Preview and local deployments only: the proxy answers 404 on production
 * (HIDDEN_IN_PRODUCTION). Never indexed.
 */
export { default } from "../../(marketing)/page";

export const metadata = { title: "Home v1 (preview)", robots: { index: false, follow: false } };

/* As `/`: the buttons depend on who is signed in. */
export const dynamic = "force-dynamic";
