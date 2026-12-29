import type { Analysis, DecisionKey, Point, Question, Quote, Topic } from "./types";
import { allMatches, clauses, findDates, niceDate } from "./text";
import { CONTENT_WORDS, FEATURES, NEG_RE, PAGE_WORDS } from "./vocab";

export type ReplyKind = "answer" | "change" | "new" | "none";

export interface ReplyItem {
  id: string;
  kind: ReplyKind;
  text: string;
  quote: Quote;
  apply?: (a: Analysis) => Analysis;
}

const clone = (a: Analysis): Analysis => ({ ...a, points: a.points.map((p) => ({ ...p, readings: p.readings ? { ...p.readings } : undefined })), conflicts: a.conflicts.map((c) => ({ ...c })) });
let n = 0;
const rid = () => `r${++n}`;
const cid = () => `cp${Date.now().toString(36)}${++n}`;

function clientPoint(topic: Topic, text: string, quote: Quote, extra: Partial<Point> = {}): Point {
  return { id: cid(), topic, label: "confirmed", text, quote, origin: "client", ...extra };
}

const READING_HINTS: { test: RegExp; a: RegExp; b: RegExp }[] = [
  { test: /simple|basic|minimal|sada|saada|friendly|easy|aasan/i, a: /\b(?:few|kam)\s+features|\bjust (?:the )?pages|\bonly (?:the )?pages|\bvisitors\b/i, b: /\b(?:staff|we|hum|khud|ourselves|team)\b.{0,25}\b(?:update|edit|change)|\badmin\b|\bediting\b/i },
  { test: /asap|urgent|jaldi|quickly|soon|immediately|earliest|right away/i, a: /\b(?:everything|sab kuch|all at once|ek saath|together)\b/i, b: /\b(?:pages? (?:can )?(?:go )?first|baad me|baad mein|later|phase|second step|follow)\b/i },
  { test: /modern|latest|trendy|stylish|sleek|cool|new|attractive|beautiful|catch|premium|classy|sundar|acc?ha|achh?a|professional/i, a: /\b(?:ready[- ]?made|template|theme|simple design)\b/i, b: /\b(?:custom|own design|unique design|made for us|alag design|animation)\b/i },
];

/**
 * Change Check: sort each sentence of a client's reply into an answer,
 * a change to something agreed, or new work. Nothing is applied until the user says so.
 */
