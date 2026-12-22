import { z } from "zod";
import type { Point, Topic } from "./types";
import { MONTHS, VAGUE } from "./vocab";

export const TOPICS = ["project", "pages", "features", "contentWho", "contentWhen", "deadline", "look", "languages", "domain", "accounts", "revisions", "updates", "done", "budget", "other"] as const;

/** The shape we ask the AI to return. Zod checks the structure; checkAiPoints checks the facts. */
export const AiOutput = z.object({
  points: z.array(z.object({
    topic: z.enum(TOPICS).catch("other"),
    label: z.enum(["confirmed", "unclear"]),
    text: z.string().min(2).max(200),
    quote: z.string().max(400),
  })).max(40),
});
export type AiPoint = z.infer<typeof AiOutput>["points"][number];

export interface EvidenceLog {
  text: string;
  quote: string;
  result: "kept" | "downgraded" | "removed" | "duplicate";
  reason: string;
}

const STOP = new Set(["i", "a", "an", "the", "client", "builder", "website", "site", "page", "pages", "ai", "we", "our", "online", "not", "needed"]);
const norm = (s: string) => s.toLowerCase().replace(/[“”"']/g, "").replace(/\s+/g, " ").trim();
const mon = (s: string) => { const i = MONTHS.indexOf(s.slice(0, 3).toLowerCase()); return i >= 0 && /^[a-z]+$/i.test(s) && (s.length === 3 || s.length >= 4 && "january february march april may june july august september october november december sept".includes(s.toLowerCase())) ? MONTHS[i] : null; };

/** Numbers, months and names in the point text. Each must also be in the quote. */
export function details(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\d+/g)) out.push(m[0]);
  const words = text.split(/[\s,:;.()/]+/).filter(Boolean);
  words.forEach((w, i) => {
    const mm = mon(w);
    if (mm) out.push(mm);
    else if (i > 0 && /^[A-Z][a-z]/.test(w) && !STOP.has(w.toLowerCase())) out.push(w.toLowerCase());
  });
  return [...new Set(out)];
}

function findQuote(request: string, quote: string): { start: number; end: number } | null {
  if (!quote.trim()) return null;
  const i = request.indexOf(quote);
  if (i >= 0) return { start: i, end: i + quote.length };
  // Same words with different spacing, case or quote marks: map back to the original.
  const map: number[] = [];
  let flat = "";
  for (let k = 0; k < request.length; k++) {
    const ch = request[k];
    if (/[“”"']/.test(ch)) continue;
    if (/\s/.test(ch)) { if (flat.endsWith(" ")) continue; flat += " "; map.push(k); continue; }
    flat += ch.toLowerCase();
    map.push(k);
  }
  const nq = norm(quote);
  const j = flat.indexOf(nq);
  if (j < 0 || !nq) return null;
  return { start: map[j], end: map[j + nq.length - 1] + 1 };
}

/**
 * The evidence check. Three tests for every AI point:
 * 1. Is the quote real? Its words must appear in the request, or the point is removed.
 * 2. Are the details in the quote? Numbers, dates and names must be in it, or the point becomes Unclear.
 * 3. Is the wording firm? A quote resting on a vague word cannot be Confirmed.
 */
export function checkAiPoints(request: string, ai: AiPoint[], existing: Point[] = []): { kept: Point[]; log: EvidenceLog[] } {
  const kept: Point[] = [];
  const log: EvidenceLog[] = [];
  ai.forEach((p, i) => {
    const at = findQuote(request, p.quote);
    if (!at) { log.push({ text: p.text, quote: p.quote, result: "removed", reason: "The quote is not in the request." }); return; }
    const quote = { text: request.slice(at.start, at.end), start: at.start, end: at.end, source: "request" as const };
    let label = p.label;
    let reason: string | undefined;
    const qn = norm(quote.text);
    const qMonths = qn.split(/[^a-z]+/).map((w) => mon(w)).filter(Boolean);
    const missingDetail = details(p.text).find((d) => !(qn.includes(d) || qMonths.includes(d)));
    if (missingDetail && label === "confirmed") { label = "unclear"; reason = `“${missingDetail}” is not in the quote.`; }
    const vague = VAGUE.find((v) => new RegExp(v.re.source, "i").test(quote.text));
    if (!reason && vague && label === "confirmed") { label = "unclear"; reason = "The quote rests on a vague word."; }
    const dup = [...existing, ...kept].find((e) => e.topic === p.topic && e.quote.source === "request" && e.quote.start < at.end && at.start < e.quote.end);
    if (dup) { log.push({ text: p.text, quote: quote.text, result: "duplicate", reason: "Rules already found this." }); return; }
    log.push({ text: p.text, quote: quote.text, result: label === p.label ? "kept" : "downgraded", reason: reason ?? "Quote found; details match." });
    kept.push({ id: `ai${i}`, topic: p.topic as Topic, label, text: p.text, quote, origin: "ai", reason: reason ? `AI suggestion. ${reason}` : "AI suggestion", feature: p.topic === "features" ? p.text : undefined });
  });
  return { kept, log };
}
