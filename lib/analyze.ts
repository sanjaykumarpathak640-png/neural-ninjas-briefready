import type { Analysis, Conflict, Point, Quote } from "./types";
import { allMatches, clauses, daysBetween, findDates, niceDate, q, quoteAround, segments, type Span } from "./text";
import { detectType, packFor, packPoints, type ProjectType } from "./packs";
import { CONTENT_WORDS, FEATURES, HEDGE_RE, LIKE_RE, NEG_RE, PAGE_WORDS, RELATIVE_RE, VAGUE, likeReadings } from "./vocab";

let seq = 0;
const id = (p: string) => `${p}${++seq}`;

/** Rules-only review of one request. Runs in the browser, no network. */
export function analyze(request: string, today = new Date(), type?: ProjectType): Analysis {
  seq = 0;
  const text = request;
  const cls = clauses(text);
  const points: Point[] = [];
  const add = (p: Omit<Point, "id" | "origin"> & { origin?: Point["origin"] }) => {
    const pt = { origin: "rules" as const, ...p, id: id("p") };
    points.push(pt);
    return pt;
  };
  const segs = segments(text, cls);
  const segAt = (pos: number) => segs.find((c) => pos >= c.start && pos < c.end) ?? clauseAt(pos);
  const clauseAt = (pos: number) => cls.find((c) => pos >= c.start && pos < c.end) ?? { start: pos, end: pos, text: "" };

  // Project: “website for our coaching classes”
  const proj = /\b(website|web ?site|web app|landing page|online store|portfolio(?: site)?|e-?commerce (?:site|store)|app)\s+(?:for|of)\s+((?:our|my|a|an|the|hamari|hamare)\s+)?([^.,;!?\n]{3,40}?)(?=\s+(?:with|which|that|jisme|where)\b|[.,;!?\n]|$)/i.exec(text);
  const hproj = /\b(website|site|app)\s+(?:chahiye\s+)?(?:apne|apni|hamare|hamari|mere|meri|humare)?\s*([\w ]{2,25}?)\s+(?:ke|ki)\s+liye\b/i.exec(text);
  if (!proj && hproj) {
    add({ topic: "project", label: "confirmed", text: `${cap(hproj[1])} for ${hproj[2].trim()}`, quote: q(text, hproj.index, hproj.index + hproj[0].length) });
  } else if (proj) {
    add({ topic: "project", label: "confirmed", text: `${cap(proj[1])} for ${(proj[2] ?? "") + proj[3]}`.replace(/\s+/g, " "), quote: q(text, proj.index, proj.index + proj[0].length) });
  } else {
    const w = /\b((?:one|single)[- ]page\s+site|website|web ?site|web app|landing page|online store|site)\b/i.exec(text);
    if (w) add({ topic: "project", label: "confirmed", text: `Deliverable: ${w[1].toLowerCase().replace("web site", "website")}`, quote: q(text, w.index, w.index + w[0].length) });
  }

  // Pages
  for (const c of cls) {
    const pageWord = /\bpages?\b|\bsections?\b|\btabs?\b/i.test(c.text);
    const onePage = /\b(?:one|single|1)[- ]page/i.test(c.text);
    const found = PAGE_WORDS.filter(([re]) => re.test(c.text)).map(([, n]) => n);
    const each = /\bpages?\s+for\s+(?:each|every|all(?: the)?)\s+(\w+?)s?\b/i.exec(c.text);
    if (each) { const w = each[1].toLowerCase(); const i = found.findIndex((f) => f.toLowerCase().startsWith(w.slice(0, 5))); const label = `A page for each ${w}`; if (i >= 0) found[i] = label; else found.unshift(label); }
    if (!pageWord && /contact\s+form/i.test(c.text) && !/contact(?: us)? page/i.test(c.text)) { const i = found.indexOf("Contact"); if (i >= 0) found.splice(i, 1); }
    const listed = !pageWord && found.length > 0 && /\b(?:website|site)\b/i.test(c.text) && (/\b(?:jisme|jismein|with|including|having)\b/i.test(c.text) || /\bchahiye\s*,/i.test(c.text));
    if ((pageWord || listed) && found.length && !onePage) {
      const neg = NEG_RE.test(c.text) && found.length === 1;
      add({ topic: "pages", label: HEDGE_RE.test(c.text) ? "unclear" : "confirmed", text: `${neg ? "Not needed" : "Pages"}: ${found.join(", ")}`, pages: neg ? [] : found, excluded: neg || undefined, quote: q(text, c.start, c.end), reason: HEDGE_RE.test(c.text) ? "Said as optional" : undefined });
    }
    const range = /\b(\d+)\s*(?:-|–|to)\s*(\d+)\s+pages?\b/i.exec(c.text);
    if (range && !found.length) add({ topic: "pages", label: "unclear", text: `${range[1]} to ${range[2]} pages, names not given`, reason: "Which pages, and how many exactly?", quote: q(text, c.start + range.index, c.start + range.index + range[0].length) });
    const count = /\b(\d+|one|two|three|four|five|six|seven|eight|ten)\s+pages?\b/i.exec(c.text);
    if (count && !found.length && !range) add({ topic: "pages", label: "confirmed", text: `${cap(count[0])}, names not given`, quote: q(text, c.start + count.index, c.start + count.index + count[0].length) });
    if (onePage) {
      const m = /\b(?:one|single|1)[- ]page(?:r| site| website)?\b/i.exec(c.text)!;
      add({ topic: "pages", label: "confirmed", text: "A single-page website", pages: ["Single page"], quote: q(text, c.start + m.index, c.start + m.index + m[0].length) });
    }
  }

  // Features
  const pageNames = new Set(points.flatMap((p) => p.pages ?? []).map((s) => s.toLowerCase()));
  for (const f of FEATURES) {
    for (const m of allMatches(f.re, text)) {
      const c = segAt(m.index);
      const name = typeof f.name === "string" ? f.name : f.name(m[0]);
      if (pageNames.has(name.toLowerCase())) continue;
      if (points.some((p) => p.feature === name)) continue;
      if (name === "Map with location" && !/\b(location|address|where|reach|directions?|pata)\b/i.test(c.text)) continue;
      if (name === "User login" && /payment|account/i.test(text.slice(Math.max(0, m.index - 12), m.index))) continue;
      const before = text.slice(c.start, m.index);
      const excluded = NEG_RE.test(before.split(/\s+/).slice(-4).join(" "));
      const hedge = HEDGE_RE.test(c.text);
      add({
        topic: "features",
        label: hedge && !excluded ? "unclear" : "confirmed",
        text: excluded ? `Not needed: ${name.toLowerCase()}` : name,
        feature: excluded ? undefined : name,
        excluded: excluded || undefined,
        reason: hedge && !excluded ? "Said as optional or for later" : undefined,
        quote: quoteAround(text, c, m.index, m.index + m[0].length),
      });
    }
  }

  // Dates: content delivery or deadline
  for (const d of findDates(text, today)) {
    const c = segAt(d.start);
    const isContent = /\b(send|share|provide|give|bhej|de (?:denge|dunga|dungi|dege)|upload|mail)\w*/i.test(c.text) && CONTENT_WORDS.test(c.text);
    CONTENT_WORDS.lastIndex = 0;
    if (isContent) {
      add({ topic: "contentWhen", label: "confirmed", text: `Content arrives by ${niceDate(d.iso)}`, date: d.iso, quote: q(text, c.start, c.end) });
    } else if (/\b(before|by|deadline|launch|live|ready|need(?:ed)?|till|tak|start|starts|due|latest|until|complete)\b/i.test(c.text)) {
      const word = /\bbefore\b|\bse pehle\b/i.test(c.text) ? "before" : "by";
      add({ topic: "deadline", label: "confirmed", text: `Website needed ${word} ${niceDate(d.iso)}`, date: d.iso, quote: q(text, c.start, c.end) });
    } else {
      add({ topic: "other", label: "unclear", text: `A date is mentioned: ${niceDate(d.iso)}`, reason: "What happens on this date?", date: d.iso, quote: q(text, d.start, d.end) });
    }
  }
  for (const m of allMatches(RELATIVE_RE, text)) {
    const c = segAt(m.index);
    const aboutContent = /\b(send|share|provide|give|bhej|de (?:denge|dunga|dungi|dege)|upload|mail)\w*/i.test(c.text) && new RegExp(CONTENT_WORDS.source, "i").test(c.text);
    if (aboutContent) { add({ topic: "contentWhen", label: "unclear", text: `Content arrives “${m[0]}”`, reason: "Which date exactly?", quote: q(text, c.start, c.end) }); continue; }
    add({ topic: "deadline", label: "unclear", text: `Time given as “${m[0]}”`, reason: "A length of time, not a date: counted from which day?", quote: q(text, m.index, m.index + m[0].length) });
  }

  // Who provides content
  for (const c of segs) {
    const words = [...new Set(allMatches(CONTENT_WORDS, c.text).map((m) => m[1].toLowerCase()))];
    if (!words.length) continue;
    const list = words.slice(0, 3).join(" and ");
    if (/\b(i|we|hum|main|mai|me)\b(?:\s+\w+){0,4}\s+(?:will\s+|shall\s+|can\s+)?(send|share|provide|give|bhej|de|upload|mail)\w*/i.test(c.text) || /\b(?:i|we)(?:'ll|’ll)\s+(?:send|share|provide|give|upload|mail)/i.test(c.text) || /\b(bhej\s+(?:denge|dunga|dungi|dege)|de\s+(?:denge|dunga|dungi))\b/i.test(c.text)) {
      add({ topic: "contentWho", label: "confirmed", text: `Client provides ${list}`, quote: q(text, c.start, c.end) });
    } else if (/\b(you|aap|tum)\b(?:\s+\w+){0,4}\s+(?:will\s+|should\s+|can\s+)?(write|arrange|find|create|make|bana|likh)\w*/i.test(c.text)) {
      add({ topic: "contentWho", label: "confirmed", text: `Builder provides ${list}`, quote: q(text, c.start, c.end) });
    }
  }

  // Look: colours or a reference site
  for (const c of cls) {
    const col = /\b(blue|red|green|black|white|yellow|orange|purple|pink|grey|gray|golden|maroon|navy|logo colou?rs?|brand colou?rs?)\b/i.exec(c.text);
    if (col && /colou?r|theme|look|design|logo|brand/i.test(c.text)) {
      const named = [...new Set(allMatches(/\b(blue|red|green|black|white|yellow|orange|purple|pink|grey|gray|golden|maroon|navy)\b/gi, c.text).map((m) => m[1].toLowerCase()))];
      add({ topic: "look", label: "confirmed", text: named.length ? `Colours: ${named.join(", ")}` : "Use the logo or brand colours", quote: q(text, c.start, c.end) });
    }
    const theme = /\b(dark|light|black|white)\s+(?:theme|mode|look|background)\b/i.exec(c.text);
    if (theme && !col) add({ topic: "look", label: "confirmed", text: `${cap(theme[1])} theme`, quote: q(text, c.start + theme.index, c.start + theme.index + theme[0].length) });
    const url = /\b(?:https?:\/\/|www\.)\S+/i.exec(c.text);
    if (url) add({ topic: "look", label: "unclear", text: "A reference website is given", reason: "Copy its look, its features, or both?", quote: q(text, c.start + url.index, c.start + url.index + url[0].length) });
  }
  for (const m of allMatches(LIKE_RE, text)) {
    const name = (m[1] ?? m[2]).replace(/[’']s$/, "");
    if (/^(I|We|It|This|The|A)$/.test(name)) continue;
    add({ topic: "look", label: "unclear", text: `“Like ${name}”: look, features, or both?`, quote: q(text, m.index, m.index + m[0].length), readings: { term: m[0], ...likeReadings(name) } });
  }

  // Languages
  const lang = /\b(?:in|both|bilingual|dono|languages?:?)\s+(hindi|english|marathi|bengali|tamil|telugu|gujarati|punjabi|kannada|malayalam|urdu|odia)(?:\s*(?:and|aur|&|\/|,)\s*(hindi|english|marathi|bengali|tamil|telugu|gujarati|punjabi|kannada|malayalam|urdu|odia))?\b|\b(hindi|english|marathi)\s*(?:and|aur|&|\/)\s*(hindi|english|marathi)\b|\bbilingual\b/i.exec(text);
  if (lang) {
    const names = [lang[1], lang[2], lang[3], lang[4]].filter(Boolean).map(cap);
    add({ topic: "languages", label: names.length ? "confirmed" : "unclear", text: names.length ? `Languages: ${[...new Set(names)].join(", ")}` : "Two languages, names not given", quote: q(text, lang.index, lang.index + lang[0].length) });
  }

  // Domain and hosting
  for (const c of cls) {
    if (!/\b(domain|hosting|godaddy|hostinger|\.com\b|\.in\b)/i.test(c.text)) continue;
    const has = /\b(have|has|already|bought|purchased|own|hai|le liya|liya hua)\b/i.test(c.text);
    const need = /\b(need|want|buy|kharid|chahiye|arrange|book)\b/i.test(c.text);
    add({ topic: "domain", label: has || need ? "confirmed" : "unclear", text: has ? "Client already has domain or hosting" : need ? "Domain or hosting must be bought" : "Domain or hosting is mentioned", reason: has || need ? undefined : "Who arranges it?", quote: q(text, c.start, c.end) });
  }

  // Accounts such as payment gateways
  const gw = /\b(razorpay|paytm|phonepe|stripe|payu|cashfree|instamojo|ccavenue|paypal)\b/i.exec(text);
  if (gw) add({ topic: "accounts", label: "confirmed", text: `Payment account: ${cap(gw[1])}`, quote: q(text, gw.index, gw.index + gw[0].length) });

  // Rounds of changes
  const rev = /\b(\d+|one|two|three|four|ek|do|teen|unlimited)\s+(?:rounds?\s+of\s+)?(changes|revisions|edits|corrections|baar changes)\b/i.exec(text);
  if (rev) add({ topic: "revisions", label: "confirmed", text: `Rounds of changes: ${rev[1].toLowerCase()}`, quote: q(text, rev.index, rev.index + rev[0].length) });

  // Updates after launch
  for (const c of cls) {
    if (/\b(we|staff|i|hum|main|mai|our team)\b.{0,30}\b(update|edit|change|manage)\w*.{0,30}\b(ourselves|myself|themselves|khud|own)\b|\b(staff|we|hum)\b.{0,15}\b(should|can|will)\b.{0,15}\bupdate\b|\bkhud update\b/i.test(c.text))
      add({ topic: "updates", label: "confirmed", text: "Client’s staff update the site after launch", quote: q(text, c.start, c.end) });
    else if (/\b(you|aap)\b.{0,25}\b(maintain|maintenance|update|manage)\w*/i.test(c.text))
      add({ topic: "updates", label: "confirmed", text: "Builder updates the site after launch", quote: q(text, c.start, c.end) });
  }

  // Definition of done
  const done = /\b(?:done|complete|completed|final|finished|accept\w*)\s+(?:when|once|after|jab)\b[^.!?\n]*/i.exec(text);
  if (done) add({ topic: "done", label: "confirmed", text: `Done when: ${done[0]}`, quote: q(text, done.index, done.index + done[0].length) });

  // Budget
  const budget = /\bbudget\s*(?:is|of|hai|:|-|around|approx\.?)?\s*(?:₹|rs\.?\s?|inr\s?)?\d[\d,]*(?:\s?k\b|\s?lakh|\s?thousand)?|(?:₹|\brs\.?\s?|\binr\s?|\$)\s?\d[\d,]*(?:\s?k)?\b|\b\d[\d,]*\s?(?:k|thousand|lakh|hazaar)?\s?(?:rupees|rs\b|budget)/i.exec(text);
  if (budget) add({ topic: "budget", label: "confirmed", text: `Budget: ${budget[0].replace(/^budget\s*(?:is|of|hai|:|-|around|approx\.?)?\s*/i, "").trim()}`, quote: q(text, budget.index, budget.index + budget[0].length) });

  // Vague words
  const deadlinePt = points.find((p) => p.topic === "deadline" && p.label === "confirmed" && p.date);
  for (const v of VAGUE) {
    for (const m of allMatches(v.re, text)) {
      if (points.some((p) => p.quote.start <= m.index && m.index + m[0].length <= p.quote.end && p.readings)) continue;
      const qt = q(text, m.index, m.index + m[0].length);
      if (v.id === "simple" && /\bsimple\s+(?:form|contact)/i.test(text.slice(m.index, m.index + 20))) continue;
      let label = `“${qt.text}”`;
      if (v.id === "simple") label = `Few features, or easy to run: “${qt.text}”`;
      if (v.id === "modern" || v.id === "attractive" || v.id === "professional") label = `Look of the website: “${qt.text}”`;
      if (v.id === "asap") label = deadlinePt ? `How much earlier than ${niceDate(deadlinePt.date!)}: “${qt.text}”` : `When exactly: “${qt.text}”`;
      if (v.id === "etc") label = `Open-ended list: “${qt.text}”`;
      if (v.id === "cheap") label = `Budget: “${qt.text}”`;
      if (v.id === "seo") label = `Google ranking: “${qt.text}”`;
      if (v.id === "friendly") label = `Easy for whom: “${qt.text}”`;
      if (v.id === "generic") label = `Vague word: “${qt.text}”`;
      add({ topic: v.topic, label: "unclear", text: label, quote: qt, readings: v.a && v.b ? { term: qt.text, a: v.a, b: v.b } : undefined, reason: v.a ? "Can mean two different projects" : "Means different things to different people" });
    }
  }

  points.sort((a, b) => a.quote.start - b.quote.start);
  const kind = type ?? detectType(text);
  if (kind === "website") return { request: text, type: kind, points, conflicts: findConflicts(text, points, cls) };
  // Other project types: drop website-only points, add the pack's own decisions.
  const pack = packFor(kind);
  const keep = points.filter((p) => !["pages", "features", "accounts", "domain", "updates", "project", "languages"].includes(p.topic));
  for (const p of keep) if (kind === "event" && p.topic === "other" && p.date) Object.assign(p, { topic: "deadline", label: "confirmed", text: `Event on ${niceDate(p.date)}`, reason: undefined });
  for (const p of keep) if (p.text.startsWith("Look of the website")) p.text = p.text.replace("Look of the website", "Look");
  for (const p of keep) if (p.topic === "deadline" && p.text.startsWith("Website needed")) p.text = p.text.replace("Website needed", kind === "event" ? "Event" : "Needed");
  const first = allMatches(pack.detect, text)[0];
  const extra = packPoints(text, kind);
  if (first) extra.unshift({ id: "k-project", topic: "project", label: "confirmed", text: `${pack.name} project`, quote: q(text, first.index, first.index + first[0].length), origin: "rules" });
  const all = [...keep, ...extra].sort((a, b) => a.quote.start - b.quote.start);
  return { request: text, type: kind, points: all, conflicts: findConflicts(text, all, cls).filter((c) => ["dates", "timeline", "content", "budget"].includes(c.kind)) };
}

function findConflicts(text: string, points: Point[], cls: Span[]): Conflict[] {
  const out: Conflict[] = [];
  const addC = (kind: string, a: Quote, b: Quote, explain: string, question: string) => out.push({ id: `c${out.length + 1}`, kind, quotes: [a, b], explain, question });

  const single = points.find((p) => p.pages?.[0] === "Single page");
  const multi = points.find((p) => (p.pages?.length ?? 0) >= 2) ?? (() => {
    const m = /\bseparate pages?\b[^.,;\n]*/i.exec(text);
    return m ? ({ quote: q(text, m.index, m.index + m[0].length) } as Point) : undefined;
  })();
  if (single && multi) addC("pages", single.quote, multi.quote, "One part asks for a single page, another for several pages.", "Should these be sections on one page, or pages of their own?");

  const simple = points.find((p) => p.readings && /simple|basic|minimal|sada|saada/i.test(p.quote.text));
  const heavyNames = new Set(FEATURES.filter((f) => f.heavy).map((f) => (typeof f.name === "string" ? f.name : "")));
  const heavy = points.find((p) => p.feature && !p.excluded && (heavyNames.has(p.feature) || /payment|login|store|booking|tests|classes|admin/i.test(p.feature)));
  if (simple && heavy) addC("scope", simple.quote, heavy.quote, `“${simple.quote.text}” and ${heavy.feature!.toLowerCase()} may not fit together: ${heavy.feature!.toLowerCase()} adds accounts, security and testing.`, `You asked to keep it simple, and also asked for ${heavy.feature!.toLowerCase()}. Is ${heavy.feature!.toLowerCase()} needed in the first version?`);

  const cheap = points.find((p) => p.topic === "budget" && p.label === "unclear");
  if (cheap && heavy) addC("budget", cheap.quote, heavy.quote, `A small budget and ${heavy.feature!.toLowerCase()} pull in different directions.`, `${heavy.feature} adds cost. Which matters more if the budget is fixed: the feature or the price?`);

  for (const ex of points.filter((p) => p.excluded)) {
    const word = ex.text.replace(/^Not needed:\s*/i, "").split(" ").pop()!;
    const wants = points.find((p) => p.feature && p.id !== ex.id && p.feature.toLowerCase().includes(word));
    if (wants) addC("negation", ex.quote, wants.quote, "The request says a thing is not needed and also asks for it.", `Is ${wants.feature!.toLowerCase()} needed or not?`);
  }

  const dl = points.filter((p) => p.topic === "deadline" && p.date);
  if (dl.length >= 2 && dl[0].date !== dl[1].date) addC("dates", dl[0].quote, dl[1].quote, "Two different deadlines are given.", `Which date is the real deadline: ${niceDate(dl[0].date!)} or ${niceDate(dl[1].date!)}?`);

  const content = points.find((p) => p.topic === "contentWhen" && p.date);
  if (content && dl[0]) {
    const gap = daysBetween(content.date!, dl[0].date!);
    if (gap < 5) addC("timeline", content.quote, dl[0].quote, gap <= 0 ? "The content arrives on or after the deadline." : `Only ${gap} day${gap === 1 ? "" : "s"} between getting the content and the deadline.`, `Can the content come earlier than ${niceDate(content.date!)}, or can the deadline move?`);
  }

  const who = points.filter((p) => p.topic === "contentWho");
  const words = (p: Point) => p.text.replace(/^(Client|Builder) provides /, "").split(" and ");
  const a = who.find((p) => p.text.startsWith("Client"));
  const b = who.find((p) => p.text.startsWith("Builder") && a && words(p).some((w) => words(a).includes(w)));
  if (a && b) {
    addC("content", a.quote, b.quote, "Both sides are said to provide content.", "Which content will you send, and which should we write or find?");
  }
  void cls;
  return out;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
