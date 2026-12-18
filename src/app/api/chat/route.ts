import { NextResponse } from "next/server";
import { z } from "zod";
import { respond } from "@/lib/chat/respond";
import { appendLog, getFaq, SheetError } from "@/lib/sheet";
import { AiUnavailableError } from "@/lib/ai/gemini";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const BookingDraftSchema = z
  .object({
    name: z.string().nullable(),
    phone: z.string().nullable(),
    branch: z.string().nullable(),
    service: z.string().nullable(),
    date: z.string().nullable(),
  })
  .nullable()
  .optional();

const RequestSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  sessionId: z.string().trim().max(64).optional(),
  preferredLang: z.enum(["ms", "en"]).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().max(1500),
      }),
    )
    .max(24)
    .default([]),
  draft: BookingDraftSchema,
});

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = checkRateLimit(`chat:${ip}`, 25, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Terlalu banyak mesej. Sila cuba lagi dalam ${rl.retryAfterSec} saat.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Permintaan JSON tidak sah." }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Mesej tidak sah atau terlalu panjang." }, { status: 400 });
  }

  try {
    const faq = await getFaq();
    const result = await respond({
      message: parsed.data.message,
      history: parsed.data.history,
      draft: parsed.data.draft ?? null,
      faq,
      preferredLang: parsed.data.preferredLang,
    });

    // Best-effort observability log to Sheet (never blocks the patient)
    appendLog({
      session: parsed.data.sessionId?.slice(0, 16) || "anon",
      route: result.meta.route,
      kind: result.kind,
      model: result.meta.model ?? result.meta.guardrail ?? "-",
      latencyMs: result.meta.latencyMs,
      sources: result.meta.verifiedSources.map((id) => `#${id}`).join(", "),
      question: maskPhones(parsed.data.message).slice(0, 140),
    }).catch(() => {});

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof SheetError) {
      return NextResponse.json(
        { error: "Data FAQ klinik tidak dapat dibaca buat masa ini. Sila cuba sebentar lagi." },
        { status: 503 },
      );
    }
    if (err instanceof AiUnavailableError) {
      return NextResponse.json(
        { error: "Pembantu AI sedang sibuk. Sila cuba semula dalam beberapa saat." },
        { status: 503 },
      );
    }
    console.error("[/api/chat]", err);
    return NextResponse.json({ error: "Ralat pelayan. Sila cuba semula." }, { status: 500 });
  }
}

/** Avoid storing raw phone numbers in the optional question log. */
function maskPhones(text: string): string {
  return text.replace(/(\+?60|0)1[\d\s\-]{7,11}/g, "[telefon]");
}
