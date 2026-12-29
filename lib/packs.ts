import type { Point } from "./types";
import { allMatches, clauses, q, quoteAround } from "./text";

export type ProjectType = "website" | "app" | "logo" | "video" | "event";

export interface PackDecision {
  key: string;
  name: string;
  /** Words that settle this decision when the request says them. */
  re?: RegExp;
  /** Reuse a decision the core rules already find (deadline, budget, content, revisions). */
  core?: "deadline" | "budget" | "contentWho" | "revisions" | "done";
  question: string;
  p: 1 | 2 | 3;
}

export interface Pack {
  id: ProjectType;
  name: string;
  detect: RegExp;
  decisions: PackDecision[];
}

const N = "(?:\\d+|one|two|three|four|five|ek|do|teen|char|chaar|paanch)";

export const PACKS: Pack[] = [
  {
    id: "website",
    name: "Website",
    detect: /\b(website|web ?site|landing page|web app|online store|webpage|site)\b/gi,
    decisions: [],
  },
  {
    id: "app",
    name: "Mobile app",
    detect: /\b(?<!web )(app|android|ios|iphone|play ?store|app ?store|mobile application)\b/gi,
    decisions: [
      { key: "platforms", name: "Platforms", re: /\b(android|ios|iphone|both platforms|cross[- ]platform|play ?store|app ?store)\b/gi, question: "Should the app work on Android, iPhone, or both?", p: 1 },
      { key: "appFeatures", name: "Must-have features", re: /\b(login|sign ?up|otp|notifications?|chat|payments?|pay|fees|book(?:ing)?|maps?|tracking|profile|cart|orders?|wallet)\b/gi, question: "Which features must the first version have? For example: login, booking, payments, notifications.", p: 1 },
      { key: "backend", name: "Admin panel or backend", re: /\b(admin panel|backend|database|server|dashboard for (?:us|admin|owner))\b/gi, question: "Do you need an admin panel to manage users, orders or content?", p: 2 },
      { key: "design", name: "Design", re: /\b(figma|mockups?|wireframes?|ui design|screens? ready|design ready)\b/gi, question: "Do you have screen designs, or should we design the app screens too?", p: 2 },
      { key: "publish", name: "Store publishing", re: /\b(publish|upload to (?:the )?(?:play ?store|app ?store)|developer account|store listing)\b/gi, question: "Who will publish the app on the stores, and whose developer account will we use?", p: 2 },
      { key: "deadline", name: "Deadline", core: "deadline", question: "By which date must the app be live?", p: 1 },
      { key: "budget", name: "Budget", core: "budget", question: "What budget do you have in mind for the app?", p: 2 },
      { key: "support", name: "Support after launch", re: /\b(maintenance|support|bug fixes|updates? after)\b/gi, question: "After launch, who fixes bugs and makes updates, and for how long?", p: 3 },
      { key: "done", name: "Definition of done", core: "done", question: "What must work for you to call the app complete?", p: 3 },
    ],
  },
  {
    id: "logo",
    name: "Logo and branding",
    detect: /\b(logo|branding|brand identity|visiting cards?|business cards?|brand kit)\b/gi,
    decisions: [
      { key: "business", name: "Business and name", re: /\b(?:called|named)\s+([A-Z][\w'’]*(?:\s+[A-Z][\w'’]*){0,3})|\bfor (?:my|our) ([a-z]+(?:\s[a-z]+){0,2}?)(?=\s+(?:called|named)\b|[,.])/g, question: "What is the exact business name to use, and what does the business do?", p: 1 },
      { key: "concepts", name: "Number of concepts", re: new RegExp(`\\b${N}\\s+(?:concepts?|options?|designs?|logos?|variations?|samples?)\\b`, "gi"), question: "How many logo concepts do you want to see first?", p: 1 },
      { key: "style", name: "Style and colours", re: /\b(vintage|playful|elegant|bold|classic|luxury|hand[- ]drawn|flat|3d|colou?rs?|blue|red|green|black|gold(?:en)?|pink|orange)\b/gi, question: "Which colours or styles do you like, and any you do not want?", p: 2 },
      { key: "usage", name: "Where it will be used", re: /\b(website|instagram|social media|print|signboard|business cards?|packaging|t-?shirts?|menu|banner|letterhead)\b/gi, question: "Where will the logo be used: social media, signboard, packaging, print?", p: 2 },
      { key: "formats", name: "File formats", re: /\b(png|svg|ai|eps|pdf|vector|source files?|transparent|high[- ]res)\b/gi, question: "Which files do you need at the end: PNG, SVG/vector, source files?", p: 2 },
      { key: "revisions", name: "Rounds of changes", core: "revisions", question: "How many rounds of changes should the price include?", p: 3 },
      { key: "deadline", name: "Deadline", core: "deadline", question: "By which date do you need the final files?", p: 1 },
      { key: "rights", name: "Ownership", re: /\b(copyright|ownership|full rights|trademark)\b/gi, question: "Should all rights and source files be handed over to you at the end?", p: 3 },
      { key: "budget", name: "Budget", core: "budget", question: "What budget do you have in mind?", p: 3 },
    ],
  },
  {
    id: "video",
    name: "Video editing",
    detect: /\b(video editing|edit (?:my|our|the) videos?|editor|reels?|youtube videos?|shorts|footage|vlog|video)\b/gi,
    decisions: [
      { key: "count", name: "Number of videos", re: new RegExp(`\\b${N}\\s+(?:[a-z]+\\s+)?(?:videos?|reels?|shorts|edits?|episodes?)\\b`, "gi"), question: "How many videos do you need, and how often?", p: 1 },
      { key: "length", name: "Length", re: /\b\d+\s*(?:-\s*\d+\s*)?(?:sec|secs|seconds?|min|mins|minutes?)\b/gi, question: "How long should each final video be?", p: 1 },
      { key: "platform", name: "Platform and size", re: /\b(reels?|shorts|youtube|instagram|vertical|9:16|16:9|square|landscape|portrait)\b/gi, question: "Where will the videos be posted, and in which size: vertical 9:16 or wide 16:9?", p: 1 },
      { key: "footage", name: "Footage", re: /\b(raw (?:footage|files|videos?|clips)|footage|clips|drive link)\b/gi, question: "Will you send the raw footage? How and by when?", p: 1 },
      { key: "music", name: "Music and rights", re: /\b(music|songs?|bgm|background music|copyright[- ]free|voice ?over)\b/gi, question: "Should we add music? Do you have songs, or should we use copyright-free music?", p: 2 },
      { key: "subtitles", name: "Subtitles", re: /\b(subtitles?|captions?|text on screen)\b/gi, question: "Do you need subtitles or captions? In which language?", p: 2 },
      { key: "style", name: "Editing style", re: /\b(cinematic|fast[- ]paced|transitions?|effects?|colou?r grading|zoom cuts|b-?roll|thumbnail)\b/gi, question: "Is there a video whose editing style you like? A link would help.", p: 2 },
      { key: "revisions", name: "Rounds of changes", core: "revisions", question: "How many rounds of changes should each video include?", p: 3 },
      { key: "deadline", name: "Deadline", core: "deadline", question: "By which date do you need the first video?", p: 1 },
    ],
  },
  {
    id: "event",
    name: "Event",
    detect: /\b(event|wedding|shaadi|birthday party|party|conference|seminar|fest|function|reception|meetup|workshop)\b/gi,
    decisions: [
      { key: "date", name: "Date and time", core: "deadline", question: "What is the exact date and start time of the event?", p: 1 },
      { key: "venue", name: "Venue", re: /\b(banquet hall|community hall|venue|hall|hotel|banquet|ground|lawn|auditorium|online|zoom|resort|farmhouse)\b/gi, question: "Where will the event be held? Is the venue booked?", p: 1 },
      { key: "guests", name: "Guest count", re: /\b\d+\s*(?:\+\s*)?(?:guests?|people|log|attendees|persons|pax|participants)\b/gi, question: "How many guests do you expect?", p: 1 },
      { key: "services", name: "Services needed", re: /\b(decoration|decor|catering|food|dj|music|photograph\w*|videograph\w*|anchor|host|sound|lighting|stage|invitations?)\b/gi, question: "Which services do you need from us: decor, food, DJ, photography, anchor?", p: 1 },
      { key: "budget", name: "Budget", core: "budget", question: "What is the total budget for the event?", p: 1 },
      { key: "theme", name: "Theme", re: /\btheme\s+(?:is\s+|should be\s+|:\s*)?([a-z]+(?:\s+(?:and|&|aur)\s+[a-z]+)?)|\b(colou?r scheme|traditional|western|royal|floral|bollywood)\b/gi, question: "Is there a theme or colour scheme?", p: 2 },
      { key: "vendors", name: "Who books vendors", re: /\b(vendors?|we will arrange|you arrange|we have booked|already booked)\b/gi, question: "Which vendors have you already booked, and which should we arrange?", p: 2 },
      { key: "permissions", name: "Permissions", re: /\b(permission|licen[cs]e|police|noc)\b/gi, question: "Are any permissions needed for the venue, music or late hours? Who will get them?", p: 3 },
      { key: "done", name: "After the event", core: "done", question: "What is included after the event: cleanup, photos delivery, settlement?", p: 3 },
    ],
  },
];

