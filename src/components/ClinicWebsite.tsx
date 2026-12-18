"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChatApp } from "./ChatApp";
import { AiSupportIcon, CalendarIcon, CheckIcon, ClinicMark } from "./Icons";

/* ------------------------------------------------------------------ */
/* Static content                                                      */
/* ------------------------------------------------------------------ */

type ServiceCard = { title: string; desc: string; image: string; prompt: string };

const SERVICES: ServiceCard[] = [
  {
    title: "Konsultasi Doktor",
    desc: "Pemeriksaan kesihatan umum, rawatan gejala ringan dan rujukan doktor bertauliah.",
    image: "/images/svc-consultation.jpg",
    prompt: "Berapa harga konsultasi doktor dan ada caj tambahan waktu malam?",
  },
  {
    title: "Medical Checkup Asas",
    desc: "Saringan kesihatan lengkap termasuk ujian asas dan penerangan keputusan oleh doktor.",
    image: "/images/svc-screening.jpg",
    prompt: "Berapa harga medical checkup asas dan perlu berpuasa tak?",
  },
  {
    title: "Vaksin Influenza",
    desc: "Perlindungan tahunan influenza untuk individu dan keluarga. Diskaun kumpulan tersedia.",
    image: "/images/svc-vaccination.jpg",
    prompt: "Berapa harga vaksin influenza dan kalau 3 orang ada diskaun?",
  },
  {
    title: "Ujian Darah & Cuci Luka",
    desc: "Ujian darah gula & kolesterol serta rawatan cucian luka bersama pemeriksaan doktor.",
    image: "/images/svc-followup.jpg",
    prompt: "Berapa harga ujian darah gula kolesterol dan cuci luka?",
  },
];

const BRANCH_PHOTOS = [
  "/images/clinic-kuching-central.jpg",
  "/images/clinic-tabuan-jaya.jpg",
  "/images/clinic-miri.jpg",
];

/* ------------------------------------------------------------------ */
/* Inline line icons (1.75px stroke)                                   */
/* ------------------------------------------------------------------ */

const stroke = {
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  fill: "none",
};

const PinIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
    <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

const ClockIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

const CardPayIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="M3 10h18M7 15h4" />
  </svg>
);

const SirenIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
    <path d="M7 18v-6a5 5 0 0 1 10 0v6" />
    <path d="M5 21a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1Z" />
    <path d="M21 12h1M18.5 4.5 18 5M2 12h1M12 2v1M4.93 4.93l.71.71" />
  </svg>
);

const ChatBubbleIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z" />
  </svg>
);

