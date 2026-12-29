"use client";

/** Landing sections around the tool. All copy is ours; the demo is drawn with plain HTML and CSS. */

export function Hero({ onStart, onSample, onTour }: { onStart: () => void; onSample: () => void; onTour: () => void }) {
  return (
    <section className="lhero">
      <div className="wrap lhero-in">
        <div className="lh-copy">
          <h1>Turn a vague client message into a brief both sides agree on.</h1>
          <p>BriefReady quotes the client’s own words, flags what is vague, lists what nobody has decided, and writes the questions to send back. Works with English and Hinglish. No sign-up.</p>
          <div className="lh-cta">
            <button className="primary big" onClick={onStart}>Review a request</button>
            <button className="ghost big" onClick={onTour}>Watch a 30-second tour</button>
          </div>
          <button className="link lh-sample" onClick={onSample}>Or open the coaching example</button>
        </div>
        <div className="lh-demo" aria-label="Example: a client message being reviewed">
          <div className="bubble">
            <span className="who">Client, on WhatsApp</span>
            <p>
              Hi, we need a <mark className="u d1">modern</mark> <mark className="c d2">website for our coaching classes</mark>. <mark className="c d3">Home, Courses, Faculty and Contact pages</mark>. <mark className="u d4">Simple rakhna</mark>, but <mark className="c d5">online fees bhi le sake</mark>. Need it <mark className="u d6">ASAP</mark>, <mark className="c d6">before 5 January</mark>.
            </p>
          </div>
          <div className="lh-result">
            <span className="chip c d7">4 confirmed</span>
            <span className="chip u d7">3 unclear</span>
            <span className="chip m d7">8 decisions missing</span>
          </div>
          <div className="mini-read d8">
            <p><b>“Simple rakhna”</b> can mean two projects</p>
            <div><span><i>A</i> Few features</span><span><i>B</i> Easy for staff to run</span></div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Proof() {
  return (
    <div className="proof">
      <div className="wrap proof-in">
        <div><b>5</b><span>project types: website, app, logo, video, event</span></div>
        <div><b>100%</b><span>of confirmed points carry the client’s exact words</span></div>
        <div><b>0</b><span>details invented: open items stay “To be confirmed”</span></div>
        <div><b>7</b><span>questions at most, the most important first</span></div>
      </div>
    </div>
  );
}

export function Sections({ onStart }: { onStart: () => void }) {
  return (
    <>
      <section className="lsec" id="how">
        <div className="wrap">
          <h2>From message to agreement in four moves</h2>
          <ol className="steps4">
            <li><b>Paste</b><span>Drop in the WhatsApp message or email, exactly as the client sent it.</span></li>
            <li><b>Review</b><span>Every point is labelled and tied to the client’s words. Vague words get two possible meanings.</span></li>
            <li><b>Ask</b><span>Copy the ordered questions, or send one answer link the client fills in on their phone.</span></li>
            <li><b>Agree</b><span>The client’s answers update the brief, with their name and the time on record.</span></li>
          </ol>
        </div>
      </section>

      <section className="lsec alt" id="features">
        <div className="wrap">
          <h2>Three things a plain checklist cannot do</h2>
          <div className="feat3">
            <article>
              <div className="fvis">
                <p className="fq">The client wrote <mark className="u">“modern”</mark></p>
                <div className="fab"><span><i>A</i> Ready-made theme</span><span><i>B</i> Design made only for you</span></div>
              </div>
              <h3>Two Readings</h3>
              <p>A vague word is shown as two real options with what each one changes in the work. The client picks; nothing is guessed.</p>
            </article>
            <article>
              <div className="fvis phone-mini">
                <span className="pm-top">A few questions about your project</span>
                <span className="pm-q">By “simple”, do you mean…</span>
                <span className="pm-opt on"><i>B</i> Easy for staff to update</span>
                <span className="pm-btn">Create my reply link</span>
              </div>
              <h3>Client Answer Link</h3>
              <p>One link instead of ten messages. The client answers on their phone and confirms with their name. Nothing is stored on a server.</p>
            </article>
            <article>
              <div className="fvis types">
                {["Website", "Mobile app", "Logo and branding", "Video editing", "Event"].map((t) => <span key={t}>{t}</span>)}
              </div>
              <h3>Five project types</h3>
              <p>A logo request is asked about file formats and concepts; an event about guests and venue. The type is found for you.</p>
            </article>
          </div>
          <div className="feat-more">
            <div><h3>Conflict Check</h3><p>“One-page site” and “separate pages for each course” in the same message? Both quotes are shown with one question.</p></div>
            <div><h3>Change Check</h3><p>Paste the client’s reply. Each line is sorted into an answer, a change to something agreed, or new work to price.</p></div>
          </div>
        </div>
      </section>

      <section className="lsec" id="trust">
        <div className="wrap trust">
          <div>
            <h2>No quote, no confirmation</h2>
            <p>Every point must point to words the client actually wrote. If an AI suggestion quotes something that is not in the message, it is thrown out. If a date or name is missing from its quote, it becomes Unclear.</p>
            <p className="small">The review runs in your browser. Drafts stay on your device. AI reading is optional and hides phone numbers and emails first.</p>
          </div>
          <table className="trust-t">
            <thead><tr><th>Suggested point</th><th>Result</th></tr></thead>
            <tbody>
              <tr><td>Admission enquiry form<span>“fill an admission enquiry form”</span></td><td><b className="k">Kept</b></td></tr>
              <tr><td>Blog for students<span>“add a blog for students”</span></td><td><b className="r">Removed</b> not in the message</td></tr>
              <tr><td>Live on 28 December<span>“Need it ASAP”</span></td><td><b className="w">Unclear</b> date not in quote</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="lsec dark" id="developers">
        <div className="wrap devband">
          <div>
            <h2>Built for tools too</h2>
            <p>The same review comes as JSON: an HTTP endpoint in the code, an MCP server for AI assistants, and a live demo on the guide page.</p>
            <a className="ghost inv" href="/developers/">See the API and MCP guide</a>
          </div>
          <pre>{`POST /api/v1/review
{ "request": "Need a logo, 3 options" }

→ { "type": "logo",
    "brief": { "Number of concepts": "3 options",
               "Budget": "To be confirmed" },
    "questions": [ … ] }`}</pre>
        </div>
      </section>

      <section className="lsec final">
        <div className="wrap">
          <h2>Your next client message is a good place to start.</h2>
          <button className="primary big" onClick={onStart}>Review a request</button>
        </div>
      </section>
    </>
  );
}