export const packFor = (t: ProjectType) => PACKS.find((p) => p.id === t)!;

/** Guess the project type from the request. Website wins ties. */
export function detectType(text: string): ProjectType {
  let best: ProjectType = "website";
  let score = 0;
  for (const p of PACKS) {
    const n = allMatches(p.detect, text).length * (p.id === "website" ? 1.5 : 1.2);
    if (n > score) { score = n; best = p.id; }
  }
  return best;
}

/** Points for the pack's own decisions (the core rules handle dates, budget and vague words). */
export function packPoints(text: string, type: ProjectType): Point[] {
  if (type === "website") return [];
  const cls = clauses(text);
  const out: Point[] = [];
  for (const d of packFor(type).decisions) {
    if (!d.re) continue;
    const found = allMatches(d.re, text);
    if (!found.length) continue;
    const NICE: Record<string, string> = { book: "booking", pay: "payments", fees: "payments", payment: "payments" };
    const values = [...new Set(found.map((m) => { const v = (m.slice(1).find(Boolean) ?? m[0]).trim(); return NICE[v.toLowerCase()] ?? v; }))].filter((v) => !(d.key === "theme" && /^(and|is)$/i.test(v)));
    const m = found[0];
    const c = cls.find((x) => m.index >= x.start && m.index < x.end) ?? { start: m.index, end: m.index + m[0].length, text: m[0] };
    const quote = found.length > 1 && c.end - c.start < 160 ? q(text, c.start, c.end) : quoteAround(text, c, m.index, m.index + m[0].length);
    out.push({ id: `k-${d.key}`, topic: `pk:${d.key}` as Point["topic"], label: "confirmed", text: `${d.name}: ${values.join(", ")}`, quote, origin: "rules", feature: values.join(", ") });
  }
  return out;
}
