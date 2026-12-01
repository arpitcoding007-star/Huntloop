// Tiny constructors so chapter files read like an outline.
// E(id, title, status, needs, fields): status L B P X N F C, or K for a business concept.
// needs: A AI key · E engine schedule · D data providers · M mailbox · K encryption key · R email sender · X Exchange switch.
// fields: w what · l plain words · y why · p problem · u who/when · h how · x example · s status note · c [ids] · where (screen or code).
export const E = (id, title, st, n, o) => ({ t: "e", id, title, st, n, ...o });
export const H = (id, title, sub) => ({ t: "h", id, title, sub });
export const P = (html) => ({ t: "p", html });
export const LEDE = (html) => ({ t: "lede", html });
export const NOTE = (html) => ({ t: "note", html });
export const ASIDE = (html) => ({ t: "aside", html });
export const UL = (items) => ({ t: "ul", items });
export const T = (head, rows, w, o = {}) => ({ t: "table", head, rows, w, ...o });
export const FIG = (id, title, svg, caption) => ({ t: "fig", id, title, svg, caption });
export const SCEN = (id, title, who, steps, moral) => ({ t: "scen", id, title, who, steps, moral });
export const RAW = (html) => ({ t: "raw", html });
// SHOT(id, title, name, caption, height mm, {x, y, w, real}): a product screen from brochure/shots (light), cropped like the Product Overview.
export const SHOT = (id, title, name, caption, ht = 60, o = {}) => FIG(id, title, `<div class="crop" style="height:${ht}mm"><img src="../brochure/shots/s-${name}-light.png" style="width:${o.w ?? 138}%;left:${o.x ?? -35}%;top:${o.y ?? -12}mm" alt=""></div>`, caption + (o.real ? "" : " Fictional companies and illustrative data."));
