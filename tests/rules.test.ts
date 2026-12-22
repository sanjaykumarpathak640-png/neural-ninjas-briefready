import { describe, expect, it } from "vitest";
import { analyze } from "../lib/analyze";
import { brief, decisions, questions, TBC } from "../lib/derive";
import { checkAiPoints } from "../lib/evidence";
import { checkReply } from "../lib/reply";
import { SAMPLES, SAMPLE_REPLY } from "../lib/samples";

const today = new Date("2026-12-21");
const run = (id: string) => analyze(SAMPLES.find((s) => s.id === id)!.text, today);

describe("every quote is real", () => {
  for (const s of SAMPLES) it(s.name, () => {
    const a = analyze(s.text, today);
    for (const p of a.points) expect(s.text.slice(p.quote.start, p.quote.end)).toBe(p.quote.text);
  });
});

describe("coaching sample", () => {
  const a = run("coaching");
  it("confirms what is stated", () => {
    const conf = a.points.filter((p) => p.label === "confirmed").map((p) => p.text);
    expect(conf).toContain("Pages: Home, Courses, Faculty, Contact");
    expect(conf).toContain("Online fee payment");
    expect(conf).toContain("Website needed before 5 January");
  });
  it("gives two readings for the vague words", () => {
    expect(a.points.filter((p) => p.readings).map((p) => p.quote.text)).toEqual(["modern", "Simple rakhna", "ASAP"]);
  });
  it("never invents a value in the brief", () => {
    const f = brief(a).fields;
    expect(f.find((x) => x.key === "look")!.value).toBe(TBC);
    expect(f.find((x) => x.key === "languages")!.value).toBe(TBC);
  });
  it("asks about the payment account first", () => {
    expect(questions(a).shown[0].text).toMatch(/payment account/);
  });
});

describe("problem statement example", () => {
  const a = run("short");
  it("confirms only the website", () => {
    expect(a.points.filter((p) => p.label === "confirmed")).toHaveLength(1);
    expect(decisions(a.points).filter((d) => d.status === "missing").length).toBeGreaterThanOrEqual(8);
  });
});

describe("conflict check", () => {
  const a = run("clinic");
  it("finds one page vs many pages, and late content", () => {
    expect(a.conflicts.map((c) => c.kind)).toEqual(expect.arrayContaining(["pages", "timeline"]));
  });
  it("keeps the optional feature unclear", () => {
    expect(a.points.find((p) => p.feature === "WhatsApp or chat button")!.label).toBe("unclear");
  });
});

describe("evidence check", () => {
  const req = SAMPLES[0].text;
  it("removes made-up quotes, downgrades unsupported details and vague words", () => {
    const { log } = checkAiPoints(req, [
      { topic: "features", label: "confirmed", text: "Blog", quote: "add a blog" },
      { topic: "deadline", label: "confirmed", text: "Live on 28 December", quote: "Need it ASAP" },
      { topic: "look", label: "confirmed", text: "Modern design", quote: "modern" },
      { topic: "pages", label: "confirmed", text: "Faculty page", quote: "home, courses,  FACULTY" },
    ]);
    expect(log.map((l) => l.result)).toEqual(["removed", "downgraded", "downgraded", "kept"]);
  });
});

describe("change check", () => {
  it("sorts a reply into answers, changes and new work", () => {
    const a = run("coaching");
    const items = checkReply(a, questions(a).shown, SAMPLE_REPLY);
    const kinds = items.map((i) => i.kind);
    expect(kinds).toContain("answer");
    expect(kinds).toContain("change");
    expect(items.find((i) => i.kind === "new")!.text).toMatch(/Student login/);
    let b = a;
    for (const i of items) if (i.apply) b = i.apply(b);
    expect(brief(b).fields.find((f) => f.key === "pages")!.value).toContain("Programs");
  });
});
