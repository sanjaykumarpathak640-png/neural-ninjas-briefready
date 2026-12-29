"use client";

import { useEffect, useState } from "react";
import { decode, encode, type Answer, type BackPayload, type OutPayload } from "@/lib/share";

/** The page a client opens from the Client Answer Link. */
export default function AnswerPage() {
  const [data, setData] = useState<OutPayload | null | undefined>(undefined);
  const [ans, setAns] = useState<Record<number, Answer>>({});
  const [name, setName] = useState("");
  const [ok, setOk] = useState(false);
  const [back, setBack] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const m = location.hash.match(/[#&]d=([^&]+)/);
    setData(m ? decode<OutPayload>(m[1]) : null);
  }, []);

  if (data === undefined) return null;
  if (!data || !Array.isArray(data.q)) {
    return (
      <main className="wrap ans">
        <h1>This link is not complete</h1>
        <p>Ask the person who sent it to copy the whole link again.</p>
      </main>
    );
  }
  const set = (n: number, v: Partial<Answer>) => setAns((x) => ({ ...x, [n]: { ...x[n], ...v, n } }));
  const answered = data.q.filter((q) => ans[q.n]?.c || ans[q.n]?.t?.trim()).length;

  function make() {
    const payload: BackPayload = { v: 1, id: data!.id, name: name.trim(), at: new Date().toISOString(), ok, ans: data!.q.map((q) => ans[q.n] ?? { n: q.n }) };
    setBack(`${location.origin}/#reply=${encode(payload)}`);
  }

  return (
    <main className="wrap ans">
      <p className="small">BriefReady</p>
      <h1>A few questions about your project</h1>
      <p className="intro">{data.p}. Your answers help us agree on what will be built before work starts. It takes about two minutes.</p>
      <ol className="aq">
        {data.q.map((q) => (
          <li key={q.n}>
            <p className="qt">{q.t}</p>
            {q.a && q.b && (
              <div className="ab">
                {(["a", "b"] as const).map((k) => (
                  <button key={k} type="button" className={ans[q.n]?.c === k ? "on" : ""} aria-pressed={ans[q.n]?.c === k} onClick={() => set(q.n, { c: ans[q.n]?.c === k ? undefined : k })}>
                    <span className="letter">{k.toUpperCase()}</span>{k === "a" ? q.a : q.b}
                  </button>
                ))}
              </div>
            )}
            <label className="sr" htmlFor={`a${q.n}`}>Your answer to question {q.n}</label>
            <textarea id={`a${q.n}`} rows={2} placeholder={q.a ? "Or write your own answer" : "Your answer"} value={ans[q.n]?.t ?? ""} onChange={(e) => set(q.n, { t: e.target.value })} />
          </li>
        ))}
      </ol>
      <div className="card signoff">
        <label htmlFor="nm">Your name</label>
        <input id="nm" value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Rakesh Sharma" />
        <label className="check"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> I confirm these answers are correct and can be used in the project brief.</label>
        <button className="primary" disabled={!name.trim() || answered === 0} onClick={make}>Create my reply link</button>
        <p className="small">{answered} of {data.q.length} answered. Nothing is stored on a server: your answers are inside the link you send back.</p>
      </div>
      {back && (
        <div className="card done">
          <h2>Send this link back</h2>
          <p>Send it on WhatsApp or email to the person who asked you these questions.</p>
          <input readOnly value={back} onFocus={(e) => e.target.select()} aria-label="Your reply link" />
          <div className="row">
            <button className="primary" onClick={async () => { try { await navigator.clipboard.writeText(back); setCopied(true); } catch { setCopied(false); } }}>{copied ? "Copied" : "Copy link"}</button>
            <a className="ghost" href={`https://wa.me/?text=${encodeURIComponent("My answers for the project: " + back)}`} target="_blank" rel="noreferrer">Send on WhatsApp</a>
          </div>
        </div>
      )}
    </main>
  );
}
