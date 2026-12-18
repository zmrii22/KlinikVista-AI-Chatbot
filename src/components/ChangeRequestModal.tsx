"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarClock, ShieldCheck, X } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

type Props = {
  initialRef?: string;
  onClose: () => void;
};

/**
 * Secure staff-verified cancel / reschedule request modal.
 * Portaled to document.body so it never clips inside the floating chat widget
 * and stays centered & touch-friendly on all mobile phone screens.
 */
export function ChangeRequestModal({ initialRef = "", onClose }: Props) {
  const { lang } = useLanguage();
  const isEn = lang === "en";

  const [mounted, setMounted] = useState(false);
  const [phone, setPhone] = useState("");
  const [refCode, setRefCode] = useState(initialRef);
  const [op, setOp] = useState<"reschedule" | "cancel">("reschedule");
  const [newDate, setNewDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ refCode: string; status: string } | null>(null);

  useEffect(() => {
    setMounted(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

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

  if (!mounted) return null;

  const modal = (
    <div
      className="mg-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? "Request Booking Change" : "Mohon Tukar / Batal"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mg-modal">
        <div className="mg-head">
          <span className="mg-title">
            <span className="mg-title-icon" aria-hidden="true">
              <CalendarClock size={16} />
            </span>
            <span>{isEn ? "Request Date Change / Cancel" : "Mohon Tukar Tarikh / Batal"}</span>
          </span>
          <button type="button" className="icon-btn icon-btn-sq" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <p className="mg-copy">
          {isEn
            ? "For patient security, both your Phone Number and Reference Code (e.g. KV-7X92AB) are required. Clinic staff will verify and confirm your request (FAQ #11: RM20 fee if < 24h)."
            : "Demi keselamatan pesakit, kedua-dua Nombor Telefon dan Kod Rujukan (cth: KV-7X92AB) diperlukan. Staf klinik akan menyemak dan mengesahkan permohonan anda (FAQ #11: caj RM20 jika < 24 jam)."}
        </p>

        {done ? (
          <div className="mg-success" role="status">
            <div className="mg-success-head">
              <ShieldCheck size={18} />
              <strong>{isEn ? "Request Sent for Staff Verification" : "Permohonan Dihantar untuk Semakan Staf"}</strong>
            </div>
            <p className="mg-success-body">
              {isEn ? "Reference Code:" : "Kod Rujukan:"} <span className="mono">{done.refCode}</span>
              <br />
              {done.status}
            </p>
            <button type="button" className="btn-secondary mg-done-btn" onClick={onClose}>
              {isEn ? "Close" : "Tutup"}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mg-form">
            <div className="mg-field-grid">
              <label className="mg-label">
                <span>{isEn ? "Reference Code" : "Kod Rujukan"}</span>
                <input
                  type="text"
                  className="mg-input mono"
                  value={refCode}
                  onChange={(e) => setRefCode(e.target.value.toUpperCase())}
                  placeholder="KV-7X92AB"
                  autoComplete="off"
                  required
                />
              </label>

              <label className="mg-label">
                <span>{isEn ? "Phone Number" : "Nombor Telefon"}</span>
                <input
                  type="tel"
                  className="mg-input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="012-345 6789"
                  autoComplete="tel"
                  required
                />
              </label>
            </div>

            <div className="mg-seg" role="tablist" aria-label={isEn ? "Request type" : "Jenis permohonan"}>
              <button
                type="button"
                role="tab"
                aria-selected={op === "reschedule"}
                className={op === "reschedule" ? "mg-seg-btn active" : "mg-seg-btn"}
                onClick={() => setOp("reschedule")}
              >
                {isEn ? "Change Date" : "Tukar Tarikh"}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={op === "cancel"}
                className={op === "cancel" ? "mg-seg-btn active danger" : "mg-seg-btn"}
                onClick={() => setOp("cancel")}
              >
                {isEn ? "Cancel Booking" : "Mohon Batal"}
              </button>
            </div>

            {op === "reschedule" && (
              <label className="mg-label">
                <span>
                  {isEn
                    ? "Preferred New Date (Mon–Sat, excl. public holidays)"
                    : "Tarikh Baharu Pilihan (Isn–Sab, kecuali cuti umum)"}
                </span>
                <input
                  type="date"
                  className="mg-input"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  required
                />
              </label>
            )}

            {error && <p className="inline-error mg-err">{error}</p>}

            <button type="submit" className="btn-primary mg-submit" disabled={submitting}>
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

  return createPortal(modal, document.body);
}
