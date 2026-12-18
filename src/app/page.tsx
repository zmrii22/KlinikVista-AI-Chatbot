import { ClinicWebsite } from "@/components/ClinicWebsite";
import { CLINIC } from "@/config/clinic";
import { branchesFromFaq } from "@/lib/booking";
import { getFaq } from "@/lib/sheet";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let branches: string[] = [...CLINIC.branches];
  let hoursText = "Isnin–Jumaat 9pg–9mlm · Sabtu 9pg–5ptg · Ahad Tutup";
  let paymentText = "Tunai, kad debit dan DuitNow QR (tiada kad kredit)";
  let faqCount = 16;
  const servicePrices = ["RM40", "RM150", "RM90", "RM35"];

  try {
    const snapshot = await getFaq();
    faqCount = snapshot.entries.length;
    branches = branchesFromFaq(snapshot.entries);

    const hoursRow = snapshot.entries.find((e) => /waktu operasi|opening|hours/i.test(e.question));
    if (hoursRow) hoursText = hoursRow.answer;

    const payRow = snapshot.entries.find((e) => /pembayaran|payment/i.test(e.question));
    if (payRow) paymentText = payRow.answer;

    const pickPrice = (pattern: RegExp, fallback: string) => {
      const row = snapshot.entries.find((e) => pattern.test(e.question));
      const m = row?.answer.match(/RM\s?\d+(?:\.\d{2})?/i);
      return m ? m[0].replace(/\s+/, "") : fallback;
    };
    servicePrices[0] = pickPrice(/konsultasi/i, "RM40");
    servicePrices[1] = pickPrice(/medical checkup/i, "RM150");
    servicePrices[2] = pickPrice(/influenza|vaksin/i, "RM90");
    servicePrices[3] = pickPrice(/cuci luka/i, "RM35");
  } catch {
    // Fall back to defaults if Sheet is momentarily unreachable
  }

  return (
    <ClinicWebsite
      branches={branches}
      hoursText={hoursText}
      paymentText={paymentText}
      faqCount={faqCount}
      servicePrices={servicePrices}
    />
  );
}
