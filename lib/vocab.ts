import type { Reading, Topic } from "./types";

export interface VagueTerm {
  id: string;
  re: RegExp;
  topic: Topic;
  a?: Reading;
  b?: Reading;
  /** Question when both readings exist. {q} is the client's words. */
  ask: (q: string) => string;
}

/**
 * Vague words in English and Hinglish. Each one with two readings feeds the
 * Two Readings cards. Regexes are global so every use is found.
 */
export const VAGUE: VagueTerm[] = [
  {
    id: "simple",
    re: /\b(?:keep it\s+)?(?:simple|basic|minimal|minimalist|sada|saada)\b(?:\s+(?:rakhna|rakho|rakhiye|rakhein|sa|si|hi))?/gi,
    topic: "features",
    a: { title: "Few features", detail: "Only the pages and features that are listed.", changes: "Less to build now. Later changes go through the developer." },
    b: { title: "Easy to run", detail: "Staff can update text, courses and prices on their own.", changes: "An admin login and an editing screen must also be built." },
    ask: (q) => `By “${q}”, do you mean (a) only a few features, or (b) easy for your staff to update on their own?`,
  },
  {
    id: "modern",
    re: /\b(?:modern|latest|trendy|stylish|sleek|new[- ]age|up-?to-?date|cool)\b(?:\s+(?:look(?:ing)?|design|style))?/gi,
    topic: "look",
    a: { title: "A clean, ready-made theme", detail: "Tidy layout with your logo and colours.", changes: "Design is mostly choosing and adjusting a theme." },
    b: { title: "A design made only for you", detail: "Own layouts, artwork and some movement.", changes: "Adds a design stage and approval rounds." },
    ask: (q) => `You wrote “${q}”. Do you mean (a) a clean ready-made theme with your logo and colours, or (b) a design made only for you?`,
  },
  {
    id: "attractive",
    re: /\b(?:attractive|beautiful|eye[- ]?catching|catchy|premium|classy|sundar|acc?ha\s+sa|achh?a\s+sa|good[- ]looking|fancy)\b/gi,
    topic: "look",
    a: { title: "Polished theme with good photos", detail: "A tidy theme; the photos do most of the work.", changes: "Depends on good photos from you." },
    b: { title: "Custom visuals and animation", detail: "Illustrations, icons and movement made for you.", changes: "Adds design time and cost." },
    ask: (q) => `You wrote “${q}”. Do you mean (a) a polished theme with good photos, or (b) custom visuals and animation?`,
  },
  {
    id: "professional",
    re: /\bprofessional(?:\s+(?:look(?:ing)?|website|site|design))?\b/gi,
    topic: "look",
    a: { title: "Formal, business look", detail: "Plain colours, formal wording.", changes: "Mostly a style choice." },
    b: { title: "Proper business setup", detail: "Own domain, business email, fast loading.", changes: "Adds domain email setup and yearly costs." },
    ask: (q) => `By “${q}”, do you mean (a) a formal business look, or (b) a proper setup such as your own domain email?`,
  },
  {
    id: "asap",
    re: /\b(?:asap|as soon as possible|urgent(?:ly)?|jaldi(?:\s+se)?|quickly|immediately|at the earliest|right away|soon)\b/gi,
    topic: "deadline",
    a: { title: "Everything live at once", detail: "All pages and features on the first possible date.", changes: "Every feature must be ready together, which takes longer." },
    b: { title: "Main pages first", detail: "Pages go live first, heavier features follow.", changes: "The site goes live sooner, in two steps." },
    ask: (q) => `You wrote “${q}”. Do you need (a) everything live on one date, or (b) the main pages first and the rest later?`,
  },
  {
    id: "friendly",
    re: /\b(?:user[- ]friendly|easy to use|easy to navigate|aasan)\b/gi,
    topic: "features",
    a: { title: "Easy for visitors", detail: "Clear menus that work well on phones.", changes: "Mostly layout work." },
    b: { title: "Easy for your staff", detail: "Staff can change content without help.", changes: "An admin login and editing screen must be built." },
    ask: (q) => `By “${q}”, do you mean (a) easy for visitors on their phones, or (b) easy for your staff to update?`,
  },
  {
    id: "cheap",
    re: /\b(?:budget is (?:tight|low|limited|small)|budget kam hai|cheap|low budget|tight budget|limited budget|affordable|budget[- ]friendly|kam budget|kam paise|sasta|economical)\b/gi,
    topic: "budget",
    a: { title: "Lowest cost", detail: "A template with only what is listed.", changes: "Fewer custom parts." },
    b: { title: "A fair price paid in parts", detail: "Full scope, paid in steps.", changes: "Needs a payment plan." },
    ask: (q) => `You wrote “${q}”. What budget do you have in mind for this project?`,
  },
  {
    id: "etc",
    re: /\b(?:etc\.?|and so on|and more|and other (?:things|stuff|features)|baaki sab|wagairah|vagaira|aur bhi)/gi,
    topic: "scope",
    a: { title: "Only what is listed", detail: "The list in the message is the full list.", changes: "Scope is fixed now." },
    b: { title: "More items later", detail: "You will name more items later.", changes: "Each extra item adds work and cost." },
    ask: (q) => `Your list ends with “${q}”. Is the list complete (a), or will there be more items (b)? If more, which ones?`,
  },
  {
    id: "seo",
    re: /\b(?:seo|rank on google|top on google|google (?:pe|par|me|mein) (?:top|aaye|aana|dikhe)|first page of google)\b/gi,
    topic: "features",
    a: { title: "Basic setup", detail: "Titles and descriptions so Google can read the site.", changes: "Part of the build." },
    b: { title: "Ongoing ranking work", detail: "Monthly work to climb in results.", changes: "A monthly service, not a one-time build." },
    ask: (q) => `By “${q}”, do you mean (a) basic setup so Google can read the site, or (b) ongoing monthly work to rank higher?`,
  },
  {
    id: "generic",
    re: /\b(?:unique|dynamic|interactive|engaging|world[- ]class|amazing|awesome|zabardast|badhiya|bdiya|mast|perfect|nice)\b/gi,
    topic: "look",
    ask: (q) => `You wrote “${q}”. What would that look like for you? A website you like would help.`,
  },
];

