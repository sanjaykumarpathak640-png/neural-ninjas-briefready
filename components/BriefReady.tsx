"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { analyze } from "@/lib/analyze";
import { TBC, brief, briefText, decisions, questions, questionsMessage } from "@/lib/derive";
import { checkAiPoints, type AiPoint, type EvidenceLog } from "@/lib/evidence";
import { checkReply, type ReplyItem } from "@/lib/reply";
import { SAMPLES, SAMPLE_REPLY } from "@/lib/samples";
import type { Analysis, Point, Question, Quote } from "@/lib/types";
import { PACKS, type ProjectType } from "@/lib/packs";
import { Hero, Proof, Sections } from "./Landing";
import { answersToReply, decode, encode, type BackPayload, type OutPayload } from "@/lib/share";

type Signoff = { name: string; at: string; ok: boolean };
const LINKS = "briefready-links-v1";
const loadLinks = (): Record<string, { asked: Question[]; request: string }> => { try { return JSON.parse(localStorage.getItem(LINKS) || "{}"); } catch { return {}; } };

type Tab = "review" | "brief" | "questions" | "reply";
type AiState = { status: "checking" | "off" | "ready" | "loading" | "done" | "error"; message?: string; log: EvidenceLog[] };

const STORE = "briefready-draft-v1";
const save = (v: unknown) => { try { localStorage.setItem(STORE, JSON.stringify(v)); } catch { /* storage can be off */ } };
const load = () => { try { const s = localStorage.getItem(STORE); return s ? JSON.parse(s) : null; } catch { return null; } };

/** A hand-written AI answer with planted mistakes, to show the evidence check at work. */
const EVIDENCE_TEST: AiPoint[] = [
  { topic: "features", label: "confirmed", text: "Admission enquiry form", quote: "fill an admission enquiry form" },
  { topic: "features", label: "confirmed", text: "Blog section for students", quote: "add a blog for students" },
  { topic: "deadline", label: "confirmed", text: "Pages go live on 28 December", quote: "Need it ASAP" },
  { topic: "look", label: "confirmed", text: "Modern design", quote: "modern" },
  { topic: "accounts", label: "confirmed", text: "Fees collected through Razorpay", quote: "online fees bhi le sake" },
];

