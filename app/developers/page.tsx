"use client";

import { useState } from "react";
import { review } from "@/lib/review";
import { SAMPLES } from "@/lib/samples";

const EXAMPLE = SAMPLES[0].text;

export default function Developers() {
  const [text, setText] = useState(EXAMPLE);
  const [out, setOut] = useState("");
  const [note, setNote] = useState("");
  const origin = typeof window === "undefined" ? "https://briefready-neural-ninjas.netlify.app" : window.location.origin;

  async function callApi() {
    setNote("Calling the API…");
    try {
      const r = await fetch("/api/v1/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ request: text }) });
      if (!r.ok) throw new Error(String(r.status));
      setOut(JSON.stringify(await r.json(), null, 2));
      setNote("Answer from the live API.");
    } catch {
      setOut(JSON.stringify(review(text), null, 2));
      setNote("This demo site is static, so this is the same review code run in your browser.");
    }
  }

  return (
    <main className="wrap dev">
      <p><a href="/">Back to BriefReady</a></p>
      <h1>BriefReady API and MCP server</h1>
      <p className="intro">Run the same review from your own tools. You get the points with exact quotes, conflicts, the decisions still missing, a draft brief, a checklist and the ordered client questions as JSON. Nothing is stored.</p>

      <h2>Try it</h2>
      <label className="sr" htmlFor="t">Request</label>
      <textarea id="t" rows={4} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="row"><button className="primary" onClick={callApi}>Send to the API</button><span className="small">{note}</span></div>
      {out && <pre>{out}</pre>}

      {process.env.NEXT_PUBLIC_STATIC_EXPORT === "1" && (
        <p className="small"><b>Note:</b> this demo site is a static build, so “Try it” runs the same review code in your browser. The HTTP API runs wherever the full Next.js app is deployed, or locally: <code>npm run dev</code>, then send requests to <code>http://localhost:3000/api/v1/review</code>. The MCP server runs locally from the repository.</p>
      )}

      <h2>HTTP API</h2>
      <p><code>POST {origin}/api/v1/review</code> with JSON. <code>type</code> is optional: website, app, logo, video or event. Requests can be up to 5,000 characters.</p>
      <pre>{`curl -X POST ${origin}/api/v1/review \\
  -H "Content-Type: application/json" \\
  -d '{"request": "Need a logo for my cafe, 3 options, PNG and SVG"}'`}</pre>
      <p className="small">Answer fields: version, type, points, conflicts, decisions, brief, checklist, questions, message.</p>

      <h2>MCP server for AI assistants</h2>
      <p>The repository has an MCP server with two tools: <code>review_request</code> and <code>client_questions</code>. Clone the repository, run <code>npm install</code>, then add this to your MCP client settings:</p>
      <pre>{`{
  "mcpServers": {
    "briefready": {
      "command": "npx",
      "args": ["tsx", "mcp/server.ts"],
      "cwd": "/path/to/neural-ninjas-briefready"
    }
  }
}`}</pre>
      <p className="small">Both use the same rules and quote checks as the website.</p>
    </main>
  );
}
