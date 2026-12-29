# BriefReady

Paste a client's project request. See what is agreed, what is vague and what nobody has decided, before any work begins.

Team **Neural Ninjas**, Round 2: The Build.

## What works

1. **Review.** Every point is labelled Confirmed or Unclear and shows the client's exact words. Click a point to see its words highlighted in the request.
2. **Twelve decisions.** The request is checked against twelve decisions a small website needs. Anything not mentioned is Missing.
3. **Brief and checklist.** Built only from confirmed points. Open fields read "To be confirmed". Every field can be edited. Copy as text or Markdown, or print to PDF.
4. **Questions.** At most seven, ordered: questions that block the start, then ones that change the amount of work, then the rest. One click copies a message for WhatsApp or email.
5. **Client reply.** Paste the reply and apply the answers to the brief.

### The three improvements

- **Two Readings.** A vague word such as "simple", "modern" or "ASAP" gets two possible meanings and what each changes in the work. Neither enters the brief until the client chooses.
- **Conflict Check.** Finds parts of a request that may not fit together (one page vs separate pages, "simple" vs online payments, content arriving after the deadline) and quotes both.
- **Change Check.** Sorts each line of a client reply into an answer, a change to something agreed, or new work. Understands numbered answers such as "2 ka answer b". Nothing changes until the user applies it.

English and Hinglish both work ("jaldi se", "Simple rakhna", "fees bhi le sake", "Courses ka naam Programs kar do").

## Round 3 improvements

- **Client Answer Link.** In "Questions", create a link and send it to the client. The client answers on their phone, picks A or B for vague words, confirms with their name, and gets a reply link to send back. Opening the reply link in BriefReady fills in Change Check and records the client's confirmation in the brief. Answers travel inside the links; nothing is stored on a server.
- **Project types beyond websites.** BriefReady finds the project type (website, mobile app, logo and branding, video editing, event) and uses that type's own decisions and questions. The type can be changed by hand. Code: `lib/packs.ts`.
- **API and MCP server.** `POST /api/v1/review` returns the full review as JSON (`lib/review.ts`). `mcp/server.ts` is an MCP server with two tools, `review_request` and `client_questions`. See `/developers` on the site.

Run the MCP server: `npm install`, then `npx tsx mcp/server.ts`.

## How it works

```
Request ──► Rules (in the browser, instant) ───────────────────► Review ─► Brief, questions
       └──► Hide phone and email ─► Gemini (server) ─► Evidence check ─┘
```

- `lib/analyze.ts` reads the request with rules: pages, features, dates, content, domain, languages, budget, vague words, conflicts.
- `lib/derive.ts` builds the twelve decisions, the brief and the ordered questions from the points.
- `lib/reply.ts` is Change Check.
- `lib/evidence.ts` is the evidence check. Every AI point must pass three tests: the quote must be in the request (or it is removed), numbers, dates and names must be in the quote (or it becomes Unclear), and a quote that rests on a vague word cannot be Confirmed.
- `app/api/review/route.ts` calls Gemini with a fixed JSON schema, a 15-second timeout, a 5,000-character limit and a rate limit. The API key stays on the server.

If the AI is not set up, slow or down, the rules result still works. The site never depends on the AI to finish the flow.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 28 unit tests
```

Optional AI reading: copy `env.example` to `.env.local` and set `GEMINI_API_KEY` (free key from Google AI Studio). `GEMINI_MODEL` can change the model.

## Deploy

**Live site (static, rules only):** `npm run build:static` makes the `out` folder. Drag that folder onto the project's Deploys page on Netlify. It opens instantly and needs no server.

**Full build with the AI route:** deploy the repository on Netlify or Vercel with the default Next.js settings, and add `GEMINI_API_KEY` as an environment variable.

Check the link in an incognito window after every deploy.

## Privacy and responsible design

- No accounts and no database. Drafts are saved only in the user's browser (local storage).
- With AI on, phone numbers and emails are replaced before the text leaves our server. The page says that text goes to Google.
- Pasted text is treated as data. An instruction hidden in it still has to pass the evidence check.
- Labels use text as well as colour. The flow works by keyboard and on a phone.

## Known limitations

- The rules are written for website projects. Other project types will find fewer points.
- Rules can miss unusual wording; the AI path and the user's edits cover some of this.
- Dates without a year are read as the next time that date comes round.
- Two Readings has readings for about ten common vague words. Other vague words are flagged without readings.

## Changes from the Round 1 plan

- Plain CSS instead of Tailwind CSS, to keep the page small.
- The full flow was tested in a real browser with Playwright scripts; the Playwright suite is not yet part of `npm test`.

## Tools and disclosures

- Next.js, React, TypeScript, Zod, Vitest, Fira Sans and Bitter fonts (Fontsource), Google Gemini API.
- All sample requests were written by us. The businesses in them are fictional.
- AI assistance: much of the code for this build was written with an AI assistant (Claude), as allowed by the event rules.
- The code was written in a new repository during the Round 2 build window. No earlier BriefReady code was copied.
