import type { Quote } from "./types";
import { DATE_RES, MONTHS } from "./vocab";

export interface Span { start: number; end: number; text: string }

/** Comma-separated parts of a clause, for reading words near a match. */
export function segments(text: string, cls: Span[]): Span[] {
  const out: Span[] = [];
  for (const c of cls) {
    let off = c.start;
    for (const part of c.text.split(/,/)) {
      pushTrim(out, text, off, off + part.length);
      off += part.length + 1;
    }
  }
  return out;
}

/** Sentences, then clauses split at “, but” / “; ” so lists stay whole. */
export function clauses(text: string): Span[] {
  const out: Span[] = [];
  const re = /[^.!?\n;]+[.!?]?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const sent = m[0];
    const base = m.index;
    const parts = sent.split(/(,\s*(?:but|lekin|par|however|also)\b|\s+but\s+)/i);
    let off = 0;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (i % 2 === 0) pushTrim(out, text, base + off, base + off + p.length);
      off += p.length;
    }
  }
  return out;
}

function pushTrim(out: Span[], text: string, s: number, e: number) {
  while (s < e && /[\s“”"'‘’,.:;!?(-]/.test(text[s])) s++;
  while (e > s && /[\s“”"'‘’,.:;!?)]/.test(text[e - 1])) e--;
  const lead = text.slice(s, e).match(/^(?:and|but|also|aur|lekin|so|then)\s+/i);
  if (lead) s += lead[0].length;
  if (e - s >= 2) out.push({ start: s, end: e, text: text.slice(s, e) });
}

export function q(text: string, start: number, end: number, source: Quote["source"] = "request"): Quote {
  return { text: text.slice(start, end), start, end, source };
}

/** Quote for a match: the whole clause if short, else a window of words around the match. */
export function quoteAround(text: string, clause: Span, ms: number, me: number, source: Quote["source"] = "request"): Quote {
  const words = clause.text.split(/\s+/).length;
  if (words <= 12) return q(text, clause.start, clause.end, source);
  let s = ms;
  let n = 0;
  while (s > clause.start && n < 4) {
    s--;
    if (/\s/.test(text[s]) && !/\s/.test(text[s + 1] ?? "")) n++;
  }
  while (s < ms && /\s/.test(text[s])) s++;
  let e = me;
  n = 0;
  while (e < clause.end && n < 3) {
    if (/\s/.test(text[e]) && !/\s/.test(text[e - 1] ?? "")) n++;
    if (n < 3) e++;
  }
  while (e > me && /[\s,.;]/.test(text[e - 1])) e--;
  return q(text, s, e, source);
}

export function allMatches(re: RegExp, s: string): RegExpExecArray[] {
  const r = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  const out: RegExpExecArray[] = [];
  let m: RegExpExecArray | null;
  while ((m = r.exec(s))) {
    out.push(m);
    if (m[0].length === 0) r.lastIndex++;
  }
  return out;
}

export interface FoundDate { start: number; end: number; text: string; iso: string }

const monthIndex = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase());

/** Calendar dates, with the year guessed as the next time that day comes round. */
export function findDates(s: string, today = new Date()): FoundDate[] {
  const out: FoundDate[] = [];
  const [dm, md, num] = DATE_RES;
  for (const m of allMatches(dm, s)) out.push(mk(m, +m[1], monthIndex(m[2])));
  for (const m of allMatches(md, s)) out.push(mk(m, +m[2], monthIndex(m[1])));
  for (const m of allMatches(num, s)) {
    if (!m[3] && m[0].includes("-")) continue;
    const d = +m[1], mo = +m[2] - 1;
    if (d >= 1 && d <= 31 && mo >= 0 && mo <= 11) out.push(mk(m, d, mo, m[3] ? +m[3] : undefined));
  }
  function mk(m: RegExpExecArray, d: number, mo: number, y?: number): FoundDate {
    let year = y ? (y < 100 ? 2000 + y : y) : today.getFullYear();
    if (!y) {
      const cand = new Date(Date.UTC(year, mo, d));
      const cutoff = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - 45 * 864e5;
      if (cand.getTime() < cutoff) year++;
    }
    const iso = `${year}-${String(mo + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    return { start: m.index, end: m.index + m[0].length, text: m[0], iso };
  }
  return out
    .filter((d) => d.iso.slice(5, 7) !== "NaN")
    .sort((a, b) => a.start - b.start)
    .filter((d, i, arr) => !arr.slice(0, i).some((o) => d.start < o.end && o.start < d.end));
}

export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
}

export function niceDate(iso: string) {
  const [, m, d] = iso.split("-").map(Number);
  const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${d} ${names[m - 1]}`;
}

export function hideContacts(s: string) {
  return s
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/(?:\+?\d[\d\s-]{8,}\d)/g, "[phone]");
}
