"use client";

import { useState } from "react";
import { CalendarClock, ShieldCheck, X } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

type Props = {
  initialRef?: string;
  onClose: () => void;
};

/**
 * Secure staff-verified cancel / reschedule request modal.
 * Requires BOTH Phone Number + Booking Reference Code (KV-XXXXXX) and flags the
 * row for staff verification instead of allowing unverified deletion.
 */
export function ChangeRequestModal({ initialRef = "", onClose }: Props) {
  const { lang } = useLanguage();
  const isEn = lang === "en";

  const [phone, setPhone] = useState("");
  const [refCode, setRefCode] = useState(initialRef);
  const [op, setOp] = useState<"reschedule" | "cancel">("reschedule");
  const [newDate, setNewDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ refCode: string; status: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/booking/request-change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          refCode: refCode.trim().toUpperCase(),
          op,
          newDate: op === "reschedule" ? newDate : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Permohonan gagal.");
      setDone({ refCode: json.refCode, status: json.status });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ralat pelayan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mg-backdrop" role="dialog" aria-label={isEn ? "Request Booking Change" : "Mohon Tukar / Batal"}>
      <div className="mg-modal">
        <div className="mg-head">
          <span className="mg-title">
            <CalendarClock size={17} />
            <span>{isEn ? "Request Date Change / Cancellation" : "Mohon Tukar Tarikh / Pembatalan"}</span>
          </span>
          <button type="button" className="icon-btn icon-btn-sq" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <p className="mg-copy">
          {isEn
            ? "For patient security, both your Phone Number and Booking Reference Code (e.g. KV-7X92AB) are required. Clinic staff will verify and confirm your request (FAQ #11: RM20 fee if < 24h)."
            : "Demi keselamatan pesakit, kedua-dua Nombor Telefon dan Kod Rujukan (cth: KV-7X92AB) diperlukan. Staf klinik akan menyemak dan mengesahkan permohonan anda (FAQ #11: caj RM20 jika < 24 jam)."}
        </p>

        {done ? (
          <div className="adm-banner adm-banner-ok" style={{ marginBottom: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <ShieldCheck size={17} />
              <strong>{isEn ? "Request Sent for Staff Verification" : "Permohonan Dihantar untuk Semakan Staf"}</strong>
            </div>
            <div style={{ fontSize: 13, fontWeight: 500 }}>
              {isEn ? "Ref:" : "Kod Rujukan:"} <span className="mono">{done.refCode}</span> · {done.status}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, fontWeight: 600 }}>
                <span>{isEn ? "Reference Code" : "Kod Rujukan"}</span>
                <input
                  type="text"
                  className="mg-input mono"
                  value={refCode}
                  onChange={(e) => setRefCode(e.target.value.toUpperCase())}
                  placeholder="KV-7X92AB"
                  required
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, fontWeight: 600 }}>
                <span>{isEn ? "Phone Number" : "Nombor Telefon"}</span>
                <input
                  type="tel"
                  className="mg-input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="012-345 6789"
                  required
                />
              </label>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className={op === "reschedule" ? "btn-primary" : "btn-secondary"}
                style={{ flex: 1, padding: "8px 12px", fontSize: 13 }}
                onClick={() => setOp("reschedule")}
              >
                {isEn ? "Change Date" : "Tukar Tarikh"}
              </button>
              <button
                type="button"
                className={op === "cancel" ? "btn-primary" : "btn-secondary"}
                style={{ flex: 1, padding: "8px 12px", fontSize: 13 }}
                onClick={() => setOp("cancel")}
              >
                {isEn ? "Request Cancellation" : "Mohon Batal"}
              </button>
            </div>

            {op === "reschedule" && (
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, fontWeight: 600 }}>
                <span>{isEn ? "Preferred New Date (Mon–Sat, excl. public holidays)" : "Tarikh Baharu Pilihan (Isn–Sab, kecuali cuti umum)"}</span>
                <input
                  type="date"
                  className="mg-input"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  required
                />
              </label>
            )}

            {error && <p className="inline-error" style={{ margin: 0 }}>{error}</p>}

            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting
                ? isEn
                  ? "Submitting…"
                  : "Menghantar…"
                : isEn
                  ? "Submit for Staff Verification"
                  : "Hantar untuk Semakan Staf"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
