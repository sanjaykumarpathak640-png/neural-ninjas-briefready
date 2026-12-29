/**
 * BriefReady MCP server (stdio). Lets AI assistants run the same review as the website.
 * Run: npx tsx mcp/server.ts
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { MAX_CHARS, review } from "../lib/review";

const server = new McpServer({ name: "briefready", version: "1.0.0" });
const input = {
  request: z.string().min(1).max(MAX_CHARS).describe("The client's project request, exactly as they wrote it"),
  type: z.enum(["website", "app", "logo", "video", "event"]).optional().describe("Project type; found from the text when left out"),
};

server.tool("review_request", "Review a client project request. Returns confirmed and unclear points with exact quotes, conflicts, the decisions still missing, a draft brief and a checklist. Never invents details.", input, async ({ request, type }) => ({
  content: [{ type: "text", text: JSON.stringify(review(request, type), null, 2) }],
}));

server.tool("client_questions", "Get the ordered questions to send to the client, as a ready-to-send message.", input, async ({ request, type }) => ({
  content: [{ type: "text", text: review(request, type).message }],
}));

server.connect(new StdioServerTransport()).catch((e) => { console.error(e); process.exit(1); });
