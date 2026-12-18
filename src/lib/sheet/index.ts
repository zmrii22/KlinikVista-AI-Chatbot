import "server-only";
import type { FaqSnapshot } from "../types";
import { parseCsv, parseFaqRows } from "./parse";

/**
 * All Google Sheet access goes through this module.
 *
 * Production: an Apps Script web app bound to the Sheet (see /apps-script).
 * It reads the FAQ tab and appends to Temu Janji with a lock. It is protected
 * by a shared token, so the Sheet itself never needs to be public-writable.
 *
 * Local development fallback: read the FAQ from a public sheet's CSV export.
 * Writes are refused in that mode.
 */

export type BookingRow = {
  name: string;
  phone: string;
  branch: string;
  service: string;
  date: string;
  idempotencyKey: string;
  patientEmail?: string;
  prepNoteText?: string;
};

export type LogRow = {
  session: string;
  route: string;
  kind: string;
  model: string;
  latencyMs: number;
  sources: string;
  question: string;
};

export type FeedbackRow = {
  session: string;
  rating: "up" | "down";
  model: string;
  snippet: string;
};

const TIMEOUT_MS = 12_000;

let cache: { snapshot: FaqSnapshot; expires: number } | null = null;

export async function getFaq(): Promise<FaqSnapshot> {
  const now = Date.now();
  if (cache && cache.expires > now) return cache.snapshot;

  const snapshot = bridgeConfigured() ? await readFaqFromBridge() : await readFaqFromPublicCsv();
  const ttl = Number(process.env.FAQ_CACHE_SECONDS ?? 5) * 1000;
  cache = { snapshot, expires: now + ttl };
  return snapshot;
}

export async function appendBooking(
  row: BookingRow,
): Promise<{
  row: number;
  savedAt: string;
  status: string;
  refCode: string;
  staffEmailSent?: boolean;
  patientEmailSent?: boolean;
  emailWarning?: string;
}> {
  if (!bridgeConfigured()) {
    throw new SheetError("Bookings need the Apps Script bridge (SHEET_BRIDGE_URL is not set).");
  }
  const res = await callBridge({ action: "booking", ...row });
  return {
    row: Number(res.row),
    savedAt: String(res.savedAt),
    status: String(res.status),
    refCode: String(res.refCode ?? `KV-${String(res.row).padStart(4, "0")}`),
    staffEmailSent: typeof res.staffEmailSent === "boolean" ? res.staffEmailSent : undefined,
    patientEmailSent: typeof res.patientEmailSent === "boolean" ? res.patientEmailSent : undefined,
    emailWarning: typeof res.emailWarning === "string" && res.emailWarning ? res.emailWarning : undefined,
  };
}

export async function requestBookingChange(input: {
  phone: string;
  refCode: string;
  op: "cancel" | "reschedule";
  newDate?: string;
  feeRm?: number;
}): Promise<{ row: number; refCode: string; currentDate: string; status: string }> {
  if (!bridgeConfigured()) {
    throw new SheetError("Apps Script bridge belum dikonfigurasi.");
  }
  const res = await callBridge({ action: "request_change", ...input });
  return {
    row: Number(res.row),
    refCode: String(res.refCode),
    currentDate: String(res.currentDate ?? ""),
    status: String(res.status),
  };
}

export async function appendLog(row: LogRow): Promise<void> {
  if (!bridgeConfigured()) return;
  await callBridge({ action: "log", ...row });
}

export async function appendFeedback(row: FeedbackRow): Promise<void> {
  if (!bridgeConfigured()) return;
  await callBridge({ action: "feedback", ...row });
}

export class SheetError extends Error {}

function bridgeConfigured() {
  return Boolean(process.env.SHEET_BRIDGE_URL && process.env.SHEET_BRIDGE_TOKEN);
}

async function readFaqFromBridge(): Promise<FaqSnapshot> {
  const res = await callBridge({ action: "faq" });
  return {
    entries: parseFaqRows(res.rows as string[][]),
    fetchedAt: new Date().toISOString(),
    source: "apps-script",
  };
}

async function readFaqFromPublicCsv(): Promise<FaqSnapshot> {
  const id = process.env.SHEET_PUBLIC_ID;
  if (!id) throw new SheetError("No Sheet configured. Set SHEET_BRIDGE_URL + SHEET_BRIDGE_TOKEN.");
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/gviz/tq?tqx=out:csv&sheet=FAQ`;
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new SheetError(`Public CSV read failed (${res.status})`);
  return {
    entries: parseFaqRows(parseCsv(await res.text())),
    fetchedAt: new Date().toISOString(),
    source: "public-csv",
  };
}

/** POSTs to the Apps Script web app. Apps Script answers with a 302 that fetch follows. */
async function callBridge(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  const res = await fetch(process.env.SHEET_BRIDGE_URL!, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ ...payload, token: process.env.SHEET_BRIDGE_TOKEN }),
    cache: "no-store",
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text);
  } catch {
    throw new SheetError(`Bridge returned non-JSON (HTTP ${res.status}). Check the deployment access is "Anyone".`);
  }
  if (!data.ok) throw new SheetError(`Bridge error: ${String(data.error ?? "unknown")}`);
  return data;
}