const Chevron = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" {...stroke} strokeWidth={2.2}>
    <path d="m9 6 6 6-6 6" />
  </svg>
);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function splitSentences(text: string, max: number): string[] {
  return text
    .split(/\.\s+/)
    .map((s) => s.replace(/\.$/, "").trim())
    .filter(Boolean)
    .slice(0, max);
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

type Props = { branches: string[]; hoursText: string; paymentText: string; faqCount: number };

export function ClinicWebsite({ branches, hoursText, paymentText, faqCount }: Props) {
  const [chatOpen, setChatOpen] = useState(false);
  const [queuedPrompt, setQueuedPrompt] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    if (!chatOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setChatOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chatOpen]);

  function openWithPrompt(text: string) {
    setChatOpen(true);
    setQueuedPrompt({ id: Date.now(), text });
  }

  const branchLabel = branches.join(" & ");
  const hoursLines = splitSentences(hoursText, 3);
  const paymentLines = splitSentences(paymentText, 2);
  const primaryBranch = branches[0] ?? "Shah Alam";

  return (
    <div className="gl">
      {/* Ambient soft mint/teal orbs behind glass surfaces */}
      <div className="gl-orb gl-orb-hero-left" aria-hidden="true" />
      <div className="gl-orb gl-orb-hero-right" aria-hidden="true" />
      <div className="gl-orb gl-orb-svc" aria-hidden="true" />
      <div className="gl-orb gl-orb-branch" aria-hidden="true" />

      {/* ---------------- Sticky Frosted Navbar ---------------- */}
      <header className="gl-nav">
        <div className="gl-wrap gl-nav-inner">
          <a href="#top" className="gl-logo" aria-label="KlinikVista, ke atas">
            <span className="gl-logo-mark">
              <ClinicMark size={15} />
            </span>
            <span>KlinikVista</span>
          </a>

          <nav className="gl-nav-links" aria-label="Navigasi utama">
            <a href="#servis">Servis</a>
            <a href="#cawangan">Cawangan</a>
            <Link href="/chat">Chat Skrin Penuh</Link>
          </nav>

          <div className="gl-nav-right">
            <button type="button" className="gl-btn gl-btn-sm" onClick={() => setChatOpen(true)}>
              <ChatBubbleIcon />
              <span>Tanya AI</span>
            </button>
            <span className="gl-lang" title="Bahasa Malaysia">
              BM
            </span>
          </div>
        </div>
      </header>

      <main id="top" className="gl-main">
        {/* ---------------- Split Hero ---------------- */}
        <section className="gl-hero">
          <div className="gl-wrap">
            <div className="gl-hero-grid">
              <div className="gl-hero-copy">
                <div className="gl-pill-badge">
                  <span className="gl-live-dot" aria-hidden="true" />
                  <span>
                    {branches.length} Cawangan Aktif · {branchLabel}
                  </span>
                </div>

                <h1 className="gl-h1">
                  Rawatan klinik moden.
                  <br />
                  Ditempah dalam seminit.
                </h1>

                <p className="gl-lede">
                  Semak harga servis, syarat berpuasa, diskaun kumpulan dan buat permintaan temu
                  janji terus melalui Pembantu AI KlinikVista.
                </p>

                <div className="gl-hero-cta">
                  <button
                    type="button"
                    className="gl-btn"
                    onClick={() => openWithPrompt("Saya nak buat temu janji")}
                  >
                    <CalendarIcon size={16} />
                    <span>Tempah Temu Janji AI</span>
                  </button>
                  <a href="#servis" className="gl-btn-glass">
                    Lihat Servis &amp; Harga
                  </a>
                </div>

                <div className="gl-trust-row">
                  <span>
                    <CheckIcon size={14} /> Tiada caj tersembunyi
                  </span>
                  <span>
                    <CheckIcon size={14} /> Doktor bertauliah
                  </span>
                  <span>
                    <CheckIcon size={14} /> {faqCount} FAQ disegerakkan
                  </span>
                </div>
              </div>

              <div className="gl-hero-media">
                <div className="gl-hero-photo">
                  <Image
                    src="/images/family-care.jpg"
                    alt="Konsultasi pesakit bersama doktor di KlinikVista"
                    fill
                    priority
                    sizes="(max-width: 960px) 100vw, 560px"
                    style={{ objectFit: "cover" }}
                  />
                </div>

                {/* Floating frosted-glass AI booking card */}
                <aside className="gl-float-card" aria-label="Pratonton Pembantu AI KlinikVista">
                  <div className="gl-float-head">
                    <span className="gl-float-title">
                      <AiSupportIcon size={15} />
                      <span>Pembantu AI KlinikVista</span>
                    </span>
                    <span className="gl-live-dot" aria-hidden="true" />
                  </div>
                  <p className="gl-float-text">
                    Temu janji di cawangan {primaryBranch} pada Isnin, 10:00 pagi sedia untuk disemak.
                  </p>
                  <div className="gl-float-actions">
                    <button
                      type="button"
                      className="gl-btn gl-btn-xs"
                      onClick={() => openWithPrompt(`Saya nak buat temu janji di cawangan ${primaryBranch}`)}
                    >
                      Sahkan Temu Janji
                    </button>
                    <button
                      type="button"
                      className="gl-btn-glass gl-btn-xs"
                      onClick={() => openWithPrompt("Bila waktu operasi klinik?")}
                    >
                      Ubah Masa
                    </button>
                  </div>
                  <div className="gl-float-foot">
                    <CheckIcon size={13} />
                    <span>Disimpan ke Sheet · Menunggu pengesahan staf</span>
                  </div>
                </aside>
              </div>
            </div>

            {/* ---------------- 4-Column Frosted Info Bar ---------------- */}
            <div className="gl-info-grid">
              <article className="gl-info-card">
                <span className="gl-ic-badge">
                  <PinIcon />
                </span>
                <h3>Cawangan</h3>
                <p className="gl-info-strong">{branchLabel}</p>
                <p>{branches.length} cawangan aktif</p>
              </article>

              <article className="gl-info-card">
                <span className="gl-ic-badge">
                  <ClockIcon />
                </span>
                <h3>Waktu Operasi</h3>
                {hoursLines.map((line, i) => (
                  <p key={line} className={i === 0 ? "gl-info-strong" : undefined}>
                    {line}
                  </p>
                ))}
              </article>

              <article className="gl-info-card">
                <span className="gl-ic-badge">
                  <CardPayIcon />
                </span>
                <h3>Pembayaran</h3>
                {paymentLines.map((line, i) => (
                  <p key={line} className={i === 0 ? "gl-info-strong" : undefined}>
                    {line}
                  </p>
                ))}
              </article>

              <a href="tel:999" className="gl-info-card gl-info-danger">
                <span className="gl-ic-badge gl-ic-danger">
                  <SirenIcon />
                </span>
                <h3>Kecemasan 999</h3>
                <p>Hubungi 999 atau terus ke jabatan kecemasan terdekat.</p>
              </a>
            </div>
          </div>
        </section>

        {/* ---------------- Servis Klinik 2×2 Frosted Grid ---------------- */}
        <section id="servis" className="gl-section">
          <div className="gl-wrap">
            <header className="gl-section-head">
              <h2>Servis Klinik</h2>
              <p>
                Klik mana-mana servis untuk menyemak harga terkini atau menempah melalui Pembantu AI.
              </p>
            </header>

            <div className="gl-svc-grid">
              {SERVICES.map((svc) => (
                <button
                  key={svc.title}
                  type="button"
                  className="gl-svc-card"
                  onClick={() => openWithPrompt(svc.prompt)}
                >
                  <div className="gl-svc-thumb">
                    <Image
                      src={svc.image}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 100vw, 136px"
                      style={{ objectFit: "cover" }}
                    />
                  </div>
                  <div className="gl-svc-body">
                    <h3>{svc.title}</h3>
                    <p>{svc.desc}</p>
                    <span className="gl-teal-link">
                      Tanya harga &amp; tempah <Chevron />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------- Cawangan Kami 2-Column Frosted Grid ---------------- */}
        <section id="cawangan" className="gl-section">
          <div className="gl-wrap">
            <header className="gl-section-head">
              <h2>Cawangan Kami</h2>
              <p>Senarai cawangan disegerakkan terus daripada Google Sheet FAQ rasmi klinik.</p>
            </header>

            <div className="gl-branch-grid">
              {branches.map((branch, idx) => (
                <article key={branch} className="gl-branch-card">
                  <div className="gl-branch-photo">
                    <Image
                      src={BRANCH_PHOTOS[idx % BRANCH_PHOTOS.length]}
                      alt={`Cawangan KlinikVista ${branch}`}
                      fill
                      sizes="(max-width: 760px) 100vw, 540px"
                      style={{ objectFit: "cover" }}
                    />
                  </div>
                  <div className="gl-branch-body">
                    <h3>KlinikVista {branch}</h3>
                    <p>{hoursLines.join(" · ")}</p>
                    <button
                      type="button"
                      className="gl-btn gl-btn-full"
                      onClick={() => openWithPrompt(`Saya nak buat temu janji di cawangan ${branch}`)}
                    >
                      Tempah di {branch}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* ---------------- Minimal Frosted Footer ---------------- */}
      <footer className="gl-footer">
        <div className="gl-wrap gl-footer-inner">
          <p>
            KlinikVista · Sistem demo penilaian teknikal (data rekaan sepenuhnya) · {faqCount} FAQ
            langsung.
          </p>
          <a href="tel:999" className="gl-footer-sos">
            Kecemasan: Hubungi 999
          </a>
        </div>
      </footer>

      {/* ---------------- Floating Frosted Teal AI Trigger / Chat Widget ---------------- */}
      {chatOpen ? (
        <div className="widget-frame" role="dialog" aria-label="Pembantu AI KlinikVista">
          <ChatApp
            mode="widget"
            queuedPrompt={queuedPrompt}
            onCloseWidget={() => setChatOpen(false)}
          />
        </div>
      ) : (
        <button
          type="button"
          className="gl-fab"
          onClick={() => setChatOpen(true)}
          aria-label="Buka Pembantu AI KlinikVista"
        >
          <span className="gl-fab-dot" aria-hidden="true" />
          <span>KlinikVista AI</span>
        </button>
      )}
    </div>
  );
}
