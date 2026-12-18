"use client";

import { useState } from "react";
import { CalendarPlus, Check, Copy } from "lucide-react";
import type { BookingFields } from "@/lib/types";
import { formatDateMs } from "@/lib/booking";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { CalendarIcon, CheckIcon } from "./Icons";

type ConfirmedReceipt = {
  row: number;
  savedAt: string;
  status: string;
  refCode: string;
  prepNote?: { id: number; text: string } | null;
  patientEmail?: string;
  patientEmailSent?: boolean;
  emailWarning?: string;
};

type Props = {
  fields: BookingFields;
  idempotencyKey: string;
  bookingEnabled: boolean;
  onConfirmed: (receipt: ConfirmedReceipt) => void;
  onEditRequest: () => void;
};

export function BookingCard({ fields, idempotencyKey, bookingEnabled, onConfirmed, onEditRequest }: Props) {
  const { lang } = useLanguage();
  const isEn = lang === "en";
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ConfirmedReceipt | null>(null);
  const [copied, setCopied] = useState(false);
  const [patientEmail, setPatientEmail] = useState("");

  function downloadIcs() {
    if (!fields.date) return;
    const ymd = fields.date.replace(/-/g, "");
    const uid = `${idempotencyKey}@klinikvista.local`;
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    const summary = `KlinikVista — ${fields.service ?? "Temu Janji"} (${fields.branch ?? ""})`;
    const desc = `Nama: ${fields.name ?? ""}\\nTelefon: ${fields.phone ?? ""}\\nCawangan: ${fields.branch ?? ""}\\nServis: ${fields.service ?? ""}\\nStatus: Menunggu pengesahan staf klinik.`;
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//KlinikVista//Appointment//EN",
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd}`,
      `SUMMARY:${summary}`,
      `LOCATION:KlinikVista ${fields.branch ?? ""}`,
      `DESCRIPTION:${desc}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `KlinikVista-${ymd}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function copySummary() {
    if (!receipt) return;
    const text = [
      "KlinikVista — Ringkasan Permintaan Temu Janji",
      `Kod Rujukan: ${receipt.refCode}`,
      `Nama: ${fields.name}`,
      `Telefon: ${fields.phone}`,
      `Cawangan: ${fields.branch}`,
      `Servis: ${fields.service}`,
      `Tarikh: ${fields.date ? formatDateMs(fields.date) : "-"}`,
      `Status: ${receipt.status} (Baris #${receipt.row})`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure in restricted contexts
    }
  }

  async function handleConfirm() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...fields,
          idempotencyKey,
          patientEmail: patientEmail.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Tempahan gagal disimpan.");
        return;
      }
      const next: ConfirmedReceipt = {
        row: data.row,
        savedAt: data.savedAt,
        status: data.status,
        refCode: data.refCode || `KV-${String(data.row).padStart(4, "0")}`,
        prepNote: data.prepNote ?? null,
        patientEmail: patientEmail.trim() || undefined,
        patientEmailSent: Boolean(data.patientEmailSent),
        emailWarning: typeof data.emailWarning === "string" ? data.emailWarning : undefined,
      };
      setReceipt(next);
      onConfirmed(next);
    } catch {
      setError("Gagal menghubungi pelayan. Sila semak sambungan internet anda.");
    } finally {
      setSubmitting(false);
    }
  }

  if (receipt) {
    return (
      <div className="booking-card confirmed" role="status" aria-live="polite">
        <p className="booking-title">
          <CheckIcon /> Permintaan temu janji direkodkan
        </p>
        <dl className="booking-grid">
          <dt>{isEn ? "Ref Code" : "Kod Rujukan"}</dt>
          <dd className="mono tabular" style={{ color: "var(--accent)", fontWeight: 800 }}>
            {receipt.refCode}
          </dd>
          <dt>Nama</dt>
          <dd>{fields.name}</dd>
          <dt>Telefon</dt>
          <dd className="tabular">{fields.phone}</dd>
          <dt>Cawangan</dt>
          <dd>{fields.branch}</dd>
          <dt>Servis</dt>
          <dd>{fields.service}</dd>
          <dt>Tarikh</dt>
          <dd>{fields.date ? formatDateMs(fields.date) : "-"}</dd>
          <dt>Status</dt>
          <dd>{receipt.status}</dd>
          <dt>Rekod Sheet</dt>
          <dd className="mono tabular">Temu Janji · Baris #{receipt.row}</dd>
        </dl>
        <p style={{ margin: 0, fontSize: 13, color: "var(--ok-ink)" }}>
          {isEn
            ? "Save your Reference Code if you need to request a date change or cancellation. Clinic staff will contact you to confirm."
            : "Simpan Kod Rujukan ini jika anda perlu memohon tukar tarikh atau pembatalan. Staf klinik akan menghubungi anda untuk pengesahan."}
        </p>

        {receipt.patientEmail && (
          <p
            style={{
              margin: "8px 0 0",
              fontSize: 12.5,
              color: receipt.patientEmailSent ? "var(--ok-ink)" : "#92400E",
              fontWeight: 500,
            }}
          >
            {receipt.patientEmailSent
              ? isEn
                ? `✓ Receipt & Ref Code emailed to ${receipt.patientEmail}`
                : `✓ Salinan resit & Kod Rujukan telah dihantar ke ${receipt.patientEmail}`
              : isEn
                ? `Note: Booking is saved, but receipt email could not be sent to ${receipt.patientEmail} (check Apps Script deployment).`
                : `Nota: Tempahan telah disimpan, tetapi e-mel resit belum dapat dihantar ke ${receipt.patientEmail} (sila pastikan Apps Script telah di-deploy ke versi terkini).`}
          </p>
        )}

        <div className="booking-actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn-secondary" style={{ fontSize: 12.5, padding: "7px 12px" }} onClick={downloadIcs}>
            <CalendarPlus size={14} />
            <span>{isEn ? "Add to Calendar (.ics)" : "Simpan ke Kalendar (.ics)"}</span>
          </button>
          <button type="button" className="btn-secondary" style={{ fontSize: 12.5, padding: "7px 12px" }} onClick={copySummary}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? (isEn ? "Copied!" : "Disalin!") : isEn ? "Copy Summary" : "Salin Ringkasan"}</span>
          </button>
        </div>

        {receipt.prepNote && (
          <div className="prep-note">
            <strong>Persediaan sebelum checkup (FAQ #{receipt.prepNote.id}):</strong> {receipt.prepNote.text}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="booking-card">
      <p className="booking-title">
        <CalendarIcon /> Semak permintaan temu janji
      </p>
      <dl className="booking-grid">
        <dt>Nama</dt>
        <dd>{fields.name}</dd>
        <dt>Telefon</dt>
        <dd className="tabular">{fields.phone}</dd>
        <dt>Cawangan</dt>
        <dd>{fields.branch}</dd>
        <dt>Servis</dt>
        <dd>{fields.service}</dd>
        <dt>Tarikh</dt>
        <dd>{fields.date ? formatDateMs(fields.date) : "-"}</dd>
      </dl>

      <label style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 14, fontSize: 12.5, color: "var(--ink-secondary)" }}>
        <span>{isEn ? "Email (optional — receive receipt & Ref Code)" : "E-mel (pilihan — terima salinan resit & Kod Rujukan)"}</span>
        <input
          type="email"
          className="mg-input"
          style={{ height: 36, fontSize: 13.5 }}
          value={patientEmail}
          onChange={(e) => setPatientEmail(e.target.value)}
          placeholder="nama@contoh.com"
          disabled={submitting}
        />
      </label>

      <div className="booking-actions">
        <button
          type="button"
          className="btn-primary"
          disabled={submitting || !bookingEnabled}
          onClick={handleConfirm}
        >
          {submitting ? "Menyimpan ke Sheet…" : "Sahkan & Hantar"}
        </button>
        <button type="button" className="btn-secondary" disabled={submitting} onClick={onEditRequest}>
          Ubah butiran
        </button>
      </div>

      {!bookingEnabled && (
        <p className="inline-error">
          Mod bacaan sahaja aktif (Apps Script bridge belum disambungkan di env).
        </p>
      )}
      {error && <p className="inline-error">{error}</p>}
    </div>
  );
}
