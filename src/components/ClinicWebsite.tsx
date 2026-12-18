"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChatApp } from "./ChatApp";
import { AiSupportIcon, ClinicMark } from "./Icons";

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

const BRANCH_PHOTOS = ["/images/clinic-kuching-central.jpg", "/images/clinic-tabuan-jaya.jpg", "/images/clinic-miri.jpg"];

/* ------------------------------------------------------------------ */
/* Inline line icons (1.6px stroke, Lucide geometry)                   */
/* ------------------------------------------------------------------ */

const stroke = { stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };

const PinIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
    <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);
const ClockIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);
const QrIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <path d="M14 14h3v3M21 14v.01M14 21h.01M17.5 17.5H21V21h-3.5" />
  </svg>
);
const SirenIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
    <path d="M7 18v-6a5 5 0 0 1 10 0v6" />
    <path d="M5 21a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1Z" />
    <path d="M21 12h1M18.5 4.5 18 5M2 12h1M12 2v1M4.93 4.93l.71.71" />
  </svg>
);
const Chevron = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" {...stroke} strokeWidth={2.2}>
    <path d="m9 6 6 6-6 6" />
  </svg>
);
const Spark = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.5 14 9l6.5 2L14 13l-2 6.5L10 13 3.5 11 10 9Z" fill="currentColor" />
  </svg>
);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** "Isnin hingga Jumaat, 9 pagi hingga 9 malam. Sabtu, ..." -> separate lines for the bento card. */
function splitHours(text: string): string[] {
  return text
    .split(/\.\s+/)
    .map((s) => s.replace(/\.$/, "").trim())
    .filter(Boolean)
    .slice(0, 3);
}

