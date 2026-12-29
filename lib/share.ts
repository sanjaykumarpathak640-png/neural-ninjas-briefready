/** Client Answer Link: questions go out in the link, answers come back in a link. No server stores them. */
export interface OutQuestion { n: number; t: string; a?: string; b?: string }
export interface OutPayload { v: 1; id: string; p: string; q: OutQuestion[] }
export interface Answer { n: number; c?: "a" | "b"; t?: string }
export interface BackPayload { v: 1; id: string; name: string; at: string; ok: boolean; ans: Answer[] }

export function encode(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decode<T>(s: string): T | null {
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}

/** “2: b” lines that Change Check already understands. */
export function answersToReply(ans: Answer[]) {
  return ans.filter((a) => a.c || a.t?.trim()).map((a) => `${a.n}: ${a.c ?? a.t!.trim().replace(/\n+/g, " ")}`).join("\n");
}
