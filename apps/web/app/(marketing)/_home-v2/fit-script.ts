/**
 * Sizes the hero and the loop to the screen before they are first painted.
 *
 * CatchHero and LoopFlow each zoom their picture to the room the screen
 * leaves, in an effect, so only once the page's scripts have loaded. Until
 * then the server's full-size drawing stood there: the page shrank by 125px
 * under the visitor, and a menu link pressed early landed in the wrong place.
 *
 * The same sums as their effects, which take over from here. `design` and
 * `least` must match CatchHero's DESIGN_W, DESIGN_H and floor, and LoopFlow's
 * DESIGN_W, H and floor; e2e/home.spec.ts checks nothing moves.
 */
interface Fit {
  frame: string;
  box: string;
  target: string;
  design: [number, number];
  least: number;
  /** The smallest screen the picture is zoomed on. */
  from: number;
  /** Whether the drawing is also widened to fill the frame at that zoom. */
  widen: boolean;
}

export const HERO_FIT: Fit = { frame: ".ch > .f", box: ".ch-fit", target: ".ch-stage", design: [1180, 410], least: 0.6, from: 1024, widen: true };
export const LOOP_FIT: Fit = { frame: ".lh > .f", box: ".lh-flow", target: ".lh-zoom", design: [1248, 400], least: 0.5, from: 0, widen: false };

export function fitScript(fit: Fit): string {
  return `(function(o){try{var f=document.querySelector(o.frame),b=document.querySelector(o.box),t=document.querySelector(o.target);if(!f||!b||!t||innerWidth<o.from)return;var w=b.clientWidth;if(!w)return;var c=getComputedStyle(f),g=parseFloat(c.rowGap)||0,r=parseFloat(c.paddingTop)+parseFloat(c.paddingBottom),k=f.children,i;for(i=0;i<k.length;i++)if(!k[i].contains(b)&&k[i].tagName!=="SCRIPT")r+=k[i].offsetHeight+g;var z=Math.floor(Math.max(o.least,Math.min(1,w/o.design[0],(innerHeight-56-r)/o.design[1]))*1000)/1000;t.style.zoom=z;if(o.widen)t.style.width=Math.floor(w/z)+"px"}catch(e){}})(${JSON.stringify(fit)})`;
}
