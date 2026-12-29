import { describe, expect, it } from "vitest";
import { analyze } from "../lib/analyze";

const T = new Date("2026-12-29");
const texts = (s: string) => analyze(s, T).points.map((p) => p.text);

describe("real client messages", () => {
  it("reads Hinglish pages, booking and a short budget", () => {
    const t = texts("mujhe apne restaurant ke liye website banwani hai jisme menu ho aur online table booking ho. budget 25k");
    expect(t).toContain("Pages: Menu");
    expect(t).toContain("Online booking");
    expect(t).toContain("Budget: 25k");
  });
  it("treats a page range as unclear and a photo date as content, not the deadline", () => {
    const a = analyze("can u make a portfolio site for me? 3-4 pages, dark theme, i will share my photos tomorrow", T);
    expect(a.points.find((p) => p.topic === "pages")?.label).toBe("unclear");
    expect(a.points.some((p) => p.text === "Dark theme")).toBe(true);
    expect(a.points.some((p) => p.topic === "deadline")).toBe(false);
  });
  it("does not turn a company name into a page", () => {
    expect(texts("Need a website for our services company, budget is tight").some((x) => x.startsWith("Pages"))).toBe(false);
  });
  it("finds app features written as verbs", () => {
    expect(texts("I need a mobile app for my gym. Members can book classes and pay monthly fees.")).toContain("Must-have features: booking, payments");
  });
  it("keeps every quote exact", () => {
    const s = "Need an e-commerce website for sarees. Payment gateway, COD, order tracking. Urgent!!";
    for (const p of analyze(s, T).points) expect(s.slice(p.quote.start, p.quote.end)).toBe(p.quote.text);
  });
});
