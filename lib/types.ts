export type Label = "confirmed" | "unclear" | "missing";

/** The twelve decisions a small website project normally needs. */
export const DECISIONS = [
  { key: "pages", name: "Pages" },
  { key: "features", name: "Must-have features" },
  { key: "contentWho", name: "Who provides content" },
  { key: "contentWhen", name: "When content arrives" },
  { key: "deadline", name: "Deadline" },
  { key: "look", name: "Look" },
  { key: "languages", name: "Languages" },
  { key: "domain", name: "Domain and hosting" },
  { key: "accounts", name: "Accounts needed, such as payments" },
  { key: "revisions", name: "Rounds of changes" },
  { key: "updates", name: "Who updates it after launch" },
  { key: "done", name: "Definition of done" },
] as const;

export type DecisionKey = (typeof DECISIONS)[number]["key"];
export type Topic = DecisionKey | "project" | "budget" | "scope" | "other" | `pk:${string}`;

export interface Quote {
  text: string;
  start: number;
  end: number;
  /** Which text the words came from. */
  source: "request" | "reply";
}

export interface Reading {
  title: string;
  detail: string;
  changes: string;
}

export interface Readings {
  term: string;
  a: Reading;
  b: Reading;
  /** Set when the client answers. */
  chosen?: "a" | "b";
  answer?: Quote;
}

export interface Point {
  id: string;
  topic: Topic;
  label: Exclude<Label, "missing">;
  text: string;
  quote: Quote;
  reason?: string;
  origin: "rules" | "ai" | "client" | "user";
  readings?: Readings;
  /** For feature points: short name used in the checklist. */
  feature?: string;
  /** For page points. */
  pages?: string[];
  /** True when the point says something is NOT wanted. */
  excluded?: boolean;
  /** Set when the work arrived after the first brief (Change Check). */
  addedLater?: boolean;
  /** Id of the client point that answered this one. */
  resolvedBy?: string;
  /** Parsed date, ISO yyyy-mm-dd, when the point is about a date. */
  date?: string;
}

export interface Conflict {
  id: string;
  kind: string;
  quotes: [Quote, Quote];
  explain: string;
  question: string;
  resolved?: boolean;
}

export interface DecisionStatus {
  key: string;
  name: string;
  status: Label | "notNeeded";
  pointIds: string[];
}

export interface Question {
  id: string;
  priority: 1 | 2 | 3;
  text: string;
  /** What answering it settles. */
  about: { kind: "reading"; pointId: string } | { kind: "decision"; key: string; topic: string } | { kind: "conflict"; id: string } | { kind: "point"; pointId: string };
  order: number;
}

export interface Analysis {
  request: string;
  /** Project type; website when missing. */
  type?: import("./packs").ProjectType;
  points: Point[];
  conflicts: Conflict[];
}
