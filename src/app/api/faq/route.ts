import { NextResponse } from "next/server";
import { getFaq, SheetError } from "@/lib/sheet";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const faq = await getFaq();
    return NextResponse.json({
      count: faq.entries.length,
      fetchedAt: faq.fetchedAt,
      source: faq.source,
      bookingEnabled: faq.source === "apps-script",
      entries: faq.entries,
    });
  } catch (err) {
    const msg = err instanceof SheetError ? err.message : "Tidak dapat membaca FAQ.";
    return NextResponse.json({ error: msg }, { status: 503 });
  }
}