export function checkReply(a: Analysis, asked: Question[], reply: string): ReplyItem[] {
  const items: ReplyItem[] = [];
  const pts = a.points;
  const rq = (s: number, e: number): Quote => ({ text: reply.slice(s, e), start: s, end: e, source: "reply" });

  for (const c of clauses(reply)) {
    const before = items.length;
    const quote = rq(c.start, c.end);
    const s = c.text;

    // 1. Numbered answers: “2: b”, “2 ka answer b”, “Q3 - yes”
    const num = /^(?:q(?:uestion)?\s*)?(\d{1,2})\s*(?:ka\s+(?:answer|jawab|ans)\s*(?:hai\s*)?|[:.)\-–]|\s*=|\s+is\b)\s*(.*)$/i.exec(s);
    if (num && asked[+num[1] - 1]) {
      const qn = asked[+num[1] - 1];
      const rest = num[2].trim();
      const restQ = rq(c.end - rest.length, c.end);
      const ab = /^\(?([ab])\)?(?:\b|$)|\boption\s+([ab])\b/i.exec(rest);
      if (qn.about.kind === "reading") {
        const pid = qn.about.pointId;
        const p = pts.find((x) => x.id === pid);
        if (p && ab) {
          const ch = (ab[1] ?? ab[2]).toLowerCase() as "a" | "b";
          items.push({ id: rid(), kind: "answer", text: `Answers question ${num[1]}: “${p.quote.text}” means ${p.readings![ch].title.toLowerCase()}`, quote, apply: (x) => choose(x, pid, ch, quote) });
        } else if (p && rest) {
          items.push({ id: rid(), kind: "answer", text: `Answers question ${num[1]} in the client’s own words`, quote: restQ, apply: (x) => resolveWith(x, pid, clientPoint(p.topic, `Client explained “${p.quote.text}”: ${rest}`, restQ)) });
        }
      } else if (qn.about.kind === "decision" && rest) {
        const key = qn.about.key, topic = qn.about.topic as Topic;
        items.push({ id: rid(), kind: "answer", text: `Answers question ${num[1]}: ${decisionText(key, rest)}`, quote: restQ, apply: (x) => addPoint(x, clientPoint(topic, decisionText(key, rest), restQ, topic.startsWith("pk:") ? { feature: rest } : {})) });
      } else if (qn.about.kind === "conflict" && rest) {
        const cidv = qn.about.id;
        items.push({ id: rid(), kind: "answer", text: `Settles a conflict: ${rest}`, quote: restQ, apply: (x) => { const y = clone(x); const cf = y.conflicts.find((k) => k.id === cidv); if (cf) cf.resolved = true; y.points.push(clientPoint("other", `Client: ${rest}`, restQ)); return y; } });
      } else if (qn.about.kind === "point" && rest) {
        const pid = qn.about.pointId;
        const yes = /^(?:yes|haan|ha|ji|sure|needed|zaroori)\b/i.test(rest);
        items.push({ id: rid(), kind: "answer", text: `Answers question ${num[1]}: ${rest}`, quote: restQ, apply: (x) => resolveWith(x, pid, clientPoint(pts.find((p) => p.id === pid)?.topic ?? "other", yes ? (pts.find((p) => p.id === pid)?.feature ?? `Confirmed: ${rest}`) : `Client: ${rest}`, restQ, yes ? { feature: pts.find((p) => p.id === pid)?.feature } : {})) });
      }
      if (items.length > before) continue;
    }

    // 2. Choices for open Two Readings, without a number
    for (const p of pts.filter((x) => x.readings && !x.readings.chosen && !x.resolvedBy)) {
      const h = READING_HINTS.find((r) => r.test.test(p.quote.text));
      if (!h) continue;
      const ch = h.b.test(s) ? "b" : h.a.test(s) ? "a" : null;
      if (ch) items.push({ id: rid(), kind: "answer", text: `Answers “${p.quote.text}”: ${p.readings![ch].title.toLowerCase()}`, quote, apply: (x) => choose(x, p.id, ch, quote) });
    }

    // 3. Renames and removals of agreed items
    const ren = /\b(.+?)\s+ka\s+naam\s+(.+?)\s+kar\s*(?:do|dijiye|dena)\b|\brename\s+(?:the\s+)?(.+?)\s+(?:page\s+)?to\s+(.+)$/i.exec(s);
    if (ren) {
      const from = (ren[1] ?? ren[3]).trim(), to = (ren[2] ?? ren[4]).trim().replace(/[.!]$/, "");
      const page = PAGE_WORDS.find(([re]) => re.test(from));
      if (page) items.push({ id: rid(), kind: "change", text: `Changes an agreed page: ${page[1]} becomes ${cap(to)}`, quote, apply: (x) => { const y = clone(x); for (const p of y.points) if (p.pages) p.pages = p.pages.map((g) => (g === page[1] ? cap(to) : g)); y.points.push(clientPoint("pages", `Renamed ${page[1]} to ${cap(to)}`, quote)); return y; } });
    }
    if (/\b(?:remove|drop|no need (?:for|of)?|don'?t need|nahi chahiye|hata do|hatao|skip)\b/i.test(s)) {
      for (const [re, name] of PAGE_WORDS) if (re.test(s) && pts.some((p) => p.pages?.includes(name))) items.push({ id: rid(), kind: "change", text: `Removes an agreed page: ${name}`, quote, apply: (x) => { const y = clone(x); for (const p of y.points) if (p.pages) p.pages = p.pages.filter((g) => g !== name); return y; } });
      for (const p of pts.filter((x) => x.feature && !x.excluded)) if (s.toLowerCase().includes(p.feature!.toLowerCase().split(" ").slice(-1)[0])) items.push({ id: rid(), kind: "change", text: `Removes an agreed feature: ${p.feature}`, quote, apply: (x) => ({ ...clone(x), points: x.points.map((k) => (k.id === p.id ? { ...k, excluded: true, text: `Not needed: ${p.feature!.toLowerCase()}`, feature: undefined } : k)) }) });
    }

    // 4. New work: features and pages not in the brief
    const negated = NEG_RE.test(s);
    if (!negated) {
      for (const f of FEATURES) {
        for (const m of allMatches(f.re, s)) {
          const name = typeof f.name === "string" ? f.name : f.name(m[0]);
          if (name === "Map with location" && !/location|address|reach|directions?/i.test(s)) continue;
          if (pts.some((p) => p.feature === name && !p.excluded)) { items.push({ id: rid(), kind: "none", text: `${name} is already in the brief`, quote }); continue; }
          if (items.some((i) => i.text.endsWith(name))) continue;
          items.push({ id: rid(), kind: "new", text: `New work, not in the first request: ${name}`, quote, apply: (x) => addPoint(x, clientPoint("features", name, quote, { feature: name, addedLater: true })) });
        }
      }
      const addPage = /\badd\b.{0,20}\bpage\b|\bpage\b.{0,15}\b(?:bhi|add)\b/i.test(s);
      if (addPage) for (const [re, name] of PAGE_WORDS) if (re.test(s) && !pts.some((p) => p.pages?.includes(name))) items.push({ id: rid(), kind: "new", text: `New work, not in the first request: ${name} page`, quote, apply: (x) => addPoint(x, clientPoint("pages", `Added ${name} page`, quote, { pages: [name], addedLater: true })) });
    }

    // 5. Answers to open decisions, found by topic
    const status = (k: DecisionKey) => pts.some((p) => p.topic === k && (p.label === "confirmed" || p.readings?.chosen));
    const dates = findDates(s);
    if (/\b(domain|hosting)\b/i.test(s)) {
      const t = /\b(have|has|already|bought|own|hai|le liya|hamare paas|apna)\b/i.test(s) ? "Client already has domain or hosting" : /\byou\b|\baap\b/i.test(s) ? "Builder arranges domain and hosting" : `Domain and hosting: ${s}`;
      items.push({ id: rid(), kind: status("domain") ? "change" : "answer", text: t, quote, apply: (x) => addPoint(x, clientPoint("domain", t, quote)) });
    }
    const gw = /\b(razorpay|paytm|phonepe|stripe|payu|cashfree|instamojo|ccavenue|paypal|bank account)\b/i.exec(s);
    if (gw) items.push({ id: rid(), kind: "answer", text: `Payment account: ${cap(gw[1])}`, quote, apply: (x) => addPoint(x, clientPoint("accounts", `Payment account: ${cap(gw[1])}`, quote)) });
    const lang = allMatches(/\b(hindi|english|marathi|bengali|tamil|telugu|gujarati|punjabi|kannada|malayalam|urdu|odia)\b/gi, s).map((m) => cap(m[1].toLowerCase()));
    if (lang.length && /\b(language|site|website|both|dono|only|sirf|in|me|mein)\b/i.test(s)) items.push({ id: rid(), kind: status("languages") ? "change" : "answer", text: `Languages: ${[...new Set(lang)].join(", ")}`, quote, apply: (x) => addPoint(x, clientPoint("languages", `Languages: ${[...new Set(lang)].join(", ")}`, quote)) });
    const rev = /\b(\d+|one|two|three|ek|do|teen)\s+(?:rounds?\s+of\s+)?(?:changes|revisions|edits)\b/i.exec(s);
    if (rev) items.push({ id: rid(), kind: "answer", text: `Rounds of changes: ${rev[1]}`, quote, apply: (x) => addPoint(x, clientPoint("revisions", `Rounds of changes: ${rev[1]}`, quote)) });
    if (/\b(?:staff|we|hum|khud)\b.{0,25}\bupdate|\bkhud update\b/i.test(s) && !pts.some((p) => p.readings && /simple|basic|friendly/i.test(p.quote.text) && !p.readings.chosen))
      items.push({ id: rid(), kind: "answer", text: "Client’s staff update the site after launch", quote, apply: (x) => addPoint(x, clientPoint("updates", "Client’s staff update the site after launch", quote)) });
    if (/\b(?:done|complete|final)\w*\s+(?:when|once|jab)\b/i.test(s)) items.push({ id: rid(), kind: "answer", text: `Done when: ${s}`, quote, apply: (x) => addPoint(x, clientPoint("done", `Done when: ${s}`, quote)) });
    for (const d of dates) {
      const isContent = CONTENT_WORDS.test(s);
      CONTENT_WORDS.lastIndex = 0;
      const topic: DecisionKey = isContent ? "contentWhen" : "deadline";
      const old = pts.find((p) => p.topic === topic && p.date && p.label === "confirmed");
      const label = topic === "deadline" ? `Website needed by ${niceDate(d.iso)}` : `Content arrives by ${niceDate(d.iso)}`;
      if (old && old.date !== d.iso) items.push({ id: rid(), kind: "change", text: `${topic === "deadline" ? "Deadline" : "Content date"} moves from ${niceDate(old.date!)} to ${niceDate(d.iso)}`, quote, apply: (x) => ({ ...clone(x), points: x.points.map((p) => (p.id === old.id ? { ...p, excluded: true } : p)).concat(clientPoint(topic, label, quote, { date: d.iso })) }) });
      else if (!old) items.push({ id: rid(), kind: "answer", text: label, quote, apply: (x) => addPoint(x, clientPoint(topic, label, quote, { date: d.iso })) });
    }

    if (items.length === before) items.push({ id: rid(), kind: "none", text: /^(?:thanks|thank you|ok|okay|sure|great|done|theek|thik)\b/i.test(s) ? "No action needed" : "Not sorted. Read this one yourself.", quote });
  }
  return items;
}