export default function BriefReady() {
  const [request, setRequest] = useState(SAMPLES[0].text);
  const [analysis, setAnalysis] = useState<Analysis>(() => analyze(SAMPLES[0].text));
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<Tab>("review");
  const [selected, setSelected] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [useAi, setUseAi] = useState(true);
  const [ai, setAi] = useState<AiState>({ status: "checking", log: [] });
  const [reply, setReply] = useState("");
  const [replyItems, setReplyItems] = useState<ReplyItem[] | null>(null);
  const [replyPick, setReplyPick] = useState<Record<string, boolean>>({});
  const [history, setHistory] = useState<string[]>([]);
  const [testLog, setTestLog] = useState<EvidenceLog[] | null>(null);
  const [toast, setToast] = useState("");
  const [showAllQ, setShowAllQ] = useState(false);
  const aiAvailable = useRef(false);
  const [signoff, setSignoff] = useState<Signoff | null>(null);
  const [incoming, setIncoming] = useState<Signoff | null>(null);
  const [shareLink, setShareLink] = useState("");

  useEffect(() => {
    const d = load();
    if (d?.request && d?.analysis) {
      setRequest(d.request); setAnalysis(d.analysis); setEdits(d.edits ?? {}); setTicks(d.ticks ?? {}); setHistory(d.history ?? []); setSignoff(d.signoff ?? null);
    }
    // A client's reply link: #reply=...
    const m = location.hash.match(/[#&]reply=([^&]+)/);
    if (m) {
      const back = decode<BackPayload>(m[1]);
      window.history.replaceState(null, "", location.pathname);
      if (back && Array.isArray(back.ans)) {
        const snap = loadLinks()[back.id];
        const a: Analysis = d?.analysis ?? analyze(SAMPLES[0].text);
        const asked = snap?.asked ?? questions(a).shown;
        const text = answersToReply(back.ans);
        const items = checkReply(a, asked, text);
        setReply(text); setReplyItems(items); setReplyPick(Object.fromEntries(items.filter((i) => i.apply).map((i) => [i.id, true])));
        setIncoming({ name: back.name, at: back.at, ok: back.ok }); setTab("reply");
        if (!snap) setToast("This reply was made for questions from another browser. Check each line before applying.");
      }
    }
    fetch("/api/review").then((r) => r.json()).then((j) => { aiAvailable.current = !!j.ai; setAi((s) => ({ ...s, status: j.ai ? "ready" : "off" })); }).catch(() => setAi((s) => ({ ...s, status: "off" })));
  }, []);
  useEffect(() => {
    // A reply link opened in a tab that already shows BriefReady: reload to read it.
    const onHash = () => { if (location.hash.includes("reply=")) location.reload(); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => { save({ request, analysis, edits, ticks, history, signoff }); }, [request, analysis, edits, ticks, history, signoff]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 2200); return () => clearTimeout(t); }, [toast]);

  const ds = useMemo(() => decisions(analysis.points, analysis.type ?? "website"), [analysis]);
  const qs = useMemo(() => questions(analysis), [analysis]);
  const b = useMemo(() => brief(analysis), [analysis]);
  const needed = ds.filter((d) => d.status !== "notNeeded");
  const settled = needed.filter((d) => d.status === "confirmed").length;
  const ready = needed.length ? Math.round((settled / needed.length) * 100) : 0;
  const counts = {
    confirmed: analysis.points.filter((p) => p.label === "confirmed" && !p.resolvedBy).length,
    unclear: analysis.points.filter((p) => p.label === "unclear" && !p.readings?.chosen && !p.resolvedBy).length,
    missing: ds.filter((d) => d.status === "missing").length,
  };

  function makeShareLink() {
    const id = Math.random().toString(36).slice(2, 10);
    const proj = b.fields.find((f) => f.key === "project")?.value;
    const payload: OutPayload = { v: 1, id, p: proj && proj !== TBC ? proj : "Your project", q: qs.shown.map((q, i) => {
      const pt = q.about.kind === "reading" ? analysis.points.find((x) => x.id === (q.about as { pointId: string }).pointId) : undefined;
      return { n: i + 1, t: q.text, a: pt?.readings?.a.title, b: pt?.readings?.b.title };
    }) };
    const links = loadLinks();
    links[id] = { asked: qs.shown, request: analysis.request };
    try { localStorage.setItem(LINKS, JSON.stringify(links)); } catch { /* storage can be off */ }
    setShareLink(`${location.origin}/answer/#d=${encode(payload)}`);
  }

  const [tour, setTour] = useState<{ step: number; text: string } | null>(null);
  const tourRun = useRef(0);
  async function runTour() {
    const id = ++tourRun.current;
    const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));
    const alive = () => tourRun.current === id;
    const show = (sel: string) => document.querySelector(sel)?.scrollIntoView({ behavior: "smooth", block: "center" });
    const a0 = analyze(SAMPLES[0].text);
    const asked = questions(a0).shown;
    const steps: [string, () => void][] = [
      ["A real client message, pasted exactly as it came. Green is agreed, yellow is vague.", () => { runReview(SAMPLES[0].text); goTool(); }],
      ["Vague words become two real options. The client picks one; nothing is guessed.", () => show(".reading")],
      ["Parts of the request that clash are shown side by side, with one question.", () => show(".conflict")],
      ["Seven questions, most important first, ready to paste into WhatsApp.", () => { setTab("questions"); goTool(); }],
      ["Or send one link. The client answers on their phone and confirms with their name.", () => { document.querySelector<HTMLButtonElement>(".linkbox .primary")?.click(); setTimeout(() => show(".linkbox"), 100); }],
      ["The client replies in Hinglish. Each line is sorted: answer, change, or new work.", () => { setTab("reply"); setReply(SAMPLE_REPLY); const items = checkReply(a0, asked, SAMPLE_REPLY); setReplyItems(items); setReplyPick(Object.fromEntries(items.filter((i) => i.apply).map((i) => [i.id, true]))); goTool(); }],
      ["The brief updates and readiness goes up. Every line still traces back to the client’s words.", () => { const items = checkReply(a0, asked, SAMPLE_REPLY); let a = a0; for (const it of items) if (it.apply) a = it.apply(a); setAnalysis(a); setReplyItems(null); setReply(""); setHistory(items.filter((i) => i.apply).map((i) => i.text)); setTab("brief"); goTool(); }],
    ];
    for (let i = 0; i < steps.length; i++) {
      if (!alive()) return;
      setTour({ step: i + 1, text: steps[i][0] });
      steps[i][1]();
      await wait(i === 0 ? 4200 : 4600);
    }
    if (alive()) { setTour(null); setToast("Tour finished. Try your own request."); }
  }

  function goTool() {
    setTimeout(() => document.getElementById("tool")?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  }
  function startNew() {
    setEditing(true); setRequest(""); goTool();
    setTimeout(() => document.getElementById("req")?.focus(), 450);
  }

  async function runReview(text: string, type?: ProjectType) {
    const a = analyze(text, new Date(), type);
    setRequest(text); setAnalysis(a); setEditing(false); setSelected(null); setEdits({}); setTicks({}); setReplyItems(null); setHistory([]); setTab("review"); setTestLog(null); setSignoff(null); setIncoming(null); setShareLink("");
    if (!(useAi && aiAvailable.current)) { setAi((s) => ({ ...s, status: aiAvailable.current ? "ready" : "off", log: [] })); return; }
    setAi({ status: "loading", log: [] });
    try {
      const r = await fetch("/api/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ request: text }) });
      const j = await r.json();
      if (!r.ok) { setAi({ status: "error", message: j.error, log: [] }); return; }
      // Map AI quotes back to the original words, and drop what the rules already found.
      const asPoints = (j.points as Point[]).map((p) => ({ topic: p.topic, label: p.label, text: p.text, quote: p.quote.text })) as AiPoint[];
      const { kept, log } = checkAiPoints(text, asPoints, a.points);
      const serverLog = (j.log as EvidenceLog[]).filter((l) => l.result === "removed");
      setAnalysis((cur) => (cur.request === text ? { ...cur, points: [...cur.points, ...kept.map((k, i) => ({ ...k, id: `ai-${i}` }))].sort((x, y) => x.quote.start - y.quote.start) } : cur));
      setAi({ status: "done", log: [...serverLog, ...log], message: j.masked ? "Phone numbers and emails were hidden before the text went to the AI." : undefined });
    } catch {
      setAi({ status: "error", message: "Could not reach the AI. The rules review still works.", log: [] });
    }
  }

  function updatePoint(id: string, patch: Partial<Point> | null) {
    setAnalysis((a) => ({ ...a, points: patch === null ? a.points.filter((p) => p.id !== id) : a.points.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
  }
  function choose(id: string, ch: "a" | "b" | undefined) {
    setAnalysis((a) => ({ ...a, points: a.points.map((p) => (p.id === id && p.readings ? { ...p, readings: { ...p.readings, chosen: ch, answer: undefined } } : p)) }));
  }
  function settle(id: string, v: boolean) {
    setAnalysis((a) => ({ ...a, conflicts: a.conflicts.map((c) => (c.id === id ? { ...c, resolved: v } : c)) }));
  }
  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); setToast(`${what} copied`); } catch { setToast("Copy failed. Select the text and copy it yourself."); }
  }
  function select(id: string) {
    setSelected(id);
    setTimeout(() => document.querySelector(".req .sel")?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 30);
  }

  const readings = analysis.points.filter((p) => p.readings && !p.resolvedBy);
  const openConflicts = analysis.conflicts;
  const listed = analysis.points.filter((p) => !p.readings && !p.resolvedBy);

  return (
    <div className="app">
      <header className="top">
        <div className="wrap topin">
          <a className="mark" href="/">BriefReady</a>
          <nav className="topnav" aria-label="Sections"><a href="#tool">Try it</a><a href="#how">How it works</a><a href="#features">Features</a><a href="/developers/">API and MCP</a></nav>
          <span className={`aichip ${ai.status}`} role="status">
            {ai.status === "checking" ? "Checking AI…" : ai.status === "off" ? "Rules only: your text stays in this browser" : ai.status === "loading" ? "AI is reading the request…" : ai.status === "error" ? "AI unavailable: rules result shown" : useAi ? "AI reading on" : "Rules only"}
          </span>
        </div>
      </header>

      <Hero onStart={startNew} onSample={() => { runReview(SAMPLES[0].text); goTool(); }} onTour={runTour} />
      <Proof />

      <section className="hero" id="tool">
        <div className="wrap">
          <h2 className="toolh">Try it now</h2>
          <p>The coaching example below is already reviewed. Pick another sample or paste your own client message.</p>
          <div className="samples">
            <span>Samples:</span>
            {SAMPLES.map((s) => (
              <button key={s.id} className={request === s.text ? "on" : ""} onClick={() => runReview(s.text)}>{s.name}</button>
            ))}
          </div>
        </div>
      </section>

      <main className="wrap work">
        <section className="left" aria-label="Client request">
          <div className="card reqcard">
            <div className="cardhead">
              <h2>Client’s request</h2>
              {!editing && <button className="ghost" onClick={() => { setEditing(true); }}>Paste a new request</button>}
            </div>
            {!editing && (
              <div className="typesel">
                <label htmlFor="ptype">Project type</label>
                <select id="ptype" value={analysis.type ?? "website"} onChange={(e) => runReview(analysis.request, e.target.value as ProjectType)}>
                  {PACKS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <span className="small">Found from the request. Change it if it is wrong.</span>
              </div>
            )}
            {editing ? (
              <form onSubmit={(e) => { e.preventDefault(); if (request.trim()) runReview(request); }}>
                <label className="sr" htmlFor="req">Client’s request</label>
                <textarea id="req" value={request} onChange={(e) => setRequest(e.target.value)} placeholder="Paste the client’s WhatsApp message or email here." rows={11} autoFocus maxLength={5000} />
                <div className="row">
                  <span className="small">{request.length} / 5000</span>
                  {aiAvailable.current && (
                    <label className="check"><input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} /> Deeper reading with AI</label>
                  )}
                </div>
                {aiAvailable.current && useAi && <p className="small">The text is sent to Google’s Gemini. Phone numbers and emails are hidden first. Untick to keep it in your browser.</p>}
                <div className="row">
                  <button type="submit" className="primary" disabled={!request.trim()}>Review request</button>
                  <button type="button" className="ghost" onClick={() => { setRequest(analysis.request); setEditing(false); }}>Cancel</button>
                </div>
              </form>
            ) : (
              <>
                <RequestView text={analysis.request} points={analysis.points} selected={selected} onPick={select} />
                <p className="legend"><span className="chip c">Confirmed</span> stated by the client <span className="chip u">Unclear</span> stated, but vague. Click any highlight to see its point.</p>
              </>
            )}
          </div>
          <div className="card meter" aria-live="polite">
            <div className="mtop"><b>Brief readiness</b><span className="pct">{ready}%</span></div>
            <div className="mbar" role="progressbar" aria-valuenow={ready} aria-valuemin={0} aria-valuemax={100} aria-label="Brief readiness"><i style={{ width: `${ready}%` }} /></div>
            <p className="small">{settled} of {needed.length} decisions settled. {ready >= 100 ? "Ready to quote and start." : ready >= 60 ? "Nearly there: send the remaining questions." : "Not ready to quote yet: send the questions first."}</p>
          </div>
          <div className="card tally" aria-live="polite">
            <div><b>{counts.confirmed}</b><span>Confirmed</span></div>
            <div><b>{counts.unclear}</b><span>Unclear</span></div>
            <div><b>{counts.missing}</b><span>Missing decisions</span></div>
          </div>
        </section>

        <section className="right">
          <nav className="tabs" role="tablist" aria-label="Steps">
            {([["review", "Review"], ["brief", "Brief and checklist"], ["questions", "Questions"], ["reply", "Client reply"]] as [Tab, string][]).map(([k, l], i) => (
              <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}><span className="n">{i + 1}</span>{l}{k === "questions" && <span className="badge">{qs.shown.length}</span>}</button>
            ))}
          </nav>

          {tab === "review" && (
            <div role="tabpanel">
              {ai.status === "error" && <p className="note warn">{ai.message}</p>}
              {ai.message && ai.status === "done" && <p className="note">{ai.message}</p>}

              {readings.length > 0 && (
                <section className="block">
                  <h3>Two readings</h3>
                  <p className="intro">These words can mean two different projects. Neither reading goes into the brief until the client picks one.</p>
                  {readings.map((p) => <ReadingCard key={p.id} p={p} onChoose={choose} onPick={select} />)}
                </section>
              )}

              {openConflicts.length > 0 && (
                <section className="block">
                  <h3>Conflict check</h3>
                  <p className="intro">Parts of the request that may not fit together. BriefReady asks; it does not pick a side.</p>
                  {openConflicts.map((c) => (
                    <div key={c.id} className={`conflict ${c.resolved ? "done" : ""}`}>
                      <div className="pair">
                        <button className="qbtn" onClick={() => { const p = analysis.points.find((x) => x.quote.start === c.quotes[0].start); if (p) select(p.id); }}>“{c.quotes[0].text}”</button>
                        <span className="vs" aria-hidden>and</span>
                        <button className="qbtn" onClick={() => { const p = analysis.points.find((x) => x.quote.start === c.quotes[1].start); if (p) select(p.id); }}>“{c.quotes[1].text}”</button>
                      </div>
                      <p>{c.explain}</p>
                      <div className="row"><span className="small">Question: {c.question}</span><button className="ghost" onClick={() => settle(c.id, !c.resolved)}>{c.resolved ? "Mark as open" : "Mark as settled"}</button></div>
                    </div>
                  ))}
                </section>
              )}

              <section className="block">
                <h3>Points found</h3>
                <p className="intro">Each point shows the client’s words. Change a label or remove a point if BriefReady got it wrong.</p>
                {(["confirmed", "unclear"] as const).map((lab) => {
                  const list = listed.filter((p) => p.label === lab);
                  if (!list.length) return null;
                  return (
                    <ul key={lab} className="points">
                      {list.map((p) => (
                        <li key={p.id} className={selected === p.id ? "sel" : ""}>
                          <span className={`chip ${lab === "confirmed" ? "c" : "u"}`}>{lab === "confirmed" ? "Confirmed" : "Unclear"}</span>
                          <div className="pt">
                            <button className="pttext" onClick={() => select(p.id)}>{p.text}</button>
                            <span className="from">{p.quote.source === "reply" ? "From the client’s reply: " : "From: "}“{p.quote.text}”{p.reason && <>. {p.reason}</>}{p.origin === "ai" && <span className="tag">AI suggestion</span>}{p.origin === "client" && <span className="tag">Client reply</span>}{p.addedLater && <span className="tag">Added later</span>}</span>
                          </div>
                          <div className="ptact">
                            <label className="sr" htmlFor={`l-${p.id}`}>Label</label>
                            <select id={`l-${p.id}`} value={p.label} onChange={(e) => updatePoint(p.id, { label: e.target.value as Point["label"], origin: p.origin === "rules" ? "user" : p.origin })}>
                              <option value="confirmed">Confirmed</option>
                              <option value="unclear">Unclear</option>
                            </select>
                            <button className="x" aria-label={`Remove point: ${p.text}`} onClick={() => updatePoint(p.id, null)}>Remove</button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  );
                })}
              </section>

              <section className="block">
                <h3>Twelve decisions</h3>
                <p className="intro">Decisions a small website project normally needs. <span className="chip m">Missing</span> means the request does not mention it at all.</p>
                <div className="grid12">
                  {ds.map((d) => (
                    <div key={d.key} className={`dec ${d.status}`}>
                      <span>{d.name}</span>
                      <em>{d.status === "notNeeded" ? "Not needed so far" : d.status === "confirmed" ? "Confirmed" : d.status === "unclear" ? "Unclear" : "Missing"}</em>
                    </div>
                  ))}
                </div>
              </section>

              <section className="block">
                <h3>Evidence check</h3>
                <p className="intro">Every AI point is tested by our code before you see it. The quote must be in the request, its numbers, dates and names must be in the quote, and a vague word cannot be Confirmed.</p>
                {ai.log.length > 0 && <LogTable log={ai.log} title="This request" />}
                {ai.status === "off" && <p className="small">The AI path is not switched on for this site, so every point above came from our rules.</p>}
                <button className="ghost" onClick={() => setTestLog(checkAiPoints(SAMPLES[0].text, EVIDENCE_TEST).log)}>Run the test case</button>
                {testLog && <LogTable log={testLog} title="Test case: an AI answer for the coaching sample, written by us with four planted mistakes" />}
              </section>
            </div>
          )}

          {tab === "brief" && (
            <div role="tabpanel" className="printable">
              <div className="cardhead">
                <h3>Project brief</h3>
                <div className="row">
                  <button className="ghost" onClick={() => copy(briefText(analysis, edits, false) + (signoff ? `\n\nConfirmed by client: ${signoff.name}, ${new Date(signoff.at).toLocaleString()}` : ""), "Brief")}>Copy as text</button>
                  <button className="ghost" onClick={() => copy(briefText(analysis, edits, true) + (signoff ? `\n\n**Confirmed by client:** ${signoff.name}, ${new Date(signoff.at).toLocaleString()}` : ""), "Brief")}>Copy as Markdown</button>
                  <button className="ghost" onClick={() => window.print()}>Print or save as PDF</button>
                </div>
              </div>
              <p className="intro">Built only from confirmed points. Anything the client has not settled reads “{TBC}”. You can edit every field.</p>
              <table className="brief">
                <tbody>
                  {b.fields.map((f) => {
                    const v = edits[f.key] ?? f.value;
                    return (
                      <tr key={f.key}>
                        <th scope="row"><label htmlFor={`f-${f.key}`}>{f.label}</label></th>
                        <td>
                          <textarea rows={1} id={`f-${f.key}`} className={v === TBC ? "tbc" : ""} value={v} onChange={(e) => setEdits((x) => ({ ...x, [f.key]: e.target.value }))} />
                          {f.hint && v === TBC && <span className="hint">{f.hint}</span>}
                          {edits[f.key] !== undefined && edits[f.key] !== f.value && <span className="hint">Edited by you. <button className="link" onClick={() => setEdits((x) => { const y = { ...x }; delete y[f.key]; return y; })}>Undo</button></span>}
                        </td>
                      </tr>
                    );
                  })}
                  {b.excluded.length > 0 && <tr><th scope="row">Not included</th><td>{b.excluded.join(", ")}</td></tr>}
                </tbody>
              </table>
              <h3>Deliverables checklist</h3>
              {b.checklist.length === 0 ? <p className="small">Nothing confirmed yet. Send the questions first.</p> : (
                <ul className="checklist">
                  {b.checklist.map((c) => (
                    <li key={c.item}><label><input type="checkbox" checked={!!ticks[c.item]} onChange={(e) => setTicks((t) => ({ ...t, [c.item]: e.target.checked }))} /> {c.item}{c.later && <span className="tag">Added later</span>}</label></li>
                  ))}
                </ul>
              )}
              {signoff && <p className="banner"><b>Confirmed by client:</b> {signoff.name}, {new Date(signoff.at).toLocaleString()}</p>}
              {history.length > 0 && (<><h3>Changes after the first brief</h3><ul className="hist">{history.map((h, i) => <li key={i}>{h}</li>)}</ul></>)}
            </div>
          )}

          {tab === "questions" && (
            <div role="tabpanel">
              <div className="cardhead">
                <h3>Questions for the client</h3>
                <button className="primary" onClick={() => copy(questionsMessage(qs.shown), "Questions")}>Copy for WhatsApp or email</button>
              </div>
              <p className="intro">Questions that stop work from starting come first, then those that change the amount of work, then the rest. At most seven.</p>
              {qs.shown.length === 0 ? <p>Nothing is open. You can start.</p> : (
                <ol className="qs">
                  {qs.shown.map((q) => <li key={q.id}><span className={`pri p${q.priority}`}>{q.priority === 1 ? "Blocks the start" : q.priority === 2 ? "Changes the work" : "Good to settle"}</span>{q.text}</li>)}
                </ol>
              )}
              {qs.hidden.length > 0 && (
                <>
                  <button className="link" onClick={() => setShowAllQ((v) => !v)}>{showAllQ ? "Hide" : "Show"} {qs.hidden.length} more question{qs.hidden.length > 1 ? "s" : ""}</button>
                  {showAllQ && <ol className="qs" start={8}>{qs.hidden.map((q) => <li key={q.id}>{q.text}</li>)}</ol>}
                </>
              )}
              <h3>Message preview</h3>
              <pre className="msg">{questionsMessage(qs.shown)}</pre>
              <div className="linkbox">
                <h3>Client Answer Link</h3>
                <p className="intro">Send one link instead. The client answers on their phone, picks A or B for vague words, confirms with their name, and sends a reply link back. Opening that reply link here fills in Change Check.</p>
                <button className="primary" disabled={!qs.shown.length} onClick={makeShareLink}>Create client answer link</button>
                {shareLink && (<>
                  <input readOnly value={shareLink} onFocus={(e) => e.target.select()} aria-label="Client answer link" />
                  <div className="row">
                    <button className="ghost" onClick={() => copy(shareLink, "Link")}>Copy link</button>
                    <a className="ghost" href={shareLink} target="_blank" rel="noreferrer">Open as the client</a>
                    <a className="ghost" href={`https://wa.me/?text=${encodeURIComponent("A few questions before we start your project: " + shareLink)}`} target="_blank" rel="noreferrer">Send on WhatsApp</a>
                  </div>
                  <p className="small">Answers travel inside the links. Nothing is stored on a server. Open the client’s reply link in this same browser.</p>
                </>)}
              </div>
            </div>
          )}

          {tab === "reply" && (
            <div role="tabpanel">
              {incoming && (
                <div className="banner" role="status">
                  <b>Answers received from {incoming.name || "the client"}</b>, {new Date(incoming.at).toLocaleString()}. {incoming.ok ? "The client confirmed these answers." : "The client did not tick the confirmation box."} Check the lines below, then apply them.
                </div>
              )}
              <h3>Change check</h3>
              <p className="intro">Paste what the client wrote back. BriefReady sorts each line into an answer, a change to something agreed, or new work. Nothing changes until you apply it.</p>
              <label className="sr" htmlFor="reply">Client’s reply</label>
              <textarea id="reply" rows={5} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="For example: 2: b. We already have a domain. Also add a student login." />
              <div className="row">
                <button className="primary" disabled={!reply.trim()} onClick={() => { const items = checkReply(analysis, qs.shown, reply); setReplyItems(items); setReplyPick(Object.fromEntries(items.filter((i) => i.apply).map((i) => [i.id, true]))); }}>Check reply</button>
                {analysis.request === SAMPLES[0].text && <button className="link" onClick={() => setReply(SAMPLE_REPLY)}>Use a sample reply</button>}
              </div>
              {replyItems && (
                <>
                  <ul className="replies">
                    {replyItems.map((it) => (
                      <li key={it.id} className={it.kind}>
                        <span className={`chip k-${it.kind}`}>{it.kind === "answer" ? "Answer" : it.kind === "change" ? "Change" : it.kind === "new" ? "New work" : "No action"}</span>
                        <div className="pt"><span>{it.text}</span><span className="from">“{it.quote.text}”</span></div>
                        {it.apply && <label className="check"><input type="checkbox" checked={!!replyPick[it.id]} onChange={(e) => setReplyPick((x) => ({ ...x, [it.id]: e.target.checked }))} /> Apply</label>}
                      </li>
                    ))}
                  </ul>
                  {replyItems.some((i) => i.kind === "new") && <p className="note">New work was not in the first request. Agree a price and date for it before you build it.</p>}
                  <button className="primary" disabled={!replyItems.some((i) => i.apply && replyPick[i.id])} onClick={() => {
                    let a = analysis; const done: string[] = [];
                    for (const it of replyItems) if (it.apply && replyPick[it.id]) { a = it.apply(a); done.push(`${it.kind === "new" ? "New work" : it.kind === "change" ? "Change" : "Answer"}: ${it.text.replace(/^New work, not in the first request: /, "")}`); }
                    if (incoming) { done.push(`Client answers from ${incoming.name || "the client"} (${new Date(incoming.at).toLocaleDateString()})${incoming.ok ? ", confirmed by the client" : ""}`); if (incoming.ok) setSignoff(incoming); setIncoming(null); }
                    setAnalysis(a); setHistory((h) => [...h, ...done]); setReplyItems(null); setReply(""); setTab("brief"); setToast("Brief updated");
                  }}>Apply selected to the brief</button>
                </>
              )}
            </div>
          )}
        </section>
      </main>

      <Sections onStart={startNew} />

      <footer className="wrap foot">
        <p>BriefReady by Neural Ninjas: Muskan Kumari, Ayush Kumar, Dilasha Paul, Aayushi, Sejal Tiwari and Khushi. CodeUnited India 2026. No sign-in; drafts stay in your browser.</p>
      </footer>
      {toast && <div className="toast" role="status">{toast}</div>}
      {tour && (
        <div className="tourbar" role="status" aria-live="polite">
          <span className="tstep">{tour.step} / 7</span>
          <span className="ttext">{tour.text}</span>
          <button className="ghost inv" onClick={() => { tourRun.current++; setTour(null); }}>Stop tour</button>
        </div>
      )}
    </div>
  );
}

function RequestView({ text, points, selected, onPick }: { text: string; points: Point[]; selected: string | null; onPick: (id: string) => void }) {
  const marks = points.filter((p) => p.quote.source === "request" && p.quote.end <= text.length && text.slice(p.quote.start, p.quote.end) === p.quote.text && !p.resolvedBy);
  const cuts = [...new Set([0, text.length, ...marks.flatMap((m) => [m.quote.start, m.quote.end])])].sort((a, b) => a - b);
  const out: React.ReactNode[] = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const s = cuts[i], e = cuts[i + 1];
    const cover = marks.filter((m) => m.quote.start <= s && m.quote.end >= e).sort((a, b) => (a.quote.end - a.quote.start) - (b.quote.end - b.quote.start));
    const seg = text.slice(s, e);
    if (!cover.length) { out.push(seg); continue; }
    const unclear = cover.some((m) => m.label === "unclear" && !m.readings?.chosen);
    const isSel = cover.some((m) => m.id === selected);
    out.push(<mark key={s} className={`${unclear ? "u" : "c"}${isSel ? " sel" : ""}`} onClick={() => onPick(cover[0].id)}>{seg}</mark>);
  }
  return <p className="req">{out}</p>;
}

function ReadingCard({ p, onChoose, onPick }: { p: Point; onChoose: (id: string, ch: "a" | "b" | undefined) => void; onPick: (id: string) => void }) {
  const r = p.readings!;
  return (
    <div className={`reading ${r.chosen ? "chosen" : ""}`}>
      <div className="rq"><span>The client wrote</span> <button className="qbtn" onClick={() => onPick(p.id)}>“{p.quote.text}”</button></div>
      <div className="rpair">
        {(["a", "b"] as const).map((k) => (
          <div key={k} className={`ropt ${r.chosen === k ? "pick" : r.chosen ? "dim" : ""}`}>
            <h4><span className="letter">{k.toUpperCase()}</span>{r[k].title}</h4>
            <p>{r[k].detail}</p>
            <p className="small">What it changes: {r[k].changes}</p>
            {!r.chosen && <button className="ghost" onClick={() => onChoose(p.id, k)}>Client chose {k.toUpperCase()}</button>}
          </div>
        ))}
      </div>
      <div className="rfoot">
        {r.chosen ? (
          <>Client chose {r.chosen.toUpperCase()}{r.answer && <> : “{r.answer.text}”</>}. This now goes into the brief. <button className="link" onClick={() => onChoose(p.id, undefined)}>Undo</button></>
        ) : "Possible meanings, not in the request. Ask the client, then record their choice."}
      </div>
    </div>
  );
}

function LogTable({ log, title }: { log: EvidenceLog[]; title: string }) {
  return (
    <div className="log">
      <p className="small"><b>{title}</b></p>
      <table>
        <thead><tr><th>AI point</th><th>Quote it gave</th><th>Result</th></tr></thead>
        <tbody>
          {log.map((l, i) => (
            <tr key={i}><td>{l.text}</td><td>“{l.quote}”</td><td><span className={`res ${l.result}`}>{l.result === "kept" ? "Kept" : l.result === "downgraded" ? "Made Unclear" : l.result === "removed" ? "Removed" : "Already found"}</span> {l.reason}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type { Quote };
