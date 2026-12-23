"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button, Field, FormMessage, Input, Select, Textarea } from "@huntloop/ui";
import { CONTACT_MESSAGE_MAX, CONTACT_TOPICS } from "../../../lib/contact-topics";
import { sendContactMessage, type ContactState } from "./actions";

/** Three fields. What was typed stays until the message has really gone. */
export function ContactForm() {
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<string>(CONTACT_TOPICS[0].value);
  const [message, setMessage] = useState("");
  const [extra, setExtra] = useState("");
  const [state, setState] = useState<ContactState | null>(null);
  const [pending, start] = useTransition();
  const done = useRef<HTMLHeadingElement>(null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  /* The form is gone, and the focus with it: put it on what replaced it. */
  useEffect(() => {
    if (state?.ok) done.current?.focus();
  }, [state]);

  if (state?.ok) {
    return (
      <section aria-labelledby="contact-sent">
        <h2 id="contact-sent" ref={done} tabIndex={-1} className="text-title-sm leading-8 font-semibold text-fg outline-none">
          Your message is on its way
        </h2>
        <p className="mt-2 text-body leading-prose text-fg-secondary">
          The answer will come to <span className="break-all text-fg">{state.email}</span>.
        </p>
        <Button
          look="site"
          variant="secondary"
          className="mt-5"
          onClick={() => {
            setMessage("");
            setState(null);
          }}
        >
          Write another
        </Button>
      </section>
    );
  }

  return (
    <form
      className="space-y-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          try {
            setState(await sendContactMessage({ email, topic, message, extra }));
          } catch {
            /* No answer at all: offline, or a new version was released meanwhile. */
            setState({ ok: false, error: "We couldn't confirm your message was sent. It is still here; check your connection and try again." });
          }
        });
      }}
    >
      <Field label="Your email" hint="Only used to answer you." error={errors?.email} required>
        {(p) => <Input {...p} type="email" autoComplete="email" inputMode="email" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} />}
      </Field>
      <Field label="What is it about?" error={errors?.topic}>
        {(p) => (
          <Select {...p} value={topic} onChange={(e) => setTopic(e.target.value)}>
            {CONTACT_TOPICS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Your message" hint="Please leave out passwords and card numbers." error={errors?.message} required>
        {(p) => <Textarea {...p} rows={7} value={message} maxLength={CONTACT_MESSAGE_MAX} onChange={(e) => setMessage(e.target.value)} />}
      </Field>
      {/* Off the screen, out of the tab order and hidden from screen readers. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Leave this empty
          <input tabIndex={-1} name="hl-extra" autoComplete="off" value={extra} onChange={(e) => setExtra(e.target.value)} />
        </label>
      </div>
      <FormMessage result={state} />
      <Button look="site" type="submit" variant="primary" size="lg" disabled={pending}>
        {pending ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}