function decisionText(key: string, rest: string) {
  const gw = /\b(razorpay|paytm|phonepe|stripe|payu|cashfree|instamojo|paypal)\b/i.exec(rest);
  if (key === "accounts" && gw) return `Payment account: ${cap(gw[1])}`;
  if (key === "domain" && /\b(have|has|already|hai|hamare paas|yes|haan)\b/i.test(rest)) return "Client already has domain or hosting";
  const names: Record<string, string> = { pages: "Pages", features: "Features", contentWho: "Content", contentWhen: "Content arrives", deadline: "Deadline", look: "Look", languages: "Languages", domain: "Domain and hosting", accounts: "Payment account", revisions: "Rounds of changes", updates: "Who updates it", done: "Done when" };
  return `${names[key] ?? cap(key.replace(/([A-Z])/g, " $1").toLowerCase())}: ${rest}`;
}

function choose(a: Analysis, pid: string, ch: "a" | "b", answer: Quote): Analysis {
  const y = clone(a);
  const p = y.points.find((x) => x.id === pid);
  if (p?.readings) { p.readings.chosen = ch; p.readings.answer = answer; }
  return y;
}

function resolveWith(a: Analysis, pid: string, np: Point): Analysis {
  const y = clone(a);
  const p = y.points.find((x) => x.id === pid);
  if (p) p.resolvedBy = np.id;
  y.points.push(np);
  return y;
}

function addPoint(a: Analysis, np: Point): Analysis {
  const y = clone(a);
  y.points.push(np);
  return y;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
