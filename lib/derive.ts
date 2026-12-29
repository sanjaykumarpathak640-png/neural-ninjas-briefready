import { DECISIONS, type Analysis, type DecisionKey, type DecisionStatus, type Point, type Question } from "./types";
import { niceDate } from "./text";
import { FEATURES } from "./vocab";
import { packFor, type ProjectType } from "./packs";

const live = (points: Point[]) => points.filter((p) => !(p.readings && p.readings.chosen) && !p.resolvedBy);

/** Status of each of the twelve decisions, from the points alone. */
export function decisions(points: Point[], type: ProjectType = "website"): DecisionStatus[] {
  if (type !== "website") {
    return packFor(type).decisions.map((d) => {
      const topic = d.core ?? `pk:${d.key}`;
      const rel = points.filter((p) => p.topic === topic && !p.resolvedBy && !p.excluded);
      const conf = rel.filter((p) => p.label === "confirmed" || p.readings?.chosen);
      const unc = rel.filter((p) => p.label === "unclear" && !p.readings?.chosen);
      return { key: d.key, name: d.name, status: conf.length ? "confirmed" : unc.length ? "unclear" : "missing", pointIds: rel.map((p) => p.id) };
    });
  }
  const needsAccount = points.some((p) => p.feature && !p.excluded && FEATURES.some((f) => f.account && (typeof f.name === "string" ? f.name === p.feature : /payment|store|alerts/i.test(p.feature!))));
  return DECISIONS.map(({ key, name }) => {
    let rel = points.filter((p) => p.topic === key && !p.resolvedBy && !(p.excluded && key !== "features"));
    if (key === "pages") rel = rel.filter((p) => !p.excluded);
    if (key === "updates") rel = rel.concat(points.filter((p) => p.readings?.chosen === "b" && /simple|basic|friendly/i.test(p.quote.text)));
    const conf = rel.filter((p) => p.label === "confirmed" || p.readings?.chosen);
    const unc = rel.filter((p) => p.label === "unclear" && !p.readings?.chosen);
    let status: DecisionStatus["status"] = conf.length ? "confirmed" : unc.length ? "unclear" : "missing";
    if (key === "deadline" && conf.length && unc.length) status = "confirmed";
    if (key === "look" && unc.length) status = conf.length ? "confirmed" : "unclear";
    if (key === "accounts" && !needsAccount && !conf.length) status = "notNeeded";
    return { key, name, status, pointIds: rel.map((p) => p.id) };
  });
}

const MISSING_Q: Record<DecisionKey, { p: 1 | 2 | 3; text: string }> = {
  accounts: { p: 1, text: "Which payment account will receive the money, and who will set it up?" },
  contentWho: { p: 1, text: "Who will provide the text and photos for the website: you, or us?" },
  contentWhen: { p: 1, text: "By which date can you send the text and photos?" },
  deadline: { p: 1, text: "By which date must the website be live?" },
  pages: { p: 1, text: "Which pages do you need? For example: Home, About, Services, Contact." },
  features: { p: 2, text: "Apart from showing information, what must visitors be able to do? For example: fill a form, pay online, book a slot." },
  look: { p: 2, text: "Is there a website you like the look of, or colours we must use?" },
  languages: { p: 3, text: "Should the website be in English, Hindi, or both?" },
  domain: { p: 3, text: "Do you already have a domain name and hosting?" },
  revisions: { p: 3, text: "How many rounds of changes should the price include?" },
  updates: { p: 3, text: "After launch, who will update the website: your staff, or us?" },
  done: { p: 3, text: "What must be working for you to call this project complete?" },
};

