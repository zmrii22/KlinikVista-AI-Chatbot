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
} as const;

export type ServiceName = keyof typeof CLINIC.services;
export const SERVICE_NAMES = Object.keys(CLINIC.services) as ServiceName[];
