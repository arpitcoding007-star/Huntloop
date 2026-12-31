import Link from "next/link";
import { QuestionCard } from "../QuestionCard";
import { getQuestionFor } from "../../../../lib/data/questions";
import { notFound } from "next/navigation";
import { isAiConfigured } from "@huntloop/ai";
import {
  getAssistantHistory,
  getAssistantVisibility,
  getUsualQuestions,
  listAssistantConversations,
} from "../../../../lib/data/assistant";
import { canSpend, canWrite, currentViewer } from "../../../../lib/data/membership";
import { listProducts } from "../../../../lib/data/product";
import { getDb } from "../../../../lib/data/source";
import { DemoFigures } from "../DemoFigures";
import { AssistantChat } from "./AssistantChat";
import { WhatItCanSee } from "./WhatItCanSee";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { ChevronLeft, SquarePen } from "lucide-react";
import { Button } from "@huntloop/ui";
import { LoopArt } from "../../../_components/loop/LoopArt";
import { sinceFor } from "../../../../lib/needs-you/headline";

/**
 * Ask Huntloop — the workspace assistant. COMMAND.md §9.5, §16.3-G (P4).
 *
 * Answers questions about this workspace from its own records, cites every
 * record it rests on, and offers actions that only happen when pressed.
 * Several saved conversations per person (0045), each optionally focused on
 * one product — one assistant, not one per product (§16.6).
 *
 * `?c={id}` opens a conversation, `?c=new` starts one; with neither, the most
 * recent opens. An id that is not one of yours opens nothing rather than
 * erroring: the list beside it is what you can reach.
 */
export default async function AssistantPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ c?: string; q?: string }>;
}) {
  const [{ org }, { c, q }] = await Promise.all([params, searchParams]);
  /* The command bar's "Ask Huntloop" (PLAN.md §5.4) fills the question in;
     the person still presses Send, so nothing spends from the palette. */
  const initialQuestion = c === "new" && typeof q === "string" ? q.slice(0, 500) : "";
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const { data: conversations, source } = await listAssistantConversations(org);
  const selected = c === "new" ? null : (conversations.find((x) => x.id === c) ?? (c ? null : conversations[0]) ?? null);

  const [{ data: history }, questionKey, usual, visibility, { data: products }] = await Promise.all([
    getAssistantHistory(org, selected?.id ?? null),
    getQuestionFor(org, "assistant"),
    getUsualQuestions(org),
    getAssistantVisibility(org),
    listProducts(org),
  ]);
  const db = await getDb();
  const userId = db ? ((await db.auth.getUser()).data.user?.id ?? null) : null;
  const now = new Date();
  /* A focus is worth offering only when there is more than one thing to focus on. */
  const focusable = source === "live" && products.length > 1 ? products.map((p) => ({ id: p.id, name: p.name })) : [];

  return (
    <div className="c-split" data-open={Boolean(c)}>
      <section className="c-pane" aria-label="Your conversations">
        <h1 className="c-t1 px-3 pb-1">Conversations</h1>
        <p className="c-sm c-sec px-3 pb-3.5">Answers from your workspace only</p>
        <div className="px-1.5 pb-3">
          <Button icon={SquarePen} href={`/${org}/assistant?c=new`} linkComponent={Link}>
            New chat
          </Button>
        </div>
        <nav aria-label="Your conversations" className="c-plain">
          {conversations.map((x) => (
            <Link key={x.id} href={`/${org}/assistant?c=${x.id}`} aria-current={selected?.id === x.id ? "page" : undefined} className="c-li hl-focusable">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{x.title}</span>
                <span className="c-sm c-sec block truncate">{[x.productName, x.lastMessageAt ? (sinceFor(x.lastMessageAt, now) ?? "Just now") : "No answers yet"].filter(Boolean).join(", ")}</span>
              </span>
            </Link>
          ))}
          {conversations.length === 0 && <p className="c-body c-sec px-3 py-2">Your first question starts one.</p>}
        </nav>
        <div className="px-3 pt-6">
          <WhatItCanSee org={org} visibility={visibility} focus={selected?.productName ?? null} />
        </div>
      </section>

      <section aria-label={selected?.title ?? "New chat"} className="c-pane2 !flex !flex-col max-lg:[.c-split[data-open=false]_&]:!hidden !overflow-hidden !pt-20 !pb-3 max-lg:h-[100dvh] max-lg:!px-0 max-lg:!pt-3">
        <div className="flex min-h-0 w-full flex-1 flex-col">
          <Link href={`/${org}/assistant`} className="hl-focusable ml-2 inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-control pr-3 pl-1.5 text-ui font-semibold text-brand-text lg:hidden">
            <ChevronLeft aria-hidden className="size-[22px]" strokeWidth={2.2} />
            Conversations
          </Link>
          {source !== "live" && (
            <div className="px-[18px] pb-3">
              <DemoFigures what="There is no workspace data to answer from on this deployment." />
            </div>
          )}
          {history.length > 0 && <QuestionCard org={org} questionKey={questionKey} />}
          <AssistantChat
            /* A new mount per conversation, so switching never shows one
               conversation's turns under another's title. */
            key={selected?.id ?? "new"}
            org={org}
            conversationId={selected?.id ?? null}
            title={selected?.title ?? null}
            focus={selected?.productName ?? null}
            products={selected ? [] : focusable}
            history={history}
            usual={usual}
            userId={userId}
            canAsk={canSpend(viewer) && source === "live"}
            canWrite={canWrite(viewer)}
            aiConfigured={isAiConfigured()}
            initialQuestion={initialQuestion}
            hero={
              <div className="flex flex-1 flex-col items-center justify-center gap-2.5 text-center">
                <LoopArt size={112} />
                <h2 className="c-t2">What would help?</h2>
                <p className="c-body c-sec max-w-[38ch]">Ask about your pipeline, your results or what to do next. Every answer shows what it rests on, and says when your records don’t cover it.</p>
              </div>
            }
          />
        </div>
      </section>
    </div>
  );
}

export const metadata = routeMetadata("assistant");
