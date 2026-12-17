"use client";

import { useState } from "react";
import type { BookingFields } from "@/lib/types";
import { formatDateMs } from "@/lib/booking";
import { CalendarIcon, CheckIcon } from "./Icons";

type ConfirmedReceipt = {
  row: number;
  savedAt: string;
  status: string;
  prepNote?: { id: number; text: string } | null;
};

type Props = {
  fields: BookingFields;
  idempotencyKey: string;
  bookingEnabled: boolean;
  onConfirmed: (receipt: ConfirmedReceipt) => void;
  onEditRequest: () => void;
};

export function BookingCard({ fields, idempotencyKey, bookingEnabled, onConfirmed, onEditRequest }: Props) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ConfirmedReceipt | null>(null);

  async function handleConfirm() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, idempotencyKey }),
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
        prepNote: data.prepNote ?? null,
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
        <p style={{ margin: 0, fontSize: 13.5, color: "var(--ok-ink)" }}>
          Staf klinik akan menghubungi anda untuk pengesahan temu janji.
        </p>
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