function splitPayment(text: string): string[] {
  return text
    .split(/\.\s+/)
    .map((s) => s.replace(/\.$/, "").trim())
    .filter(Boolean)
    .slice(0, 2);
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

type Props = { branches: string[]; hoursText: string; paymentText: string; faqCount: number };

export function ClinicWebsite({ branches, hoursText, paymentText, faqCount }: Props) {
  const [chatOpen, setChatOpen] = useState(false);
  const [queuedPrompt, setQueuedPrompt] = useState<{ id: number; text: string } | null>(null);

  // Close the floating assistant with Escape.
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
  const hoursLines = splitHours(hoursText);
  const paymentLines = splitPayment(paymentText);

  return (
    <div className="ap">
      {/* ---------------- Navbar ---------------- */}
      <header className="ap-nav">
        <div className="ap-container ap-nav-inner">
          <a href="#top" className="ap-logo" aria-label="KlinikVista, ke atas">
            <span className="ap-logo-mark">
              <ClinicMark size={14} />
            </span>
            KlinikVista
          </a>

          <nav className="ap-nav-links" aria-label="Navigasi utama">
            <a href="#servis">Servis</a>
            <a href="#cawangan">Cawangan</a>
            <Link href="/chat">Chat Skrin Penuh</Link>
          </nav>

          <div className="ap-nav-right">
            <button type="button" className="ap-pill ap-pill-sm" onClick={() => setChatOpen(true)}>
              <Spark />
              Tanya AI
            </button>
            <span className="ap-lang" title="Bahasa Malaysia">
              BM
            </span>
          </div>
        </div>
      </header>

      <main id="top">
        {/* ---------------- Hero ---------------- */}
        <section className="ap-hero">
          <div className="ap-container">
            <h1 className="ap-h1">
              Rawatan klinik moden.
              <br />
              Ditempah dalam seminit.
            </h1>
            <p className="ap-hero-sub">
              {branchLabel} · Disegerakkan secara langsung dengan Pembantu AI KlinikVista.
            </p>
            <div className="ap-hero-cta">
              <button type="button" className="ap-pill" onClick={() => openWithPrompt("Saya nak buat temu janji")}>
                Tempah Temu Janji AI
              </button>
              <a href="#servis" className="ap-link">
                Lihat Servis &amp; Harga <Chevron />
              </a>
            </div>

            {/* Showcase: clinic photo + phone mockup of the assistant */}
            <div className="ap-showcase">
              <div className="ap-showcase-photo">
                <Image
                  src="/images/family-care.jpg"
                  alt="Doktor KlinikVista sedang berbincang dengan pesakit"
                  fill
                  priority
                  sizes="(max-width: 900px) 100vw, 640px"
                  style={{ objectFit: "cover" }}
                />
              </div>
              <div className="ap-showcase-side">
                <div className="ap-phone" aria-hidden="true">
                  <div className="ap-phone-notch" />
                  <div className="ap-phone-status">
                    <span>9:41</span>
                  </div>
                  <div className="ap-phone-head">
                    <span className="ap-phone-avatar">
                      <AiSupportIcon size={13} />
                    </span>
                    <div>
                      <strong>KlinikVista AI</strong>
                      <span>
                        <i className="ap-dot" /> Aktif
                      </span>
                    </div>
                  </div>
                  <div className="ap-phone-body">
                    <p className="ap-bub ap-bub-in">Cawangan mana pilihan anda, {branches[0] ?? "Shah Alam"} atau {branches[1] ?? "Klang"}?</p>
                    <p className="ap-bub ap-bub-out">{branches[0] ?? "Shah Alam"}, Isnin 10:00 pagi</p>
                    <p className="ap-bub ap-bub-in">
                      Permintaan temu janji direkodkan. Staf kami akan menghubungi anda untuk pengesahan.
                    </p>
                    <p className="ap-bub ap-bub-ok">Disimpan · Isnin, 10:00</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick info bento */}
            <div className="ap-info-grid">
              <article className="ap-info">
                <span className="ap-info-ic">
                  <PinIcon />
                </span>
                <h3>Cawangan</h3>
                <p>{branchLabel}</p>
                <p>{branches.length} cawangan aktif</p>
              </article>
              <article className="ap-info">
                <span className="ap-info-ic">
                  <ClockIcon />
                </span>
                <h3>Waktu Operasi</h3>
                {hoursLines.map((l) => (
                  <p key={l}>{l}</p>
                ))}
              </article>
              <article className="ap-info">
                <span className="ap-info-ic">
                  <QrIcon />
                </span>
                <h3>Pembayaran</h3>
                {paymentLines.map((l) => (
                  <p key={l}>{l}</p>
                ))}
              </article>
              <a href="tel:999" className="ap-info ap-info-danger">
                <span className="ap-info-ic">
                  <SirenIcon />
                </span>
                <h3>Kecemasan 999</h3>
                <p>Hubungi 999 atau terus ke jabatan kecemasan terdekat.</p>
              </a>
            </div>
          </div>
        </section>

        {/* ---------------- Services ---------------- */}
        <section id="servis" className="ap-section">
          <div className="ap-container">
            <header className="ap-section-head">
              <h2>Servis Klinik</h2>
              <p>Klik mana-mana servis untuk menyemak harga terkini atau menempah melalui Pembantu AI.</p>
            </header>

            <div className="ap-svc-grid">
              {SERVICES.map((svc) => (
                <button key={svc.title} type="button" className="ap-svc" onClick={() => openWithPrompt(svc.prompt)}>
                  <div className="ap-svc-text">
                    <h3>{svc.title}</h3>
                    <p>{svc.desc}</p>
                    <span className="ap-link">
                      Tanya harga &amp; tempah <Chevron />
                    </span>
                  </div>
                  <div className="ap-svc-photo">
                    <Image src={svc.image} alt="" fill sizes="(max-width: 640px) 90vw, 200px" style={{ objectFit: "cover" }} />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------- Branches ---------------- */}
        <section id="cawangan" className="ap-section ap-section-tight">
          <div className="ap-container">
            <header className="ap-section-head">
              <h2>Cawangan Kami</h2>
              <p>Senarai cawangan disegerakkan terus daripada Google Sheet FAQ rasmi klinik.</p>
            </header>

            <div className="ap-branch-grid">
              {branches.map((branch, idx) => (
                <article key={branch} className="ap-branch">
                  <div className="ap-branch-photo">
                    <Image
                      src={BRANCH_PHOTOS[idx % BRANCH_PHOTOS.length]}
                      alt={`Cawangan KlinikVista ${branch}`}
                      fill
                      sizes="(max-width: 760px) 100vw, 500px"
                      style={{ objectFit: "cover" }}
                    />
                  </div>
                  <div className="ap-branch-body">
                    <h3>KlinikVista {branch}</h3>
                    <p>{hoursLines.join(" · ")}</p>
                    <button
                      type="button"
                      className="ap-pill ap-pill-sm"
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

      {/* ---------------- Footer ---------------- */}
      <footer className="ap-footer">
        <div className="ap-container ap-footer-inner">
          <p>
            KlinikVista · Sistem demo penilaian teknikal (data rekaan sepenuhnya) · {faqCount} FAQ langsung dari Google Sheet.
          </p>
          <a href="tel:999" className="ap-footer-sos">
            Kecemasan: Hubungi 999
          </a>
        </div>
      </footer>

      {/* ---------------- Floating AI assistant ---------------- */}
      {chatOpen ? (
        <div className="widget-frame" role="dialog" aria-label="Pembantu AI KlinikVista">
          <ChatApp mode="widget" queuedPrompt={queuedPrompt} onCloseWidget={() => setChatOpen(false)} />
        </div>
      ) : (
        <button type="button" className="ap-fab" onClick={() => setChatOpen(true)} aria-label="Buka Pembantu AI KlinikVista">
          <span className="ap-fab-dot" aria-hidden="true" />
          KlinikVista AI
        </button>
      )}
    </div>
  );
}
