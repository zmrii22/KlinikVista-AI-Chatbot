"use client";

import { useState } from "react";
import { Calculator, Minus, Plus, Sparkles } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";

type CalcService = {
  id: string;
  labelBm: string;
  labelEn: string;
  basePrice: number;
  requiresConsult?: boolean;
  groupDiscountEligible?: boolean;
  eveningSurchargeEligible?: boolean;
};

const CALC_SERVICES: CalcService[] = [
  {
    id: "Konsultasi doktor",
    labelBm: "Konsultasi Doktor",
    labelEn: "Doctor Consultation",
    basePrice: 40,
    eveningSurchargeEligible: true,
  },
  {
    id: "Medical checkup asas",
    labelBm: "Medical Checkup Asas",
    labelEn: "Basic Medical Checkup",
    basePrice: 150,
    groupDiscountEligible: true,
  },
  {
    id: "Ujian darah gula dan kolesterol",
    labelBm: "Ujian Darah Gula & Kolesterol",
    labelEn: "Blood Sugar & Cholesterol Test",
    basePrice: 60,
  },
  {
    id: "Vaksin influenza",
    labelBm: "Vaksin Influenza",
    labelEn: "Influenza Vaccine",
    basePrice: 90,
    groupDiscountEligible: true,
  },
  {
    id: "Cuci luka",
    labelBm: "Cuci Luka",
    labelEn: "Wound Dressing",
    basePrice: 35,
    requiresConsult: true,
    eveningSurchargeEligible: true,
  },
];

type Props = {
  onBookPrompt: (prompt: string) => void;
};

export function PriceCalculator({ onBookPrompt }: Props) {
  const { lang } = useLanguage();
  const isEn = lang === "en";

  const [selectedId, setSelectedId] = useState(CALC_SERVICES[1].id);
  const [pax, setPax] = useState(3);
  const [evening, setEvening] = useState(false);

  const svc = CALC_SERVICES.find((s) => s.id === selectedId) ?? CALC_SERVICES[0];
  const baseTotal = svc.basePrice * pax;
  const consultTotal = svc.requiresConsult ? 40 * pax : 0;
  const eveningTotal = evening && svc.eveningSurchargeEligible ? 15 * pax : 0;
  const discountAmount = svc.groupDiscountEligible && pax >= 3 ? Math.round(baseTotal * 0.1 * 100) / 100 : 0;
  const grandTotal = baseTotal + consultTotal + eveningTotal - discountAmount;

  function handleAskAndBook() {
    const timeTxt = evening ? (isEn ? "after 6 PM" : "selepas 6 petang") : isEn ? "daytime" : "waktu siang";
    const prompt = isEn
      ? `I want to book ${svc.labelEn} for ${pax} ${pax > 1 ? "people" : "person"} (${timeTxt}).`
      : `Saya nak buat temu janji ${svc.id} untuk ${pax} orang (${timeTxt}).`;
    onBookPrompt(prompt);
  }

  return (
    <div className="calc-card" aria-label={isEn ? "Estimated Price Calculator" : "Kalkulator Anggaran Harga"}>
      <div className="calc-head">
        <span className="calc-badge">
          <Calculator size={15} />
          <span>{isEn ? "Instant Price Estimator (FAQ #1–#7)" : "Kalkulator Anggaran Harga (FAQ #1–#7)"}</span>
        </span>
        <p className="calc-sub">
          {isEn
            ? "Automatically applies 10% group discount (3+ pax for checkup/flu) & RM15 after-6 PM consultation surcharge."
            : "Mengira automatik diskaun kumpulan 10% (3+ orang checkup/vaksin) & caj malam RM15 (≥ 6 ptg)."}
        </p>
      </div>

      <div className="calc-grid">
        <div className="calc-controls">
          <div className="calc-field">
            <span className="calc-label">{isEn ? "Select Service" : "Pilih Servis"}</span>
            <div className="calc-pills">
              {CALC_SERVICES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="calc-pill"
                  aria-pressed={item.id === selectedId}
                  onClick={() => setSelectedId(item.id)}
                >
                  {isEn ? item.labelEn : item.labelBm}
                </button>
              ))}
            </div>
          </div>

          <div className="calc-row-2">
            <div className="calc-field">
              <span className="calc-label">{isEn ? "Patients (Pax)" : "Bilangan Orang"}</span>
              <div className="calc-stepper">
                <button
                  type="button"
                  className="calc-step-btn"
                  onClick={() => setPax((n) => Math.max(1, n - 1))}
                  aria-label="Decrease"
                >
                  <Minus size={14} />
                </button>
                <span className="calc-step-val tabular">{pax}</span>
                <button
                  type="button"
                  className="calc-step-btn"
                  onClick={() => setPax((n) => Math.min(10, n + 1))}
                  aria-label="Increase"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <div className="calc-field">
              <span className="calc-label">{isEn ? "Visit Time" : "Waktu Lawatan"}</span>
              <div className="calc-time-seg">
                <button
                  type="button"
                  className="calc-time-btn"
                  aria-pressed={!evening}
                  onClick={() => setEvening(false)}
                >
                  {isEn ? "Before 6 PM" : "Sebelum 6 ptg"}
                </button>
                <button
                  type="button"
                  className="calc-time-btn"
                  aria-pressed={evening}
                  onClick={() => setEvening(true)}
                >
                  {isEn ? "6 PM onwards" : "≥ 6 ptg"}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="calc-summary">
          <div className="calc-lines tabular">
            <div className="calc-line">
              <span>
                {isEn ? svc.labelEn : svc.labelBm} × {pax}
              </span>
              <span>RM {baseTotal.toFixed(0)}</span>
            </div>

            {consultTotal > 0 && (
              <div className="calc-line">
                <span>{isEn ? "Mandatory doctor consult (FAQ #5)" : "Konsultasi doktor wajib (FAQ #5)"}</span>
                <span>+ RM {consultTotal.toFixed(0)}</span>
              </div>
            )}

            {eveningTotal > 0 && (
              <div className="calc-line">
                <span>{isEn ? "After-6 PM surcharge (FAQ #7)" : "Caj waktu malam ≥ 6 ptg (FAQ #7)"}</span>
                <span>+ RM {eveningTotal.toFixed(0)}</span>
              </div>
            )}

            {discountAmount > 0 && (
              <div className="calc-line calc-line-ok">
                <span>{isEn ? "10% Group Discount (FAQ #6)" : "Diskaun Kumpulan 10% (FAQ #6)"}</span>
                <span>− RM {discountAmount.toFixed(0)}</span>
              </div>
            )}
          </div>

          <div className="calc-total-row tabular">
            <span>{isEn ? "Estimated Total" : "Anggaran Jumlah"}</span>
            <strong>RM {grandTotal.toFixed(0)}</strong>
          </div>

          <p className="calc-footnote">
            {svc.requiresConsult || svc.id === "Konsultasi doktor"
              ? isEn
                ? "* Excludes medication (FAQ #1 & #5)."
                : "* Harga tidak termasuk ubat (FAQ #1 & #5)."
              : isEn
                ? "* Based on live clinic FAQ pricing."
                : "* Berdasarkan kadar FAQ rasmi klinik."}
          </p>

          <button type="button" className="gl-btn gl-btn-full" onClick={handleAskAndBook}>
            <Sparkles size={15} />
            <span>{isEn ? "Book This via AI Assistant" : "Tempah Servis Ini dengan AI"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
