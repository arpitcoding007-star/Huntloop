---
description: How outside assistants (Claude, ChatGPT, Cursor) connect to a workspace, what they may do, and where each rule is enforced.
---

# Connected assistants and the MCP server

> **Layer:** Developer · **Audience:** engineering, security

A person can connect their own assistant to a workspace and ask it what needs
attention, what Huntloop knows about a company, or to save a draft. It is off
in every workspace until an owner or admin turns it on under **Settings,
Connected assistants**. The server speaks MCP over Streamable HTTP at
`/api/mcp`.

## Where the rules live

The database enforces them; the web app translates. `0106_agent_access.sql`
holds the switch, the tool list, the limits and the log. The MCP route has no
service-role key and no session: it calls `agent_call(token, tool, args)` with
the public key, and the function decides everything from the token. A mistake
in the route therefore cannot widen what an assistant may do.

A token is opaque and stored only as a SHA-256 hash. It is not a Supabase
token, so it opens none of the other doors to the data.

| Rule | Value |
|---|---|
| Who it acts as | One person in one workspace. Leaving the workspace disconnects it |
| Access | `read`, or `read write`. A viewer, or a workspace set to read only, gets `read` |
| Access token | 1 hour |
| Refresh token | 30 days, replaced at each use. Using an old one disconnects the assistant |
| Sign-in code | 5 minutes, once. Using it twice disconnects the assistant |
| Limits, per person | 60 calls a minute, 2,000 a day, 60 writes an hour |
| Log | Tool, outcome and time for 90 days. Never the question or the answer |

## Tools

| Tool | Access |
|---|---|
| `needs_me`, `list_opportunities`, `get_opportunity`, `search_companies`, `get_company` | read |
| `draft_message`, `add_note`, `set_next_step` | write |

No tool sends or approves a message, spends money, deletes, or changes a
setting. Email addresses and phone numbers are never returned, and an address
inside other text is masked. A reply is reported as having arrived, with its
classification; its words are not passed on. A draft waits for a person in the
inbox and still goes through the send gate.

Left out on purpose: estimating a discovery run (the estimate itself calls paid
providers), moving a stage, and logging a call or meeting (both feed learning).

To add a tool, add it to `agent_tool_scope` and `agent_call` in a new migration
and to `apps/web/lib/agents/tools.ts`. `agents.test.ts` fails if the two lists
differ.

## Signing in

Huntloop is its own small OAuth 2.1 authorization server, with PKCE (S256 only)
and dynamic registration.

1. A call with no token gets a 401 naming `/.well-known/oauth-protected-resource`.
2. The assistant reads the server's details from `/.well-known/oauth-authorization-server`.
3. It registers at `/api/oauth/register`. Nothing is stored: the `client_id`
   is the name and return addresses themselves, checked again at every use.
4. The person opens `/connect`, signs in if needed (second step included),
   chooses the workspace and agrees.
5. The assistant exchanges the code at `/api/oauth/token`. It can end its own
   connection at `/api/oauth/revoke`.

An assistant chooses its own name, so the consent page says so and shows where
the answer goes. Return addresses are limited to `https`, a program on the same
computer, and a short list of desktop apps (`apps/web/lib/agents/oauth.ts`).

## Tests

| Suite | Covers |
|---|---|
| `packages/db/scripts/verify-migrations/agent-access-0106.ts` | Every rule above, in the database |
| `apps/web/lib/agents/agents.test.ts` | Return addresses, consent requests, the tool list, the protocol |
| `e2e-live/assistants.spec.ts` | The whole journey with the official MCP client and a real browser |

It has not yet been connected to the hosted claude.ai or ChatGPT apps, which
need a public address.
