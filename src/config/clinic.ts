/**
 * Clinic rules that the code enforces (validation, booking).
 *
 * Patient-facing facts (prices, hours, policies) are NOT stored here. They come
 * from the live FAQ tab in Google Sheets, so clinic staff can change them
 * without a deploy. This file only holds what the booking validator needs.
 */
export const CLINIC = {
  name: "KlinikVista",
  timezone: "Asia/Kuala_Lumpur",
  emergencyNumber: "999",

  branches: ["Shah Alam", "Klang"],

  /** Canonical service names written to the Temu Janji tab, with accepted aliases. */
  services: {
    "Konsultasi doktor": [
      "konsultasi",
      "jumpa doktor",
      "doktor",
      "consultation",
      "see a doctor",
      "gp",
      "surat sakit",
      "sijil sakit",
      "mc",
      "rawatan biasa",
    ],
    "Medical checkup asas": ["medical checkup", "checkup", "check up", "check-up", "pemeriksaan kesihatan", "health screening"],
    "Ujian darah gula dan kolesterol": ["ujian darah", "blood test", "gula", "kolesterol", "cholesterol", "sugar test"],
    "Vaksin influenza": ["vaksin", "influenza", "flu", "vaccine", "flu shot"],
    "Cuci luka": ["cuci luka", "luka", "wound", "dressing", "wound dressing"],
  },

  /** Opening hours per weekday (0 = Sunday). null = closed. Mirrors FAQ #9. */
  hours: {
    0: null,
    1: { open: "09:00", close: "21:00" },
    2: { open: "09:00", close: "21:00" },
    3: { open: "09:00", close: "21:00" },
    4: { open: "09:00", close: "21:00" },
    5: { open: "09:00", close: "21:00" },
    6: { open: "09:00", close: "17:00" },
  } as Record<number, { open: string; close: string } | null>,

  /** How far ahead a patient may request a date. */
  maxDaysAhead: 90,

  /**
   * Official Malaysia & Selangor public holidays (2026-2027).
   * Mirrors FAQ #9: "Tutup pada hari Ahad dan cuti umum."
   */
  publicHolidays: {
    "2026-12-25": "Hari Krismas",
    "2027-01-01": "Tahun Baru 2027",
    "2027-01-22": "Hari Thaipusam",
    "2027-02-06": "Tahun Baru Cina",
    "2027-02-07": "Tahun Baru Cina (Hari Kedua)",
    "2027-03-10": "Hari Raya Aidilfitri",
    "2027-03-11": "Hari Raya Aidilfitri (Hari Kedua)",
    "2027-05-01": "Hari Pekerja",
    "2027-05-17": "Hari Raya Haji",
    "2027-05-21": "Hari Wesak",
    "2027-06-07": "Hari Keputeraan YDP Agong",
    "2027-06-06": "Awal Muharram",
    "2027-08-31": "Hari Kebangsaan",
    "2027-09-16": "Hari Malaysia",
    "2027-10-28": "Hari Deepavali",
    "2027-12-11": "Hari Keputeraan Sultan Selangor",
    "2027-12-25": "Hari Krismas",
  } as Record<string, string>,
} as const;

export type ServiceName = keyof typeof CLINIC.services;
export const SERVICE_NAMES = Object.keys(CLINIC.services) as ServiceName[];