/** Ordered client questions. Blocking ones first, then ones that change the amount of work. */
export function questions(a: Analysis, max = 7): { shown: Question[]; hidden: Question[] } {
  const qs: Question[] = [];
  const pts = a.points;
  const pos = (p?: Point) => p?.quote.start ?? 9999;
  const type = a.type ?? "website";
  const ds = decisions(pts, type);
  const deadline = pts.find((p) => p.topic === "deadline" && p.date && p.label === "confirmed");
  const heavy = pts.find((p) => p.feature && !p.excluded && /payment|login|store|booking|tests|classes|admin/i.test(p.feature));
  let n = 0;

  for (const p of live(pts)) {
    if (p.label !== "unclear") continue;
    if (p.readings) {
      let text = p.readings.term && /like|jais/i.test(p.readings.term)
        ? `You wrote “${p.quote.text}”. Should the website (a) look like it, or (b) work like it, with similar features?`
        : askFor(p);
      if (/asap|urgent|jaldi|quickly|soon|immediately|earliest|right away/i.test(p.quote.text) && deadline && heavy)
        text = `Must everything be live before ${niceDate(deadline.date!)}, or can the pages go first and ${heavy.feature!.toLowerCase()} follow?`;
      qs.push({ id: `q-${p.id}`, priority: p.topic === "deadline" && !deadline ? 1 : 2, text, about: { kind: "reading", pointId: p.id }, order: pos(p) + n++ });
    } else if (p.reason?.startsWith("Said as optional")) {
      qs.push({ id: `q-${p.id}`, priority: 2, text: `Is ${/^(blog|map)/i.test(p.feature ?? "") ? "a " : ""}${lcFirst(p.feature ?? p.text)} needed in the first version, or can it come later?`, about: { kind: "point", pointId: p.id }, order: pos(p) });
    } else if (p.topic === "deadline") {
      qs.push({ id: `q-${p.id}`, priority: 1, text: `You wrote “${p.quote.text}”. From which day do we count, and what is the final date?`, about: { kind: "point", pointId: p.id }, order: pos(p) });
    } else if (p.topic === "domain" || p.topic === "other" || (p.topic === "look" && !p.readings)) {
      const t = p.topic === "domain" ? "Who will buy and manage the domain and hosting: you, or us?" : p.topic === "other" ? `You mentioned “${p.quote.text}”. What should happen on that date?` : p.quote.text.match(/^(https?:|www\.)/) ? `About ${p.quote.text}: should we copy its look, its features, or both?` : `You wrote “${p.quote.text}”. What would that look like for you? A website you like would help.`;
      qs.push({ id: `q-${p.id}`, priority: 3, text: t, about: { kind: "point", pointId: p.id }, order: pos(p) });
    }
  }

  const asapCovers = qs.some((x) => x.text.startsWith("Must everything be live"));
  for (const c of a.conflicts) if (!c.resolved && !(c.kind === "scope" && asapCovers)) qs.push({ id: `q-${c.id}`, priority: 2, text: c.question, about: { kind: "conflict", id: c.id }, order: c.quotes[0].start + 0.5 });

  const readingsTouch = (k: DecisionKey) => pts.some((p) => p.readings && !p.readings.chosen && (k === "updates" ? /simple|basic|friendly/i.test(p.quote.text) : k === "look" ? p.topic === "look" : p.topic === k));
  if (type !== "website") {
    const pack = packFor(type);
    pack.decisions.forEach((pd, i) => {
      if (ds[i].status !== "missing") return;
      qs.push({ id: `q-${pd.key}`, priority: pd.p, text: pd.question, about: { kind: "decision", key: pd.key, topic: pd.core ?? `pk:${pd.key}` }, order: 10000 + i });
    });
  }
  for (const d of type === "website" ? ds : []) {
    if (d.status !== "missing") continue;
    if (readingsTouch(d.key as DecisionKey)) continue;
    if (d.key === "contentWhen" && pts.some((p) => p.topic === "contentWho" && p.text.startsWith("Builder") && !pts.some((o) => o.topic === "contentWho" && o.text.startsWith("Client")))) continue;
    if (d.key === "contentWhen" && ds.find((x) => x.key === "contentWho")!.status === "missing") continue;
    const mq = MISSING_Q[d.key as DecisionKey];
    let text = mq.text;
    const sends = pts.find((p) => p.topic === "contentWho" && p.text.startsWith("Client"));
    if (d.key === "contentWhen" && sends) text = `By which date can you send the ${sends.text.replace(/^Client provides /, "")}?`;
    if (d.key === "contentWho" && ds.find((x) => x.key === "contentWhen")!.status === "missing") text = "Who will provide the text and photos for the website, and by which date?";
    const pay = pts.find((p) => p.feature && /payment|store/i.test(p.feature));
    if (d.key === "accounts" && pay) text = `You wrote “${pay.quote.text}”. ${text}`;
    qs.push({ id: `q-${d.key}`, priority: mq.p, text, about: { kind: "decision", key: d.key, topic: d.key }, order: 10000 + DECISIONS.findIndex((x) => x.key === d.key) });
  }

  qs.sort((x, y) => x.priority - y.priority || x.order - y.order);
  return { shown: qs.slice(0, max), hidden: qs.slice(max) };
}

