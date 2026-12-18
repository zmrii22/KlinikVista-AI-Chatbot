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

export function matchBranch(raw: string, allowedBranches: readonly string[] = CLINIC.branches): Result<string> {
  const t = raw.toLowerCase().replace(/[^a-z ]/g, "").trim();
  const expanded = expandBranchShortcut(t);
  const hit = expanded
    ? allowedBranches.find((b) => expanded.includes(b.toLowerCase()) || (expanded.length >= 4 && b.toLowerCase().includes(expanded)))
    : undefined;
  if (!hit) {
    return {
      ok: false,
      error: {
        ms: `Kami hanya ada cawangan ${allowedBranches.join(", ")}.`,
        en: `We only have branches in ${allowedBranches.join(", ")}.`,
      },
    };
  }
  return { ok: true, value: hit };
}

function expandBranchShortcut(t: string): string {
  return t
    .replace(/\b(kch|kcg)\b/g, "kuching")
    .replace(/\b(sa|s\.a)\b/g, "shah alam")
    .replace(/\bklg\b/g, "klang")
    .replace(/\btj\b/g, "tabuan jaya");
}

/**
 * Extracts branch names dynamically from the live FAQ tab (the "Di mana klinik ini?" row)
 * so editing FAQ #8 in Google Sheets immediately updates accepted booking branches.
 */
