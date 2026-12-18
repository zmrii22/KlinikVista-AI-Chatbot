import { NextResponse } from "next/server";
import { z } from "zod";
import { validateDate, validatePhone } from "@/lib/booking";
import { requestBookingChange, SheetError } from "@/lib/sheet";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const RequestChangeSchema = z.object({
  phone: z.string().trim().min(8).max(24),
  refCode: z
    .string()
    .trim()
    .regex(/^KV-[A-Z0-9]{4,8}$/i, "Format Kod Rujukan tidak sah (contoh: KV-7X92AB)."),
  op: z.enum(["cancel", "reschedule"]),
  newDate: z.string().trim().optional(),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(`chg:${clientIp(req)}`, 8, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Terlalu banyak percubaan. Sila cuba lagi dalam ${rl.retryAfterSec} saat.` },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Permintaan JSON tidak sah." }, { status: 400 });
  }

  const parsed = RequestChangeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Sila isi Nombor Telefon dan Kod Rujukan yang sah." },
      { status: 400 },
    );
  }

  const phoneCheck = validatePhone(parsed.data.phone);
  if (!phoneCheck.ok) {
    return NextResponse.json({ error: phoneCheck.error.ms }, { status: 400 });
  }

  let validatedNewDate: string | undefined;
  if (parsed.data.op === "reschedule") {
    if (!parsed.data.newDate) {
      return NextResponse.json({ error: "Sila pilih tarikh baharu." }, { status: 400 });
    }
    const dCheck = validateDate(parsed.data.newDate);
    if (!dCheck.ok) {
      return NextResponse.json({ error: dCheck.error.ms }, { status: 400 });
    }
    validatedNewDate = dCheck.value;
  }

  try {
    const res = await requestBookingChange({
      phone: phoneCheck.value,
      refCode: parsed.data.refCode.toUpperCase(),
      op: parsed.data.op,
      newDate: validatedNewDate,
    });
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    const msg = err instanceof SheetError ? err.message : "Permohonan gagal diproses.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
