"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Home, MapPin, MessageSquare, Stethoscope } from "lucide-react";
import { ChatApp } from "./ChatApp";
import { AiSupportIcon, CalendarIcon, CheckIcon, ClinicMark } from "./Icons";
import { LanguageToggle } from "./ui/LanguageToggle";
import { LiquidNavbar, type LiquidNavItem } from "./ui/liquid-glass-navbar";
import { PriceCalculator } from "./PriceCalculator";
import { getClinicOpenStatus } from "@/lib/clinic-status";
import { useLanguage } from "@/lib/i18n/LanguageContext";

const SERVICE_IMAGES = [
  "/images/svc-consultation.jpg",
  "/images/svc-screening.jpg",
  "/images/svc-vaccination.jpg",
  "/images/svc-followup.jpg",
];

const BRANCH_PHOTOS = [
  "/images/clinic-kuching-central.jpg",
  "/images/clinic-tabuan-jaya.jpg",
  "/images/clinic-miri.jpg",
];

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

function splitSentences(text: string, max: number): string[] {
  return text
    .split(/\.\s+/)
    .map((s) => s.replace(/\.$/, "").trim())
    .filter(Boolean)
    .slice(0, max);
}

type Props = { branches: string[]; hoursText: string; paymentText: string; faqCount: number };

