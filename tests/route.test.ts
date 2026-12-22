import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/review/route";

const call = (request: string) => POST(new Request("http://x/api/review", { method: "POST", body: JSON.stringify({ request }) }));

describe("AI route", () => {
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.GEMINI_API_KEY; });
  it("says so when no key is set", async () => {
    expect((await call("hi")).status).toBe(503);
  });
  it("hides contacts and runs the evidence check on the AI answer", async () => {
    process.env.GEMINI_API_KEY = "test";
    let sent = "";
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => {
      sent = String(init.body);
      const points = [
        { topic: "features", label: "confirmed", text: "Contact form", quote: "a contact form" },
        { topic: "features", label: "confirmed", text: "Blog", quote: "a blog" },
      ];
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ points }) }] } }] }));
    }));
    const r = await call("Need a site with a contact form. Call me on 98765 43210 or a@b.com");
    const j = await r.json();
    expect(sent).not.toContain("98765");
    expect(sent).not.toContain("a@b.com");
    expect(j.points).toHaveLength(1);
    expect(j.log[1].result).toBe("removed");
  });
});
