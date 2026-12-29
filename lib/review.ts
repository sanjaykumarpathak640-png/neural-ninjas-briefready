import { analyze } from "./analyze";
import { brief, decisions, questions, questionsMessage } from "./derive";
import { PACKS, type ProjectType } from "./packs";

export const API_VERSION = "1";
export const MAX_CHARS = 5000;

/** One full review as plain JSON: used by the API and the MCP server. */
export function review(request: string, type?: ProjectType) {
  const a = analyze(request, new Date(), type);
  const qs = questions(a);
  const b = brief(a);
  return {
    version: API_VERSION,
    type: a.type,
    points: a.points.map((p) => ({ label: p.label, topic: p.topic, text: p.text, quote: p.quote.text, start: p.quote.start, end: p.quote.end, readings: p.readings ? { a: p.readings.a.title, b: p.readings.b.title } : undefined })),
    conflicts: a.conflicts.map((c) => ({ explain: c.explain, quotes: c.quotes.map((x) => x.text), question: c.question })),
    decisions: decisions(a.points, a.type).map((d) => ({ name: d.name, status: d.status })),
    brief: Object.fromEntries(b.fields.map((f) => [f.label, f.value])),
    checklist: b.checklist.map((c) => c.item),
    questions: qs.shown.map((q, i) => ({ n: i + 1, priority: q.priority, text: q.text })),
    message: questionsMessage(qs.shown),
  };
}

export const TYPES = PACKS.map((p) => p.id);