function askFor(p: Point) {
  const term = p.quote.text;
  const v = term.toLowerCase();
  if (/simple|basic|minimal|sada|saada/.test(v)) return `By “${term}”, do you mean (a) only a few features, or (b) easy for your staff to update on their own?`;
  if (/asap|urgent|jaldi|quickly|soon|immediately|earliest|right away/.test(v)) return `You wrote “${term}”. Do you need (a) everything live on one date, or (b) the main pages first and the rest later?`;
  if (/user|easy|aasan/.test(v)) return `By “${term}”, do you mean (a) easy for visitors on their phones, or (b) easy for your staff to update?`;
  if (/professional/.test(v)) return `By “${term}”, do you mean (a) a formal business look, or (b) a proper setup such as your own domain email?`;
  if (/cheap|budget|afford|sasta|kam|econom/.test(v)) return `You wrote “${term}”. What budget do you have in mind for this project?`;
  if (/etc|so on|more|baaki|wagairah|vagaira|aur bhi|other/.test(v)) return `Your list ends with “${term}”. Is the list complete (a), or will there be more items (b)? If more, which ones?`;
  if (/seo|google/.test(v)) return `By “${term}”, do you mean (a) basic setup so Google can read the site, or (b) ongoing monthly work to rank higher?`;
  if (/attractive|beautiful|catch|premium|classy|sundar|acc?ha|achh?a|looking|fancy/.test(v)) return `You wrote “${term}”. Do you mean (a) a polished theme with good photos, or (b) custom visuals and animation?`;
  return `You wrote “${term}”. Do you mean (a) a clean ready-made theme with your logo and colours, or (b) a design made only for you?`;
}

export const TBC = "To be confirmed";

export interface BriefField { key: string; label: string; value: string; open: boolean; hint?: string }

