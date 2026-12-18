import { CLINIC } from "@/config/clinic";

export type OpenStatus = {
  isOpen: boolean;
  labelBm: string;
  labelEn: string;
};

const DAY_BM = ["Ahad", "Isnin", "Selasa", "Rabu", "Khamis", "Jumaat", "Sabtu"];
const DAY_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * Computes real-time open/closed status in Malaysia time (Asia/Kuala_Lumpur)
 * based on CLINIC.hours (Mon-Fri 9am-9pm, Sat 9am-5pm, Sun closed).
 */
export function getClinicOpenStatus(now = new Date()): OpenStatus {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: CLINIC.timezone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );

  const dowMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const dow = dowMap[parts.weekday] ?? 1;
  const mins = Number(parts.hour) * 60 + Number(parts.minute);
  const todayHours = CLINIC.hours[dow];

  if (todayHours) {
    const [oh, om] = todayHours.open.split(":").map(Number);
    const [ch, cm] = todayHours.close.split(":").map(Number);
    const openMins = oh * 60 + om;
    const closeMins = ch * 60 + cm;

    if (mins >= openMins && mins < closeMins) {
      const closeBm = ch === 21 ? "9:00 mlm" : "5:00 ptg";
      const closeEn = ch === 21 ? "9:00 PM" : "5:00 PM";
      return {
        isOpen: true,
        labelBm: `Buka Sekarang · Tutup ${closeBm}`,
        labelEn: `Open Now · Closes ${closeEn}`,
      };
    }

    if (mins < openMins) {
      return {
        isOpen: false,
        labelBm: "Tutup · Buka 9:00 pg hari ini",
        labelEn: "Closed · Opens 9:00 AM today",
      };
    }
  }

  // Find next open day (skip Sunday)
  let nextDow = (dow + 1) % 7;
  while (!CLINIC.hours[nextDow]) nextDow = (nextDow + 1) % 7;

  return {
    isOpen: false,
    labelBm: `Tutup · Buka ${DAY_BM[nextDow]} 9:00 pg`,
    labelEn: `Closed · Opens ${DAY_EN[nextDow]} 9:00 AM`,
  };
}

/** Returns the next N open clinic dates (skipping Sundays) for 1-tap booking chips. */
export function getNextOpenDates(count = 3, now = new Date()): { iso: string; labelBm: string; labelEn: string }[] {
  const todayParts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: CLINIC.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const baseMs = Date.parse(`${todayParts.year}-${todayParts.month}-${todayParts.day}T00:00:00Z`);
  const out: { iso: string; labelBm: string; labelEn: string }[] = [];

  for (let offset = 1; offset <= 14 && out.length < count; offset++) {
    const d = new Date(baseMs + offset * 86_400_000);
    const dow = d.getUTCDay();
    const iso = d.toISOString().slice(0, 10);
    if (!CLINIC.hours[dow] || CLINIC.publicHolidays[iso]) continue;
    const dayNum = d.getUTCDate();
    const prefixBm = offset === 1 ? "Esok" : offset === 2 ? "Lusa" : DAY_BM[dow];
    const prefixEn = offset === 1 ? "Tomorrow" : DAY_EN[dow];
    out.push({
      iso,
      labelBm: `${prefixBm} (${dayNum}/${d.getUTCMonth() + 1})`,
      labelEn: `${prefixEn} (${dayNum}/${d.getUTCMonth() + 1})`,
    });
  }
  return out;
}