/** “like Amazon”, “Byju's jaisa”: two readings built from the name. */
export const LIKE_RE = /\b(?:like|similar to)\s+([A-Z][\w'’-]+(?:\.[a-z]+)?(?:[ \t]+[A-Z][\w'’-]+)?)|\b([A-Z][\w'’-]+(?:\.[a-z]+)?(?:[ \t]+[A-Z][\w'’-]+)?)\s+(?:jaisa|jaisi|jaise)\b/g;

export function likeReadings(name: string) {
  return {
    a: { title: `Looks like ${name}`, detail: `Similar colours and layout to ${name}.`, changes: "Mostly design work." },
    b: { title: `Works like ${name}`, detail: `Similar features to ${name}.`, changes: `Features like ${name}’s can take months to build.` },
  };
}

export const HEDGE_RE = /\b(?:maybe|if possible|possibly|might|shayad|ho sake to|agar ho sake|nice to have|optional|later|baad me|baad mein|could also|perhaps|in future)\b/i;
export const NEG_RE = /\b(?:no|not|don'?t|do not|without|nahi|nahin|no need (?:of|for)?|zarurat nahi)\b/i;

export const PAGE_WORDS: [RegExp, string][] = [
  [/\bhome(?:page)?\b/i, "Home"],
  [/\babout(?: us)?\b/i, "About"],
  [/\bcourses?\b/i, "Courses"],
  [/\bservices?\b/i, "Services"],
  [/\bproducts?\b/i, "Products"],
  [/\bfaculty|teachers\b/i, "Faculty"],
  [/\b(?:our )?team\b/i, "Team"],
  [/\bcontact(?: us)?\b/i, "Contact"],
  [/\bblog\b/i, "Blog"],
  [/\bgallery\b/i, "Gallery"],
  [/\bportfolio\b/i, "Portfolio"],
  [/\bpricing|fee structure\b/i, "Pricing"],
  [/\bfaqs?\b/i, "FAQ"],
  [/\btestimonials?\b/i, "Testimonials"],
  [/\bcareers?\b/i, "Careers"],
  [/\bmenu\b/i, "Menu"],
  [/\bresults?\b/i, "Results"],
  [/\badmissions?\b/i, "Admissions"],
  [/\bevents?\b/i, "Events"],
  [/\bdoctors?\b/i, "Doctors"],
  [/\btreatments?\b/i, "Treatments"],
];

export interface FeatureDef {
  name: string | ((m: string) => string);
  re: RegExp;
  /** Needs an outside account such as a payment gateway. */
  account?: string;
  /** Adds a lot of work: used by Conflict Check. */
  heavy?: boolean;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

export const FEATURES: FeatureDef[] = [
  { name: (m) => cap(m.replace(/\s+/g, " ")), re: /\b(?:(?:admission|enquiry|inquiry|contact|registration|booking|feedback|lead|quote|order|appointment|sign-?up|demo)\s+)+form\b/gi },
  { name: (m) => (/fee/i.test(m) ? "Online fee payment" : "Online payments"), re: /\b(?:online\s+(?:payments?|fees?|fee payment|pay)|payment gateway|accept (?:online )?payments?|pay online|upi payments?|collect fees online|fees?\s+(?:bhi\s+)?(?:le|lena|collect)(?:\s+sake)?)\b/gi, account: "payment", heavy: true },
  { name: (m) => { const w = m.match(/student|user|member|customer|parent|patient/i); return w ? `${cap(w[0])} login` : "User login"; }, re: /\b(?:(?:student|user|member|customer|parent|patient)s?\s+(?:(?:ka|ke|ki)\s+)?)?(?:login|log-in|portal|dashboard)\b/gi, heavy: true },
  { name: "Admin panel to edit content", re: /\b(?:admin panel|cms|content management|update (?:it|the (?:site|website)|content|courses|prices) (?:ourselves|myself|themselves|khud)|staff (?:can|should|will) update)\b/gi, heavy: true },
  { name: "Online booking", re: /\b(?:(?:book|booking|schedule)\s+(?:an?\s+)?(?:appointments?|slots?|tables?|sessions?|classes|rooms?|demo class(?:es)?|consultations?)|(?:appointment|table|slot|class|room)\s+booking|online\s+(?:\w+\s+)?booking)\b/gi, heavy: true },
  { name: "Online store with cart", re: /\b(?:online (?:store|shop)|e-?commerce|shopping cart|add to cart|sell (?:our )?products online|checkout)\b/gi, account: "payment", heavy: true },
  { name: "Online ordering", re: /\border\s+(?:\w+\s+){0,2}online\b|\bonline (?:orders?|ordering)\b/gi, account: "payment", heavy: true },
  { name: "Cash on delivery", re: /\b(?:cod|cash on delivery)\b/gi },
  { name: "Order tracking", re: /\border tracking|track (?:their |the )?orders?\b/gi, heavy: true },
  { name: "WhatsApp or chat button", re: /\b(?:whats ?app\s+(?:button|chat|link|icon|integration)|chat ?bot|live chat)\b/gi },
  { name: "Blog", re: /\bblog\b/gi },
  { name: "Map with location", re: /\b(?:google )?maps?\b/gi },
  { name: "SMS or email alerts", re: /\b(?:sms|email (?:alerts?|notifications?)|notifications?)\b/gi, account: "messaging" },
  { name: "Online tests", re: /\b(?:online (?:tests?|quiz(?:zes)?|exams?)|mock tests?)\b/gi, heavy: true },
  { name: "Live online classes", re: /\b(?:live classes|live online classes|video classes)\b/gi, heavy: true },
  { name: "Downloads", re: /\bdownload(?:able)?\s+(?:brochure|notes|syllabus|pdfs?|forms?)\b/gi },
  { name: "Works on phones", re: /\b(?:mobile[- ]friendly|responsive|works? on (?:mobile|phones?)|mobile (?:pe|par) (?:bhi )?(?:chale|accha))\b/gi },
  { name: "Videos", re: /\b(?:youtube videos?|videos? (?:of|on|section))\b/gi },
];

export const CONTENT_WORDS = /\b(photos?|images?|pictures?|pics?|text|content|logo|videos?|details|data|matter|course details|prices?|info(?:rmation)?)\b/gi;

export const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MON = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
export const DATE_RES = [
  new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}\\b`, "gi"),
  new RegExp(`\\b${MON}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, "gi"),
  /\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/g,
];
export const RELATIVE_RE = /\b(?:(?:within|in)\s+(?:\d+|a|one|two|three|four|ek|do|teen)\s+(?:days?|weeks?|months?|din|hafte|hafton|mahine)|next (?:week|month)|this (?:week|month)|end of (?:the )?(?:month|week)|tomorrow|kal tak|is hafte)\b/gi;
