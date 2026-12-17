import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    ok: true,
    service: "KlinikVista",
    bridgeConfigured: Boolean(process.env.SHEET_BRIDGE_URL && process.env.SHEET_BRIDGE_TOKEN),
    timestamp: new Date().toISOString(),
  });
}
