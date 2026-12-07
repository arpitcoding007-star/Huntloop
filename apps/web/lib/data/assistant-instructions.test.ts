import { describe, expect, it, vi } from "vitest";
import type { TenantClient } from "@huntloop/db";

vi.mock("./membership", () => ({ canAdmin: () => false, currentViewer: async () => null }));
vi.mock("./org", () => ({ currentUserId: async () => "me", requireOrgId: async () => "org-1" }));

const { instructionLines, readInstructions } = await import("./assistant-instructions");

function fakeDb(result: { data: unknown; error: unknown }) {
  const calls: { method: string; args: unknown[] }[] = [];
  const chain: Record<string, unknown> = {};
  for (const m of ["from", "select", "eq", "or"]) {
    chain[m] = (...args: unknown[]) => {
      calls.push({ method: m, args });
      return m === "or" ? Promise.resolve(result) : chain;
    };
  }
  return { db: chain as unknown as TenantClient, calls };
}

describe("readInstructions", () => {
  it("separates the person's own instruction from the workspace's", async () => {
    const { db, calls } = fakeDb({
      data: [
        { user_id: null, body: "Use UK spelling." },
        { user_id: "me", body: "Answer in bullet points." },
      ],
      error: null,
    });
    await expect(readInstructions(db, "org-1", "me")).resolves.toEqual({
      mine: "Answer in bullet points.",
      workspace: "Use UK spelling.",
    });
    expect(calls.find((c) => c.method === "or")?.args[0]).toBe("user_id.is.null,user_id.eq.me");
  });

  it("answers with none when the read fails, so the assistant still answers", async () => {
    const { db } = fakeDb({ data: null, error: { message: "relation does not exist" } });
    await expect(readInstructions(db, "org-1", "me")).resolves.toEqual({ mine: "", workspace: "" });
  });
});

describe("instructionLines", () => {
  it("puts the person's own first, so it wins a conflict", () => {
    expect(instructionLines({ mine: " Mine ", workspace: "Team" })).toEqual(["Mine", "Team"]);
  });

  it("drops empty instructions", () => {
    expect(instructionLines({ mine: "", workspace: "  " })).toEqual([]);
  });
});
