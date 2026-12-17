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

  try {
    const snapshot = await getFaq();
    faqCount = snapshot.entries.length;
    branches = branchesFromFaq(snapshot.entries);

    const hoursRow = snapshot.entries.find((e) => /waktu operasi|opening|hours/i.test(e.question));
    if (hoursRow) hoursText = hoursRow.answer;

    const payRow = snapshot.entries.find((e) => /pembayaran|payment/i.test(e.question));
    if (payRow) paymentText = payRow.answer;
  } catch {
    // Fall back to defaults if Sheet is momentarily unreachable
  }

  return (
    <ClinicWebsite
      branches={branches}
      hoursText={hoursText}
      paymentText={paymentText}
      faqCount={faqCount}
    />
  );
}
