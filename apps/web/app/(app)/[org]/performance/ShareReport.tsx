"use client";

import { useState } from "react";
import { Download, FileText, Link2, Share, type LucideIcon } from "lucide-react";
import { Button, Modal } from "@huntloop/ui";

/** "Share this report": the figure in view, and the ways it can leave the screen. */
export function ShareReport({ org, period, reportHref, figure, label, text, exports }: { org: string; period: string; reportHref: string; figure: string; label: string; text: string; exports: { label: string; href: string }[] }) {
  const [open, setOpen] = useState(false);
  /* On a phone the sheet is the three common ways; the other spreadsheets are a press away. */
  const [every, showEvery] = useState(false);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const copy = () =>
    void Promise.resolve(navigator.clipboard?.writeText(new URL(reportHref, window.location.href).href) ?? Promise.reject(new Error("no clipboard"))).then(
      () => setCopied("yes"),
      () => setCopied("no"),
    );
  return (
    <>
      <Button icon={Share} onClick={() => setOpen(true)}>
        Share
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Share this report" closeLabel="Close" size="sm">
        <div className="c-card flex flex-col items-center gap-2 text-center max-lg:hidden">
          <p className="c-sm c-sec font-semibold">{period}</p>
          <p className="c-big">{figure}</p>
          <p className="c-body c-sec">
            {label} {text}
          </p>
        </div>
        <div className="c-list">
          <button type="button" className="c-li hl-focusable" onClick={copy}>
            <Row icon={Link2}>{copied === "yes" ? "Link copied" : "Copy link"}</Row>
          </button>
          <a href={reportHref} target="_blank" rel="noopener" className="c-li hl-focusable">
            <Row icon={FileText}>Save as PDF</Row>
          </a>
          {exports.map((e, i) => (
            <a key={e.href} href={e.href} className={`c-li hl-focusable ${i > 0 && !every ? "max-lg:hidden" : ""}`}>
              <Row icon={Download}>{e.label}</Row>
            </a>
          ))}
          {exports.length > 1 && !every && (
            <button type="button" className="c-li hl-focusable text-brand-text lg:hidden" onClick={() => showEvery(true)}>
              {exports.length - 1} more spreadsheets
            </button>
          )}
        </div>
        <p className="c-gf !pt-0" role="status">
          {copied === "no" ? "Your browser would not copy it. Open the PDF page and copy its address." : `People need to be in ${org} to open the link.`}
        </p>
      </Modal>
    </>
  );
}

function Row({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <>
      <Icon aria-hidden className="size-5 shrink-0 text-brand-text" strokeWidth={1.9} />
      <span>{children}</span>
    </>
  );
}
