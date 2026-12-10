import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { AgentSession, CallResult } from "./access";
import { AGENT_INSTRUCTIONS, AGENT_TOOLS, withLinks } from "./tools";
import { origin } from "./oauth";

/**
 * One MCP request, answered.
 *
 * Stateless: a server per request, no session id and no stream, because every
 * tool is one question and one answer, and a serverless instance cannot keep
 * a stream's other half. `call` is passed in so the protocol can be tested
 * without a database.
 */
export async function handleMcp(
  request: Request,
  session: AgentSession,
  version: string,
  call: (tool: string, args: Record<string, unknown>) => Promise<CallResult>,
): Promise<Response> {
  const server = new McpServer(
    { name: "huntloop", title: `Huntloop: ${session.workspaceName}`, version },
    { instructions: AGENT_INSTRUCTIONS },
  );
  for (const tool of AGENT_TOOLS) {
    // A read-only connection is not shown what it would be refused.
    if (tool.writes && !session.canWrite) continue;
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.input,
        annotations: {
          readOnlyHint: !tool.writes,
          destructiveHint: false,
          idempotentHint: !tool.writes,
          openWorldHint: false,
        },
      },
      async (args: Record<string, unknown>) => {
        const result = await call(tool.name, args ?? {});
        if (!result.ok) return { isError: true, content: [{ type: "text" as const, text: result.message }] };
        const data = withLinks(result.data, `${origin()}/${result.workspace}`);
        return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
      },
    );
  }

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    maxRequestBodySize: 64 * 1024,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
}
