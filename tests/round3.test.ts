import { describe, expect, it } from "vitest";
import { analyze } from "../lib/analyze";
import { brief, decisions, questions } from "../lib/derive";
import { detectType } from "../lib/packs";
import { review } from "../lib/review";
import { answersToReply, decode, encode } from "../lib/share";
import { checkReply } from "../lib/reply";
import { SAMPLES } from "../lib/samples";

const LOGO = "Need a logo for my cafe called Brew Bros, modern and minimal, 3 options. Will use it on Instagram and the signboard. Need PNG and SVG by 5 January.";
const APP = "Hame ek Android app chahiye apne tiffin service ke liye, jaldi. Login with OTP, orders and online payment. Admin panel bhi chahiye. Budget ₹40,000.";
const VIDEO = "Need someone to edit 4 YouTube videos every month, 8-10 minutes each, with subtitles and background music. I will send raw footage on Drive.";
const EVENT = "Planning my sister birthday party on 14 February at a banquet hall, around 80 guests. Need decoration, DJ and photography. Theme should be pink and gold.";

describe("project types", () => {
  it("detects the type", () => {
    expect([LOGO, APP, VIDEO, EVENT].map(detectType)).toEqual(["logo", "app", "video", "event"]);
    for (const s of SAMPLES) expect(detectType(s.text)).toBe("website");
  });
  it("uses the logo decisions and never invents values", () => {
    const a = analyze(LOGO, new Date("2026-12-29"));
    const f = Object.fromEntries(brief(a).fields.map((x) => [x.key, x.value]));
    expect(f.concepts).toBe("3 options");
    expect(f.formats).toBe("PNG, SVG");
    expect(f.budget).toBe("To be confirmed");
    for (const p of a.points) expect(LOGO.slice(p.quote.start, p.quote.end)).toBe(p.quote.text);
  });
  it("asks the app questions that matter", () => {
    const a = analyze(APP);
    expect(decisions(a.points, a.type).find((d) => d.key === "platforms")!.status).toBe("confirmed");
    expect(questions(a).shown.map((q) => q.text).join(" ")).toMatch(/publish the app/);
  });
  it("reads event facts", () => {
    const f = Object.fromEntries(brief(analyze(EVENT, new Date("2026-12-29"))).fields.map((x) => [x.key, x.value]));
    expect(f.guests).toBe("80 guests");
    expect(f.theme).toBe("pink and gold");
  });
  it("does not read 8-10 minutes as a date", () => {
    expect(analyze(VIDEO).points.some((p) => p.topic === "other")).toBe(false);
  });
});

describe("client answer link", () => {
  it("round-trips Hinglish text", () => {
    const x = { v: 1, ans: [{ n: 1, t: "Staff khud update karega ✓" }] };
    expect(decode(encode(x))).toEqual(x);
    expect(decode("not-a-link")).toBeNull();
  });
  it("turns answers into lines Change Check applies", () => {
    const a = analyze(SAMPLES[0].text);
    const asked = questions(a).shown;
    const text = answersToReply([{ n: 2, c: "b" }, { n: 4, t: "We already have a domain" }]);
    const items = checkReply(a, asked, text);
    expect(items.filter((i) => i.kind === "answer").length).toBe(2);
  });
});

describe("API", () => {
  it("returns brief, questions and quotes", () => {
    const r = review(SAMPLES[0].text);
    expect(r.type).toBe("website");
    expect(r.questions.length).toBeGreaterThan(0);
    expect(r.points.every((p) => SAMPLES[0].text.slice(p.start, p.end) === p.quote)).toBe(true);
  });
});