export function ClinicWebsite({ branches, hoursText, paymentText, faqCount }: Props) {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const [chatOpen, setChatOpen] = useState(false);
  const [navActive, setNavActive] = useState(0);
  const [queuedPrompt, setQueuedPrompt] = useState<{ id: number; text: string } | null>(null);
  const [openStatus, setOpenStatus] = useState(() => getClinicOpenStatus());

  useEffect(() => {
    const id = setInterval(() => setOpenStatus(getClinicOpenStatus()), 60_000);
    return () => clearInterval(id);
  }, []);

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

  const navItems: LiquidNavItem[] = [
    { label: t.navHome, icon: <Home size={15} />, fx: "glow" },
    { label: t.navServices, icon: <Stethoscope size={15} />, fx: "pop" },
    { label: t.navBranches, icon: <MapPin size={15} />, fx: "drop" },
    { label: t.navFullChat, icon: <MessageSquare size={15} />, fx: "wave" },
  ];

  function handleNavChange(index: number) {
    setNavActive(index);
    if (index === 0) window.scrollTo({ top: 0, behavior: "smooth" });
    else if (index === 1) document.getElementById("servis")?.scrollIntoView({ behavior: "smooth" });
    else if (index === 2) document.getElementById("cawangan")?.scrollIntoView({ behavior: "smooth" });
    else if (index === 3) router.push("/chat");
  }

  return (
    <div className="gl">
      <div className="gl-orb gl-orb-hero-left" aria-hidden="true" />
      <div className="gl-orb gl-orb-hero-right" aria-hidden="true" />
      <div className="gl-orb gl-orb-svc" aria-hidden="true" />
      <div className="gl-orb gl-orb-branch" aria-hidden="true" />

      {/* ---------------- Sticky Frosted Navbar + Liquid Glass Pill ---------------- */}
      <header className="gl-nav">
        <div className="gl-wrap gl-nav-inner">
          <a href="#top" className="gl-logo" aria-label="KlinikVista">
            <span className="gl-logo-mark">
              <ClinicMark size={15} />
            </span>
            <span>KlinikVista</span>
          </a>

          <div className="gl-nav-center">
            <LiquidNavbar
              tone="light"
              active={navActive}
              onChange={handleNavChange}
              items={navItems}
            />
          </div>

          <div className="gl-nav-right">
            <button type="button" className="gl-btn gl-btn-sm" onClick={() => setChatOpen(true)}>
              <ChatBubbleIcon />
              <span>{t.navAskAi}</span>
            </button>
            <LanguageToggle compact />
          </div>
        </div>
      </header>

      <main id="top" className="gl-main">
        {/* ---------------- Split Hero ---------------- */}
        <section className="gl-hero">
          <div className="gl-wrap">
            <div className="gl-hero-grid">
              <div className="gl-hero-copy">
                <div className="gl-badge-row">
                  <div className="gl-pill-badge">
                    <span className="gl-live-dot" aria-hidden="true" />
                    <span>{t.heroBadge(branches.length, branchLabel)}</span>
                  </div>
                  <div className={`gl-status-badge ${openStatus.isOpen ? "open" : "closed"}`}>
                    <span className="gl-status-dot" aria-hidden="true" />
                    <span>{lang === "en" ? openStatus.labelEn : openStatus.labelBm}</span>
                  </div>
                </div>

                <h1 className="gl-h1">
                  {t.heroTitleLine1}
                  <br />
                  {t.heroTitleLine2}
                </h1>

                <p className="gl-lede">{t.heroSubtitle}</p>

                <div className="gl-hero-cta">
                  <button
                    type="button"
                    className="gl-btn"
                    onClick={() =>
                      openWithPrompt(
                        lang === "en" ? "I would like to book an appointment" : "Saya nak buat temu janji",
                      )
                    }
                  >
                    <CalendarIcon size={16} />
                    <span>{t.heroBookCta}</span>
                  </button>
                  <a href="#servis" className="gl-btn-glass">
                    {t.heroServicesCta}
                  </a>
                </div>

                <div className="gl-trust-row">
                  <span>
                    <CheckIcon size={14} /> {t.trustNoHidden}
                  </span>
                  <span>
                    <CheckIcon size={14} /> {t.trustDoctors}
                  </span>
                  <span>
                    <CheckIcon size={14} /> {t.trustFaqSynced(faqCount)}
                  </span>
                </div>
              </div>

              <div className="gl-hero-media">
                <div className="gl-hero-photo">
                  <Image
                    src="/images/family-care.jpg"
                    alt="KlinikVista consultation"
                    fill
                    priority
                    sizes="(max-width: 960px) 100vw, 560px"
                    style={{ objectFit: "cover" }}
                  />
                </div>

                <aside className="gl-float-card" aria-label={t.floatTitle}>
                  <div className="gl-float-head">
                    <span className="gl-float-title">
                      <AiSupportIcon size={15} />
                      <span>{t.floatTitle}</span>
                    </span>
                    <span className="gl-live-dot" aria-hidden="true" />
                  </div>
                  <p className="gl-float-text">{t.floatPreview(primaryBranch)}</p>
                  <div className="gl-float-actions">
                    <button
                      type="button"
                      className="gl-btn gl-btn-xs"
                      onClick={() =>
                        openWithPrompt(
                          lang === "en"
                            ? `I want to book an appointment at ${primaryBranch} branch`
                            : `Saya nak buat temu janji di cawangan ${primaryBranch}`,
                        )
                      }
                    >
                      {t.floatConfirm}
                    </button>
                    <button
                      type="button"
                      className="gl-btn-glass gl-btn-xs"
                      onClick={() =>
                        openWithPrompt(
                          lang === "en"
                            ? "What are the clinic operating hours?"
                            : "Bila waktu operasi klinik?",
                        )
                      }
                    >
                      {t.floatReschedule}
                    </button>
                  </div>
                  <div className="gl-float-foot">
                    <CheckIcon size={13} />
                    <span>{t.floatFooter}</span>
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
                <h3>{t.infoBranches}</h3>
                <p className="gl-info-strong">{branchLabel}</p>
                <p>{t.infoBranchesSub(branches.length)}</p>
              </article>

              <article className="gl-info-card">
                <span className="gl-ic-badge">
                  <ClockIcon />
                </span>
                <h3>{t.infoHours}</h3>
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
                <h3>{t.infoPayment}</h3>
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
                <h3>{t.infoEmergency}</h3>
                <p>{t.infoEmergencyBody}</p>
              </a>
            </div>
          </div>
        </section>

        {/* ---------------- Servis Klinik 2×2 Frosted Grid ---------------- */}
        <section id="servis" className="gl-section">
          <div className="gl-wrap">
            <header className="gl-section-head">
              <h2>{t.servicesTitle}</h2>
              <p>{t.servicesSubtitle}</p>
            </header>

            <div className="gl-svc-grid">
              {t.services.map((svc, idx) => (
                <button
                  key={svc.title}
                  type="button"
                  className="gl-svc-card"
                  onClick={() => openWithPrompt(svc.prompt)}
                >
                  <div className="gl-svc-thumb">
                    <Image
                      src={SERVICE_IMAGES[idx % SERVICE_IMAGES.length]}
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
                      {t.servicesAskLink} <Chevron />
                    </span>
                  </div>
                </button>
              ))}
            </div>

            <PriceCalculator onBookPrompt={openWithPrompt} />
          </div>
        </section>

        {/* ---------------- Cawangan Kami 2-Column Frosted Grid ---------------- */}
        <section id="cawangan" className="gl-section">
          <div className="gl-wrap">
            <header className="gl-section-head">
              <h2>{t.branchesTitle}</h2>
              <p>{t.branchesSubtitle}</p>
            </header>

            <div className="gl-branch-grid">
              {branches.map((branch, idx) => (
                <article key={branch} className="gl-branch-card">
                  <div className="gl-branch-photo">
                    <Image
                      src={BRANCH_PHOTOS[idx % BRANCH_PHOTOS.length]}
                      alt={`KlinikVista ${branch}`}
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
                      onClick={() =>
                        openWithPrompt(
                          lang === "en"
                            ? `I want to book an appointment at ${branch} branch`
                            : `Saya nak buat temu janji di cawangan ${branch}`,
                        )
                      }
                    >
                      {t.branchBookCta(branch)}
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
          <p>{t.footerCopy(faqCount)}</p>
          <a href="tel:999" className="gl-footer-sos">
            {t.footerEmergency}
          </a>
        </div>
      </footer>

      {/* ---------------- Floating Frosted Teal AI Trigger / Chat Widget ---------------- */}
      {chatOpen ? (
        <div className="widget-frame" role="dialog" aria-label="KlinikVista AI">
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
          aria-label="KlinikVista AI"
        >
          <span className="gl-fab-dot" aria-hidden="true" />
          <span>KlinikVista AI</span>
        </button>
      )}
    </div>
  );
}
