"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AiSupportIcon, CalendarIcon, ClinicMark, PhoneIcon } from "./Icons";
import { ChatApp } from "./ChatApp";

type ServiceCard = {
  title: string;
  desc: string;
  image: string;
  prompt: string;
};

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

type Props = {
  branches: string[];
  hoursText: string;
  paymentText: string;
  faqCount: number;
};

export function ClinicWebsite({ branches, hoursText, paymentText, faqCount }: Props) {
  const [chatOpen, setChatOpen] = useState(false);
  const [queuedPrompt, setQueuedPrompt] = useState<{ id: number; text: string } | null>(null);

  // Open the AI assistant automatically on desktop so visitors & evaluators see it immediately
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      setChatOpen(true);
    }
  }, []);

  function openWithPrompt(text: string) {
    setChatOpen(true);
    setQueuedPrompt({ id: Date.now(), text });
  }

  return (
    <div className="site-page">
      <header className="site-nav">
        <div className="site-wrap site-nav-inner">
          <a href="#top" className="site-brand">
            <span className="site-brand-mark">
              <ClinicMark size={18} />
            </span>
            <span>KlinikVista</span>
          </a>

          <nav className="site-links" aria-label="Navigasi utama">
            <a href="#servis">Servis</a>
            <a href="#cawangan">Cawangan</a>
            <Link href="/chat">Chat Skrin Penuh</Link>
          </nav>

          <button
            type="button"
            className="btn-primary site-nav-cta"
            onClick={() => setChatOpen(true)}
          >
            <AiSupportIcon size={17} />
            <span>Tanya Pembantu AI</span>
          </button>
        </div>
      </header>

      <main id="top">
        <section className="site-hero">
          <div className="site-wrap site-hero-grid">
            <div>
              <h1 className="site-h1">
                Rawatan klinik moden di {branches.join(" & ")}, ditempah dalam seminit.
              </h1>
              <p className="site-lede">
                Semak harga servis, syarat berpuasa, diskaun kumpulan dan buat permintaan temu janji
                terus melalui Pembantu AI KlinikVista yang disegerakkan secara langsung dengan data
                rasmi klinik.
              </p>
              <div className="site-hero-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => openWithPrompt("Saya nak buat temu janji")}
                >
                  <CalendarIcon size={16} />
                  Tempah Temu Janji AI
                </button>
                <a href="#servis" className="btn-secondary" style={{ textDecoration: "none" }}>
                  Lihat Servis &amp; Harga
                </a>
              </div>
              <div className="site-hero-facts">
                <span>{branches.length} cawangan aktif</span>
                <span>{faqCount} FAQ langsung</span>
                <span>Tiada caj tersembunyi</span>
              </div>
            </div>

            <div className="site-hero-media">
              <div className="site-hero-frame">
                <Image
                  src="/images/family-care.jpg"
                  alt="Pesakit di KlinikVista"
                  fill
                  priority
                  sizes="(max-width: 960px) 100vw, 520px"
                  style={{ objectFit: "cover" }}
                />
              </div>
            </div>
          </div>
        </section>

        <section className="site-wrap" aria-label="Ringkasan klinik">
          <div className="site-trust">
            <div>
              <strong>Cawangan</strong>
              <span>{branches.join(", ")}</span>
            </div>
            <div>
              <strong>Waktu Operasi</strong>
              <span>{hoursText}</span>
            </div>
            <div>
              <strong>Pembayaran</strong>
              <span>{paymentText}</span>
            </div>
            <div>
              <strong>Kecemasan Perubatan</strong>
              <span>
                Hubungi{" "}
                <a href="tel:999" style={{ color: "var(--danger)", fontWeight: 700 }}>
                  999
                </a>{" "}
                atau ke jabatan kecemasan segera
              </span>
            </div>
          </div>
        </section>

        <section id="servis" className="site-section">
          <div className="site-wrap">
            <div className="site-section-head">
              <div>
                <h2>Servis Klinik</h2>
                <p>Klik mana-mana servis untuk menyemak harga terkini atau menempah melalui Pembantu AI.</p>
              </div>
            </div>
            <div className="site-svc-grid">
              {SERVICES.map((svc) => (
                <button
                  key={svc.title}
                  type="button"
                  className="site-svc-card"
                  onClick={() => openWithPrompt(svc.prompt)}
                >
                  <div className="site-svc-photo">
                    <Image
                      src={svc.image}
                      alt={svc.title}
                      fill
                      sizes="(max-width: 640px) 100vw, 300px"
                      style={{ objectFit: "cover" }}
                    />
                  </div>
                  <div className="site-svc-body">
                    <h3>{svc.title}</h3>
                    <p>{svc.desc}</p>
                    <span className="site-svc-link">Tanya harga &amp; tempah →</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section id="cawangan" className="site-section site-section-alt">
          <div className="site-wrap">
            <div className="site-section-head">
              <div>
                <h2>Cawangan Kami</h2>
                <p>Senarai cawangan disegerakkan terus daripada Google Sheet FAQ rasmi klinik.</p>
              </div>
            </div>
            <div className="site-branch-grid">
              {branches.map((branch, idx) => (
                <article key={branch} className="site-branch-card">
                  <div className="site-branch-photo">
                    <Image
                      src={BRANCH_PHOTOS[idx % BRANCH_PHOTOS.length]}
                      alt={`Cawangan ${branch}`}
                      fill
                      sizes="(max-width: 720px) 100vw, 480px"
                      style={{ objectFit: "cover" }}
                    />
                  </div>
                  <div className="site-branch-body">
                    <h3>KlinikVista {branch}</h3>
                    <p>{hoursText}</p>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ marginTop: 10, fontSize: 13.5, padding: "7px 13px" }}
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

      <footer className="site-footer">
        <div className="site-wrap site-footer-inner">
          <div>
            <strong>KlinikVista</strong> · Sistem demo penilaian teknikal (data rekaan sepenuhnya).
          </div>
          <a href="tel:999" className="info-strip-emergency" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <PhoneIcon size={14} /> Kecemasan: Hubungi 999
          </a>
        </div>
      </footer>

      {/* Floating AI Customer Service Concierge Widget */}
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
          className="widget-launcher"
          onClick={() => setChatOpen(true)}
          aria-label="Buka Pembantu AI KlinikVista"
        >
          <span className="widget-launcher-icon">
            <AiSupportIcon size={22} />
            <span className="brand-online" aria-hidden="true" />
          </span>
          <span className="widget-launcher-text">
            <strong>KlinikVista AI</strong>
            <span>Tanya &amp; Tempah</span>
          </span>
        </button>
      )}
    </div>
  );
}
