import { CLINIC, SERVICE_NAMES, type ServiceName } from "@/config/clinic";
import type { BookingFields, BookingState } from "./types";

/**
 * Deterministic booking validation. The model extracts fields from free text;
 * this module decides whether they are acceptable. Nothing reaches the
 * Temu Janji tab without passing these checks on the server.
 */

export const FIELD_ORDER: (keyof BookingFields)[] = ["service", "branch", "date", "name", "phone"];

type Result<T> = { ok: true; value: T } | { ok: false; error: Bilingual };
export type Bilingual = { ms: string; en: string };

export function emptyFields(): BookingFields {
  return { name: null, phone: null, branch: null, service: null, date: null };
}

export function validateName(raw: string): Result<string> {
  const v = raw.replace(/\s+/g, " ").trim();
  if (v.length < 2 || v.length > 60 || /\d/.test(v) || !/^[\p{L} .,'@/-]+$/u.test(v)) {
    return { ok: false, error: { ms: "Nama tidak sah. Sila beri nama penuh tanpa nombor.", en: "That name doesn't look valid. Please give a full name without digits." } };
  }
  return { ok: true, value: v.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) };
}

/** Accepts 012-345 6789, +60123456789, 60 12 345 6789, 03-1234 5678. Stores as 0XX-XXXXXXX. */
export function validatePhone(raw: string): Result<string> {
  let d = raw.replace(/[\s\-().]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("60")) d = d.slice(1);
  const mobile = /^01\d{8,9}$/.test(d);
  const landline = /^0[3-9]\d{7,8}$/.test(d);
  if (!mobile && !landline) {
    return { ok: false, error: { ms: "Nombor telefon tidak sah. Contoh: 012-345 6789.", en: "That phone number isn't valid. Example: 012-345 6789." } };
  }
  const split = mobile ? 3 : 2;
  return { ok: true, value: `${d.slice(0, split)}-${d.slice(split)}` };
}

export function matchBranch(raw: string): Result<string> {
  const t = raw.toLowerCase().replace(/[^a-z ]/g, "").trim();
  const hit = t
    ? CLINIC.branches.find((b) => t.includes(b.toLowerCase()) || (t.length >= 4 && b.toLowerCase().includes(t)))
    : undefined;
  if (!hit) {
    return {
      ok: false,
      error: {
        ms: `Kami hanya ada cawangan ${CLINIC.branches.join(" dan ")}.`,
        en: `We only have branches in ${CLINIC.branches.join(" and ")}.`,
      },
    };
  }
  return { ok: true, value: hit };
}

export function matchService(raw: string): Result<ServiceName> {
  const t = raw.toLowerCase().trim();
  const exact = SERVICE_NAMES.find((s) => s.toLowerCase() === t);
  if (exact) return { ok: true, value: exact };
  for (const name of SERVICE_NAMES) {
    if (CLINIC.services[name].some((alias) => t.includes(alias))) return { ok: true, value: name };
  }
  return {
    ok: false,
    error: { ms: `Servis yang ada: ${SERVICE_NAMES.join(", ")}.`, en: `Available services: ${SERVICE_NAMES.join(", ")}.` },
  };
}

export function validateDate(iso: string, today = todayInClinic()): Result<string> {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  const date = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  if (!m || !date || date.toISOString().slice(0, 10) !== iso.trim()) {
    return { ok: false, error: { ms: "Tarikh tidak difahami. Contoh: 20 Disember atau 'Isnin depan'.", en: "I couldn't read that date. Try '20 December' or 'next Monday'." } };
  }
  const diffDays = Math.round((date.getTime() - Date.parse(`${today.iso}T00:00:00Z`)) / 86_400_000);
  if (diffDays < 0) {
    return { ok: false, error: { ms: "Tarikh itu sudah berlalu. Sila pilih tarikh lain.", en: "That date has already passed. Please pick another date." } };
  }
  if (diffDays > CLINIC.maxDaysAhead) {
    return { ok: false, error: { ms: `Temu janji boleh dibuat sehingga ${CLINIC.maxDaysAhead} hari dari hari ini.`, en: `Appointments can be booked up to ${CLINIC.maxDaysAhead} days ahead.` } };
  }
  if (!CLINIC.hours[date.getUTCDay()]) {
    return { ok: false, error: { ms: "Klinik tutup pada hari Ahad. Sila pilih hari Isnin hingga Sabtu.", en: "The clinic is closed on Sundays. Please choose Monday to Saturday." } };
  }
  if (diffDays === 0 && today.minutes >= closingMinutes(date.getUTCDay())) {
    return { ok: false, error: { ms: "Klinik sudah tutup untuk hari ini. Sila pilih tarikh lain.", en: "The clinic has closed for today. Please choose another date." } };
  }
  return { ok: true, value: iso.trim() };
}

const VALIDATORS: Record<keyof BookingFields, (v: string) => Result<string>> = {
  name: validateName,
  phone: validatePhone,
  branch: matchBranch,
  service: matchService,
  date: (v) => validateDate(v),
};

/**
 * Merges newly extracted fields into the running draft and validates each one.
 * Invalid values are dropped (so the bot asks again) and reported as errors.
 */
export function evaluateBooking(previous: BookingFields, incoming: Partial<BookingFields>, lang: "ms" | "en" = "ms"): BookingState {
  const fields: BookingFields = { ...previous };
  const errors: BookingState["errors"] = {};

  for (const key of FIELD_ORDER) {
    const raw = incoming[key];
    if (raw == null || String(raw).trim() === "") continue;
    const result = VALIDATORS[key](String(raw));
    if (result.ok) {
      fields[key] = result.value;
    } else {
      fields[key] = null;
      errors[key] = result.error[lang];
    }
  }

  const missing = FIELD_ORDER.filter((k) => !fields[k]);
  return { fields, missing, errors, complete: missing.length === 0 };
}

/** Re-validates a full booking on submit. Returns the first error, if any. */
export function validateFullBooking(f: BookingFields): { ok: true; fields: Required<{ [K in keyof BookingFields]: string }> } | { ok: false; field: keyof BookingFields; error: string } {
  const out = {} as { [K in keyof BookingFields]: string };
  for (const key of FIELD_ORDER) {
    const r = VALIDATORS[key](String(f[key] ?? ""));
    if (!r.ok) return { ok: false, field: key, error: r.error.ms };
    out[key] = r.value;
  }
  return { ok: true, fields: out };
}

// ---------- time helpers (always in the clinic's timezone) ----------

export type ClinicToday = { iso: string; weekday: string; minutes: number; time: string };

export function todayInClinic(now = new Date()): ClinicToday {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: CLINIC.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "long",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return {
    iso: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: parts.weekday,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
    time: `${parts.hour}:${parts.minute}`,
  };
}

function closingMinutes(weekday: number): number {
  const h = CLINIC.hours[weekday];
  if (!h) return 0;
  const [hh, mm] = h.close.split(":").map(Number);
  return hh * 60 + mm;
}

export function formatDateMs(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("ms-MY", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}
