import { NextResponse } from "next/server";
import { z } from "zod";
import { branchesFromFaq, validateFullBooking } from "@/lib/booking";
import { appendBooking, getFaq, SheetError } from "@/lib/sheet";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { normalise } from "@/lib/guardrails";

export const dynamic = "force-dynamic";

const BookingSubmitSchema = z.object({
  name: z.string().trim().min(1),
  phone: z.string().trim().min(1),
  branch: z.string().trim().min(1),
  service: z.string().trim().min(1),
  date: z.string().trim().min(1),
  idempotencyKey: z.string().trim().min(8).max(64),
  patientEmail: z
    .string()
    .trim()
    .email("Format e-mel tidak sah.")
    .optional()
    .or(z.literal("")),
});

export async function POST(req: Request) {
  const ip = clientIp(req);
  const rl = checkRateLimit(`booking:${ip}`, 8, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Terlalu banyak percubaan tempahan. Cuba lagi dalam ${rl.retryAfterSec} saat.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Permintaan JSON tidak sah." }, { status: 400 });
  }

  const parsed = BookingSubmitSchema.safeParse(body);
  if (!parsed.success) {
    const emailIssue = parsed.error.issues.find((i) => i.path.includes("patientEmail"));
    return NextResponse.json(
      { error: emailIssue ? emailIssue.message : "Sila lengkapkan semua maklumat temu janji." },
      { status: 400 },
    );
  }

  let liveFaq: { id: number; question: string; answer: string }[] = [];
  try {
    liveFaq = (await getFaq()).entries;
  } catch {
    // Fall back to default clinic branches if FAQ read fails momentarily
  }
  const allowedBranches = liveFaq.length ? branchesFromFaq(liveFaq) : undefined;

  const validated = validateFullBooking(
    {
      name: parsed.data.name,
      phone: parsed.data.phone,
      branch: parsed.data.branch,
      service: parsed.data.service,
      date: parsed.data.date,
    },
    allowedBranches,
  );

  if (!validated.ok) {
    return NextResponse.json({ error: validated.error, field: validated.field }, { status: 400 });
  }

  try {
    // Check fasting prep reminder before saving so it can also be included in the patient receipt email
    let prepNote: { id: number; text: string } | null = null;
    if (validated.fields.service === "Medical checkup asas") {
      const fastingRow = liveFaq.find((e) => /puasa|fasting/.test(normalise(`${e.question} ${e.answer}`)));
      if (fastingRow) prepNote = { id: fastingRow.id, text: fastingRow.answer };
    }

    const receipt = await appendBooking({
      ...validated.fields,
      idempotencyKey: parsed.data.idempotencyKey,
      patientEmail: parsed.data.patientEmail || undefined,
      prepNoteText: prepNote?.text,
    });

    return NextResponse.json({ ok: true, ...receipt, prepNote });
  } catch (err) {
    if (err instanceof SheetError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error("[/api/booking]", err);
    return NextResponse.json({ error: "Tempahan gagal disimpan. Sila cuba semula." }, { status: 500 });
  }
}
