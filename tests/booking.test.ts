import { describe, expect, it } from "vitest";
import {
  emptyFields,
  evaluateBooking,
  matchBranch,
  matchService,
  validateDate,
  validateFullBooking,
  validatePhone,
} from "@/lib/booking";

describe("Booking validation", () => {
  it("normalises Malaysian phone formats", () => {
    expect(validatePhone("012-345 6789")).toEqual({ ok: true, value: "012-3456789" });
    expect(validatePhone("+60198765432")).toEqual({ ok: true, value: "019-8765432" });
    expect(validatePhone("011-12345678")).toEqual({ ok: true, value: "011-12345678" });
    expect(validatePhone("12345").ok).toBe(false);
  });

  it("accepts only Shah Alam and Klang branches", () => {
    expect(matchBranch("shah alam")).toEqual({ ok: true, value: "Shah Alam" });
    expect(matchBranch("cawangan Klang")).toEqual({ ok: true, value: "Klang" });
    expect(matchBranch("Temerloh").ok).toBe(false);
    expect(matchBranch("Petaling Jaya").ok).toBe(false);
  });

  it("maps service aliases to canonical Sheet names", () => {
    expect(matchService("checkup")).toEqual({ ok: true, value: "Medical checkup asas" });
    expect(matchService("flu shot")).toEqual({ ok: true, value: "Vaksin influenza" });
    expect(matchService("cuci luka")).toEqual({ ok: true, value: "Cuci luka" });
    expect(matchService("servis surat sakit")).toEqual({ ok: true, value: "Konsultasi doktor" });
    expect(matchService("cabut gigi").ok).toBe(false);
  });

  it("rejects Sundays and past dates", () => {
    const today = { iso: "2026-12-18", weekday: "Friday", minutes: 600, time: "10:00" };
    // 2026-12-20 is a Sunday
    expect(validateDate("2026-12-20", today).ok).toBe(false);
    // Past date
    expect(validateDate("2026-12-17", today).ok).toBe(false);
    // Valid Saturday
    expect(validateDate("2026-12-19", today)).toEqual({ ok: true, value: "2026-12-19" });
  });

  it("merges multi-turn booking fields and marks complete when all 5 are valid", () => {
    const step1 = evaluateBooking(emptyFields(), { service: "checkup", branch: "Shah Alam" });
    expect(step1.complete).toBe(false);
    expect(step1.missing).toEqual(["date", "name", "phone"]);

    const step2 = evaluateBooking(step1.fields, {
      name: "ahmad danial",
      phone: "012-9876543",
      date: "2026-12-21", // Monday
    });
    expect(step2.complete).toBe(true);
    expect(step2.fields.name).toBe("Ahmad Danial");
    expect(validateFullBooking(step2.fields).ok).toBe(true);
  });
});
