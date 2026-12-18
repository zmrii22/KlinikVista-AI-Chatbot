import { NextResponse } from "next/server";
import { z } from "zod";
import { appendFeedback } from "@/lib/sheet";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const FeedbackSchema = z.object({
  sessionId: z.string().trim().max(64).default("anon"),
  rating: z.enum(["up", "down"]),
  model: z.string().trim().max(64).optional(),
  snippet: z.string().trim().max(160).default(""),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(`fb:${clientIp(req)}`, 20, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = FeedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid feedback payload" }, { status: 400 });
  }

  try {
    await appendFeedback({
      session: parsed.data.sessionId.slice(0, 16),
      rating: parsed.data.rating,
      model: parsed.data.model ?? "-",
      snippet: parsed.data.snippet,
    });
  } catch {
    // Non-critical: never break UX if optional feedback log fails
  }

  return NextResponse.json({ ok: true });
}