export function branchesFromFaq(faq: { question: string; answer: string }[]): string[] {
  const row = faq.find((e) => /di mana|lokasi|cawangan|branch|location/i.test(e.question));
  if (!row) return [...CLINIC.branches];
  const parsed = row.answer
    .replace(/^(cawangan kami di|kami terletak di|terletak di|di)\s+/i, "")
    .replace(/\.$/, "")
    .split(/\s*(?:,|dan|and|&|\/)\s*/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3 && s.length <= 40);
  return parsed.length ? parsed : [...CLINIC.branches];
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
  const holiday = CLINIC.publicHolidays[iso.trim()];
  if (holiday) {
    return {
      ok: false,
      error: {
        ms: `Klinik tutup pada cuti umum (${holiday}). Sila pilih tarikh lain.`,
        en: `The clinic is closed on public holidays (${holiday}). Please choose another date.`,
      },
    };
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
export function evaluateBooking(
  previous: BookingFields,
  incoming: Partial<BookingFields>,
  lang: "ms" | "en" = "ms",
  allowedBranches: readonly string[] = CLINIC.branches,
): BookingState {
  const fields: BookingFields = { ...previous };
  const errors: BookingState["errors"] = {};

  for (const key of FIELD_ORDER) {
    const raw = incoming[key];
    if (raw == null || String(raw).trim() === "") continue;
    const result = key === "branch" ? matchBranch(String(raw), allowedBranches) : VALIDATORS[key](String(raw));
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
export function validateFullBooking(
  f: BookingFields,
  allowedBranches: readonly string[] = CLINIC.branches,
): { ok: true; fields: Required<{ [K in keyof BookingFields]: string }> } | { ok: false; field: keyof BookingFields; error: string } {
  const out = {} as { [K in keyof BookingFields]: string };
  for (const key of FIELD_ORDER) {
    const r = key === "branch" ? matchBranch(String(f[key] ?? ""), allowedBranches) : VALIDATORS[key](String(f[key] ?? ""));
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

// ---------- deterministic fallback extractor (protects against lightweight LLM JSON drops) ----------

const WEEKDAY_ALIASES: { re: RegExp; day: number }[] = [
  { re: /\b(ahad|sunday)\b/i, day: 0 },
  { re: /\b(isnin|monday)\b/i, day: 1 },
  { re: /\b(selasa|tuesday)\b/i, day: 2 },
  { re: /\b(rabu|wednesday)\b/i, day: 3 },
  { re: /\b(khamis|thursday)\b/i, day: 4 },
  { re: /\b(jumaat|friday)\b/i, day: 5 },
  { re: /\b(sabtu|saturday)\b/i, day: 6 },
];

const MONTHS_MAP: Record<string, number> = {
  jan: 1, januari: 1, january: 1,
  feb: 2, februari: 2, february: 2,
  mac: 3, mar: 3, march: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, june: 6,
  jul: 7, julai: 7, july: 7,
  ogo: 8, ogos: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oct: 10, oktober: 10, october: 10,
  nov: 11, november: 11,
  dis: 12, dec: 12, disember: 12, december: 12,
};

/**
 * Extracts branch, service, phone, and date directly from the user's message so
 * lightweight models can never silently drop fields out of the booking JSON.
 */
export function extractBookingHints(
  text: string,
  today = todayInClinic(),
  allowedBranches: readonly string[] = CLINIC.branches,
): Partial<BookingFields> {
  const hints: Partial<BookingFields> = {};
  const lower = expandBranchShortcut(text.toLowerCase());

  // Branch (dynamically matched against live FAQ branches)
  for (const b of allowedBranches) {
    if (lower.includes(b.toLowerCase())) {
      hints.branch = b;
      break;
    }
  }

  // Service
  const svc = matchService(text);
  if (svc.ok) hints.service = svc.value;

  // Phone (MY mobile or landline)
  const phoneMatch = text.match(/(?:\+?60|0)(?:1\d[\s\-]?\d{3,4}[\s\-]?\d{4}|[3-9][\s\-]?\d{3,4}[\s\-]?\d{4})/);
  if (phoneMatch) hints.phone = phoneMatch[0];

  // Date
  const extractedDate = extractDateIso(text, today);
  if (extractedDate) hints.date = extractedDate;

  return hints;
}

function addDaysIso(baseIso: string, days: number): string {
  const ms = Date.parse(`${baseIso}T00:00:00Z`) + days * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

function extractDateIso(text: string, today: ClinicToday): string | null {
  // Explicit YYYY-MM-DD
  const isoMatch = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (isoMatch) return isoMatch[0];

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = text.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/);
  if (dmyMatch) {
    const [, dd, mm, yyyy] = dmyMatch;
    return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  }

  // "20 Disember" / "20 Dec 2026"
  const monthRegex = new RegExp(`\\b(\\d{1,2})\\s+(${Object.keys(MONTHS_MAP).join("|")})(?:\\s+(20\\d{2}))?\\b`, "i");
  const dmMatch = text.match(monthRegex);
  if (dmMatch) {
    const day = Number(dmMatch[1]);
    const month = MONTHS_MAP[dmMatch[2].toLowerCase()];
    const year = dmMatch[3] ? Number(dmMatch[3]) : Number(today.iso.slice(0, 4));
    const candidate = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return candidate;
  }

  // Relative Malay / English / SMS short forms
  if (/\b(hari\s*ini|hr\s*ni|harini|today|tdy)\b/i.test(text)) return today.iso;
  if (/\b(esok|besok|bsk|esk|tomorrow|tmr|tmrw)\b/i.test(text)) return addDaysIso(today.iso, 1);
  if (/\blusa\b/i.test(text)) return addDaysIso(today.iso, 2);

  // Weekday names ("Isnin depan", "Sabtu ni", "Ahad ini")
  const todayDow = new Date(`${today.iso}T00:00:00Z`).getUTCDay();
  for (const w of WEEKDAY_ALIASES) {
    if (w.re.test(text)) {
      let delta = (w.day - todayDow + 7) % 7;
      if (delta === 0) delta = 7;
      return addDaysIso(today.iso, delta);
    }
  }
  return null;
}

/**
 * Calculates whether the RM20 late cancellation/reschedule fee (FAQ #11) applies
 * based on whether the appointment is less than 24 hours away in clinic time.
 */
export function calculateCancellationFee(
  appointmentIso: string,
  appointmentTime = "09:00",
  now = new Date(),
): { hoursRemaining: number; feeRm: number; isLate: boolean } {
  const apptMs = Date.parse(`${appointmentIso}T${appointmentTime}:00+08:00`);
  const hoursRemaining = Math.round(((apptMs - now.getTime()) / 3_600_000) * 10) / 10;
  const isLate = hoursRemaining < 24;
  return { hoursRemaining, feeRm: isLate ? 20 : 0, isLate };
}
