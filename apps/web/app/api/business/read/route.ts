import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { readNextStep } from "../../../../lib/ai/business";
import { orgSlugSchema } from "../../../../lib/validation";

/**
 * The next step of understanding the customer's own business.
 *
 * A route rather than a Server Action because a step can take most of a
 * minute, and Next runs a page's actions one after another: every other
 * button on Home would wait for it. Membership, role, the monthly allowance
 * and the rate limit are all checked in `readNextStep` before anything is
 * read or spent.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const bodySchema = z.object({ org: orgSlugSchema, again: z.boolean().optional() }).strict();

export async function POST(request: NextRequest) {
  const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
  const deadline = Date.now() + (maxDuration - 3) * 1000;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ ok: false, error: "That request could not be read." }, 400);
  return reply(await readNextStep(parsed.data.org, { again: parsed.data.again, deadline }));
}
