import { NextResponse } from "next/server";
import { MAX_CHARS, TYPES, review } from "@/lib/review";
import type { ProjectType } from "@/lib/packs";

export const runtime = "nodejs";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET() {
  return NextResponse.json({
    name: "BriefReady API",
    version: "1",
    usage: "POST JSON { \"request\": \"<client message>\", \"type\": \"website|app|logo|video|event\" (optional) }",
    returns: "points with exact quotes, conflicts, decisions, brief, checklist, ordered questions and a ready message",
    limits: `up to ${MAX_CHARS} characters; nothing is stored`,
  }, { headers: CORS });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const request = typeof body?.request === "string" ? body.request : "";
  const type = TYPES.includes(body?.type) ? (body.type as ProjectType) : undefined;
  if (!request.trim()) return NextResponse.json({ error: "Send JSON with a \"request\" string." }, { status: 400, headers: CORS });
  if (request.length > MAX_CHARS) return NextResponse.json({ error: `Requests can be up to ${MAX_CHARS} characters.` }, { status: 413, headers: CORS });
  return NextResponse.json(review(request, type), { headers: CORS });
}
