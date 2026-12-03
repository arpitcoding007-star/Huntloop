"use client";

import { useEffect, useRef } from "react";

/**
 * Cloudflare Turnstile, the bot check on the sign-in and sign-up forms
 * (pass 23, A11). Renders nothing unless `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is
 * set, so a deployment without it behaves exactly as before.
 *
 * Inside a <form>, Turnstile adds a hidden `cf-turnstile-response` field;
 * `sendMagicLink` passes it to Supabase as the captcha token, and Supabase
 * checks it with the secret set under Authentication → Attack Protection.
 * The key and that switch go together: a site key without the dashboard
 * setting checks nothing, and the dashboard setting without a site key
 * refuses every sign-in. See SETUP.md, Step 5.
 *
 * A token works once. The forms pass the server's latest answer as
 * `resetKey`; each new answer resets the widget to a fresh challenge.
 */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileApi {
  render(el: HTMLElement, options: { sitekey: string; size?: string; theme?: string }): string;
  remove(id: string): void;
  reset(id: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loading: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile missing")));
    script.onerror = () => {
      loading = null;
      reject(new Error("turnstile did not load"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export function Turnstile({ resetKey }: { resetKey?: unknown }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const first = useRef(true);

  /* A new answer from the server: the token it was sent is spent. */
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
  }, [resetKey]);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !box.current) return;
    let id: string | null = null;
    let gone = false;
    loadTurnstile()
      .then((api) => {
        if (gone || !box.current) return;
        id = api.render(box.current, { sitekey: TURNSTILE_SITE_KEY, size: "flexible", theme: "auto" });
        widget.current = id;
      })
      .catch(() => {
        /* Blocked or offline: the server then answers with the captcha
           message, which is the right thing for the person to read. */
      });
    return () => {
      gone = true;
      if (id && window.turnstile) window.turnstile.remove(id);
      widget.current = null;
    };
  }, []);
  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={box} className="min-h-[65px]" />;
}