/** Brief built only from confirmed points (and client choices). */
export function brief(a: Analysis): { fields: BriefField[]; checklist: { item: string; later?: boolean }[]; excluded: string[] } {
  if (a.type && a.type !== "website") return packBrief(a);
  const pts = a.points;
  const conf = (t: string) => pts.filter((p) => p.topic === t && (p.label === "confirmed" || p.readings?.chosen) && !p.excluded && !p.resolvedBy);
  const unc = (t: string) => pts.filter((p) => p.topic === t && p.label === "unclear" && !p.readings?.chosen && !p.resolvedBy);
  const chosenText = (p: Point) => (p.readings?.chosen ? `${p.readings[p.readings.chosen].title} (client chose “${p.readings.chosen}”)` : p.text);
  const field = (key: string, label: string, topic: string, fmt: (ps: Point[]) => string): BriefField => {
    const c = conf(topic);
    const u = unc(topic);
    return c.length ? { key, label, value: fmt(c), open: false } : { key, label, value: TBC, open: true, hint: u[0] ? `Client wrote “${u[0].quote.text}”` : undefined };
  };
  const pages = [...new Set(pts.filter((p) => p.topic === "pages" && p.label === "confirmed" && !p.excluded && !p.resolvedBy).flatMap((p) => p.pages ?? []))];
  const feats = pts.filter((p) => p.feature && !p.excluded && p.label === "confirmed" && !p.resolvedBy).filter((p, i, arr) => arr.findIndex((o) => o.feature === p.feature) === i);
  const deadlineConfirmed = conf("deadline").filter((p) => !p.readings);
  const fields: BriefField[] = [
    field("project", "Project", "project", (ps) => ps[0].text),
    a.conflicts.some((c) => c.kind === "pages" && !c.resolved) ? { key: "pages", label: "Pages", value: TBC, open: true, hint: "The request asks for one page and for several pages" }
    : pages.length ? { key: "pages", label: "Pages", value: pages.join(", "), open: false } : field("pages", "Pages", "pages", (ps) => ps.map((p) => p.text).join("; ")),
    feats.length ? { key: "features", label: "Features", value: feats.map((p) => p.feature + (p.addedLater ? " (added later)" : "")).join(", "), open: false } : { key: "features", label: "Features", value: TBC, open: true },
    field("contentWho", "Content", "contentWho", (ps) => ps.map((p) => p.text).join("; ")),
    field("contentWhen", "Content arrives", "contentWhen", (ps) => ps.map((p) => p.text.replace(/^Content arrives /, "")).join("; ")),
    deadlineConfirmed.length ? { key: "deadline", label: "Deadline", value: deadlineConfirmed.map((p) => p.text.replace(/^Website needed /, "")).map(cap).join("; ") + (conf("deadline").some((p) => p.readings) ? `. ${chosenText(conf("deadline").find((p) => p.readings)!)}` : ""), open: false, hint: unc("deadline")[0] ? `Also wrote “${unc("deadline")[0].quote.text}”` : undefined } : field("deadline", "Deadline", "deadline", (ps) => ps.map(chosenText).join("; ")),
    field("look", "Look", "look", (ps) => ps.map(chosenText).join("; ")),
    field("languages", "Languages", "languages", (ps) => ps[0].text.replace(/^Languages: /, "")),
    field("domain", "Domain and hosting", "domain", (ps) => ps[0].text),
  ];
  const d = decisions(pts, "website");
  if (d.find((x) => x.key === "accounts")!.status !== "notNeeded") fields.push(field("accounts", "Payment account", "accounts", (ps) => ps[0].text.replace(/^Payment account: /, "")));
  fields.push(field("revisions", "Rounds of changes", "revisions", (ps) => ps[0].text.replace(/^Rounds of changes: /, "")));
  const upd = conf("updates");
  const simpleB = pts.find((p) => p.readings?.chosen && /simple|basic|friendly/i.test(p.quote.text));
  fields.push(upd.length ? { key: "updates", label: "Who updates it", value: upd[0].text, open: false } : simpleB ? { key: "updates", label: "Who updates it", value: simpleB.readings!.chosen === "b" ? "Client’s staff, through an editing screen" : "Builder makes later changes", open: false } : { key: "updates", label: "Who updates it", value: TBC, open: true });
  fields.push(field("done", "Done means", "done", (ps) => ps[0].text.replace(/^Done when: /, "")));
  if (pts.some((p) => p.topic === "budget")) fields.push(field("budget", "Budget", "budget", (ps) => ps.map(chosenText).join("; ")));
  const scope = pts.find((p) => p.topic === "scope");
  if (scope) fields.push({ key: "scope", label: "Scope", value: scope.readings?.chosen === "a" ? "Only what is listed" : scope.readings?.chosen === "b" ? "More items to be named" : TBC, open: !scope.readings?.chosen, hint: `Client wrote “${scope.quote.text}”` });

  const checklist: { item: string; later?: boolean }[] = [
    ...pages.map((p) => ({ item: p === "Single page" ? "Single-page website" : p.startsWith("A page") ? p : `${p} page` })),
    ...feats.map((p) => ({ item: p.feature!, later: p.addedLater })),
  ];
  const simpleChose = pts.find((p) => p.readings?.chosen === "b" && /simple|basic|friendly/i.test(p.quote.text));
  if (simpleChose && !feats.some((p) => /admin/i.test(p.feature!))) checklist.push({ item: "Admin login and editing screen", later: false });
  const excluded = pts.filter((p) => p.excluded).map((p) => p.text.replace(/^Not needed:\s*/i, ""));
  return { fields, checklist, excluded };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const DELIVER: Record<string, string[]> = { app: ["appFeatures"], logo: ["concepts", "formats", "usage"], video: ["count", "subtitles"], event: ["services"] };

function packBrief(a: Analysis) {
  const type = a.type!;
  const pack = packFor(type);
  const pts = a.points.filter((p) => !p.resolvedBy && !p.excluded);
  const chosen = (p: Point) => (p.readings?.chosen ? `${p.readings[p.readings.chosen].title} (client chose “${p.readings.chosen}”)` : p.text);
  const proj = pts.find((p) => p.topic === "project");
  const fields: BriefField[] = [{ key: "project", label: "Project", value: proj ? proj.text : pack.name, open: false }];
  for (const d of pack.decisions) {
    const topic = d.core ?? `pk:${d.key}`;
    const c = pts.filter((p) => p.topic === topic && (p.label === "confirmed" || p.readings?.chosen));
    const u = pts.filter((p) => p.topic === topic && p.label === "unclear" && !p.readings?.chosen);
    fields.push(c.length ? { key: d.key, label: d.name, value: c.map((p) => (p.feature && p.origin === "rules" ? p.feature : chosen(p).replace(new RegExp(`^${d.name}: `), ""))).join("; "), open: false } : { key: d.key, label: d.name, value: TBC, open: true, hint: u[0] ? `Client wrote “${u[0].quote.text}”` : undefined });
  }
  for (const p of pts.filter((x) => x.readings && !x.readings.chosen)) fields.push({ key: `r-${p.id}`, label: `“${p.quote.text}”`, value: TBC, open: true, hint: "Two readings are open" });
  const checklist = (DELIVER[type] ?? []).flatMap((k) => pts.filter((p) => p.topic === `pk:${k}` && p.label === "confirmed").flatMap((p) => (p.feature ?? "").split(", ").map((v) => ({ item: `${pack.decisions.find((d) => d.key === k)!.name}: ${v}` }))));
  for (const p of pts.filter((x) => x.addedLater && x.feature)) checklist.push({ item: p.feature!, later: true } as { item: string; later?: boolean });
  return { fields, checklist, excluded: [] as string[] };
}

/** “Online booking” → “online booking”, but “WhatsApp” stays. */
export const lcFirst = (s: string) => s.split(" ").map((w, i) => (i === 0 && !/[A-Z].*[A-Z]/.test(w) ? w.charAt(0).toLowerCase() + w.slice(1) : w)).join(" ");

export function briefText(a: Analysis, edits: Record<string, string>, md: boolean) {
  const b = brief(a);
  const L: string[] = [];
  L.push(md ? "# Project brief" : "Project brief");
  L.push("");
  for (const f of b.fields) {
    const v = edits[f.key] ?? f.value;
    L.push(md ? `- **${f.label}:** ${v}` : `${f.label}: ${v}`);
  }
  if (b.excluded.length) L.push(md ? `- **Not included:** ${b.excluded.join(", ")}` : `Not included: ${b.excluded.join(", ")}`);
  L.push("");
  L.push(md ? "## Deliverables checklist" : "Deliverables checklist");
  if (!b.checklist.length) L.push(md ? "- [ ] Nothing confirmed yet" : "[ ] Nothing confirmed yet");
  for (const c of b.checklist) L.push(md ? `- [ ] ${c.item}${c.later ? " (added later)" : ""}` : `[ ] ${c.item}${c.later ? " (added later)" : ""}`);
  const qs = questions(a).shown;
  if (qs.length) {
    L.push("");
    L.push(md ? "## Open questions" : "Open questions");
    qs.forEach((q, i) => L.push(`${i + 1}. ${q.text}`));
  }
  return L.join("\n");
}

export function questionsMessage(qs: Question[]) {
  if (!qs.length) return "Thanks! Everything is clear. We can start.";
  return [
    "Hi! Thanks for the details. A few questions before we start:",
    "",
    ...qs.map((q, i) => `${i + 1}. ${q.text}`),
    "",
    "You can reply with the number, for example “2: b”.",
  ].join("\n");
}
