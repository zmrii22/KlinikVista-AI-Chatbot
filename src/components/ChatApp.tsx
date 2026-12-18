"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CalendarClock,
  Clock,
  CreditCard,
  Home,
  Maximize2,
  PanelRight,
  Percent,
  Phone,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { SERVICE_NAMES } from "@/config/clinic";
import { branchesFromFaq } from "@/lib/booking";
import { getClinicOpenStatus, getNextOpenDates } from "@/lib/clinic-status";
import { ChangeRequestModal } from "./ChangeRequestModal";
import type {
  BookingFields,
  BookingState,
  ChatResponse,
  ChatTurn,
  FaqEntry,
  ReplyKind,
  ReplyMeta,
} from "@/lib/types";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { AiSupportIcon, AlertIcon, CloseIcon, PhoneIcon, SourceIcon } from "./Icons";
import { BookingCard } from "./BookingCard";
import { InspectorDrawer } from "./InspectorDrawer";
import { LanguageToggle } from "./ui/LanguageToggle";
import { PromptInputBox } from "./ui/ai-prompt-box";

type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  time: string;
  kind?: ReplyKind;
  sources?: FaqEntry[];
  bookingReady?: BookingFields | null;
  bookingKey?: string;
  meta?: ReplyMeta;
};

type FaqStatus = {
  count: number;
  fetchedAt: string | null;
  source: string | null;
  bookingEnabled: boolean;
  entries: FaqEntry[];
  error: string | null;
  loading: boolean;
};

const PROMPT_ICONS = [CreditCard, Percent, Clock, Calendar];
const SESSION_KEY = "klinikvista_chat_session_v1";

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

type ChatAppProps = {
  mode?: "full" | "widget";
  queuedPrompt?: { id: number; text: string } | null;
  onCloseWidget?: () => void;
};

export function ChatApp({ mode = "full", queuedPrompt = null, onCloseWidget }: ChatAppProps) {
  const { lang, t } = useLanguage();
  const [sessionId, setSessionId] = useState(() => uid());
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState<BookingState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [openSource, setOpenSource] = useState<{ msgId: string; entry: FaqEntry } | null>(null);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, "up" | "down">>({});
  const [openStatus, setOpenStatus] = useState(() => getClinicOpenStatus());
  const [changeOpen, setChangeOpen] = useState(false);
  const [initialRef, setInitialRef] = useState("");

  useEffect(() => {
    const id = setInterval(() => setOpenStatus(getClinicOpenStatus()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const refParam = new URLSearchParams(window.location.search).get("ref");
    if (refParam) {
      setInitialRef(refParam.toUpperCase());
      setChangeOpen(true);
    }
  }, []);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"telemetry" | "faq">("telemetry");

  const [faq, setFaq] = useState<FaqStatus>({
    count: 0,
    fetchedAt: null,
    source: null,
    bookingEnabled: false,
    entries: [],
    error: null,
    loading: true,
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastQueuedId = useRef<number>(0);

  async function loadFaq() {
    setFaq((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await fetch("/api/faq", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "FAQ load error");
      setFaq({
        count: data.count,
        fetchedAt: data.fetchedAt,
        source: data.source,
        bookingEnabled: Boolean(data.bookingEnabled),
        entries: data.entries ?? [],
        error: null,
        loading: false,
      });
    } catch (err) {
      setFaq((prev) => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : "Sheet error",
      }));
    }
  }

  useEffect(() => {
    loadFaq();
    // Restore shared widget <-> full-screen conversation from sessionStorage
    try {
      const raw = window.sessionStorage.getItem(SESSION_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as {
          sessionId?: string;
          messages?: Message[];
          draft?: BookingState | null;
        };
        if (saved.sessionId) setSessionId(saved.sessionId);
        if (Array.isArray(saved.messages)) setMessages(saved.messages);
        if (saved.draft !== undefined) setDraft(saved.draft);
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ sessionId, messages: messages.slice(-30), draft }),
      );
    } catch {
      // Ignore quota/storage errors
    }
  }, [hydrated, sessionId, messages, draft]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, sending]);

  useEffect(() => {
    if (queuedPrompt && queuedPrompt.id !== lastQueuedId.current) {
      lastQueuedId.current = queuedPrompt.id;
      sendMessage(queuedPrompt.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queuedPrompt]);

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || sending) return;

    const userMsg: Message = { id: uid(), role: "user", text, time: nowTime() };
    const history: ChatTurn[] = messages.slice(-12).map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);
    setOpenSource(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          sessionId,
          preferredLang: lang === "en" ? "en" : "ms",
          history,
          draft: draft?.fields ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { id: uid(), role: "assistant", text: data.error || t.serverError, time: nowTime() },
        ]);
        return;
      }

      const payload = data as ChatResponse;
      setDraft(payload.booking);
      setFaq((prev) => ({ ...prev, fetchedAt: payload.meta.faqFetchedAt }));

      const assistantMsg: Message = {
        id: uid(),
        role: "assistant",
        text: payload.reply,
        time: nowTime(),
        kind: payload.kind,
        sources: payload.sources,
        bookingReady: payload.booking?.complete ? payload.booking.fields : null,
        bookingKey: payload.booking?.complete ? `bk_${uid()}` : undefined,
        meta: payload.meta,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: uid(), role: "assistant", text: t.networkError, time: nowTime() },
      ]);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  function handleReset() {
    setMessages([]);
    setDraft(null);
    setOpenSource(null);
    setFeedbackMap({});
    const nextId = uid();
    setSessionId(nextId);
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
    } catch {}
    inputRef.current?.focus();
  }

  async function sendFeedback(msg: Message, rating: "up" | "down") {
    if (feedbackMap[msg.id]) return;
    setFeedbackMap((prev) => ({ ...prev, [msg.id]: rating }));
    try {
      await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          rating,
          model: msg.meta?.model ?? msg.meta?.guardrail ?? "-",
          snippet: msg.text.slice(0, 140),
        }),
      });
    } catch {
      // Non-critical
    }
  }

  // Compute 1-tap booking selector chips when a booking is in progress
  const liveBranches = faq.entries.length ? branchesFromFaq(faq.entries) : ["Shah Alam", "Klang"];
  let bookingChips: { label: string; value: string }[] = [];
  if (draft && !draft.complete && !sending) {
    const nextMissing = draft.missing[0];
    if (nextMissing === "branch") {
      bookingChips = liveBranches.map((b) => ({ label: b, value: b }));
    } else if (nextMissing === "service") {
      bookingChips = SERVICE_NAMES.map((s) => ({ label: s, value: s }));
    } else if (nextMissing === "date") {
      bookingChips = getNextOpenDates(3).map((d) => ({
        label: lang === "en" ? d.labelEn : d.labelBm,
        value: d.iso,
      }));
    }
  }

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant" && m.meta);
  const collectedEntries = draft
    ? Object.entries(draft.fields).filter(([, v]) => Boolean(v))
    : [];

  const faqBadge = (
    <button
      type="button"
      className="sync-pill tabular"
      onClick={() => {
        setDrawerTab("faq");
        setDrawerOpen(true);
      }}
      title="FAQ Google Sheet"
    >
      <span
        className={`sync-dot ${faq.error ? "error" : faq.loading ? "loading" : ""}`}
        aria-hidden="true"
      />
      {faq.error ? (
        <span>{t.chatSheetError}</span>
      ) : faq.loading && !faq.count ? (
        <span>{t.chatConnecting}</span>
      ) : (
        <span>
          {faq.count} FAQ{faq.fetchedAt ? ` · ${shortTime(faq.fetchedAt)}` : ""}
        </span>
      )}
    </button>
  );

  return (
    <div className={mode === "widget" ? "shell shell-widget" : "shell"}>
      {/* Soft pastel mint/teal ambient glows behind frosted surfaces */}
      <div className="chat-ambient chat-ambient-a" aria-hidden="true" />
      <div className="chat-ambient chat-ambient-b" aria-hidden="true" />

      {mode === "widget" ? (
        /* ---------- Floating Widget Clean 2-Row Header (Zero Collision) ---------- */
        <header className="topbar topbar-widget">
          <div className="topbar-row">
            <div className="brand">
              <div className="brand-mark brand-mark-sm">
                <AiSupportIcon size={18} />
                <span className="brand-online" aria-hidden="true" />
              </div>
              <div className="brand-text">
                <h1 className="brand-name">KlinikVista AI</h1>
              </div>
            </div>

            <div className="topbar-actions">
              <LanguageToggle compact />
              <button
                type="button"
                className="icon-btn icon-btn-sq"
                aria-pressed={drawerOpen}
                onClick={() => {
                  if (!drawerOpen) setDrawerTab("telemetry");
                  setDrawerOpen((v) => !v);
                }}
                title={t.chatInspectorBtn}
                aria-label={t.chatInspectorBtn}
              >
                <PanelRight size={15} />
              </button>
              <Link
                href="/chat"
                className="icon-btn icon-btn-sq"
                title={t.chatExpandTitle}
                aria-label={t.chatExpandTitle}
              >
                <Maximize2 size={14} />
              </Link>
              {onCloseWidget && (
                <button
                  type="button"
                  className="icon-btn icon-btn-sq"
                  onClick={onCloseWidget}
                  title={t.chatCloseTitle}
                  aria-label={t.chatCloseTitle}
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          <div className="topbar-subrow">
            <p className="brand-sub">{t.chatSubtitle}</p>
            <div className="topbar-subrow-right">
              {faqBadge}
              {messages.length > 0 && (
                <button
                  type="button"
                  className="icon-btn icon-btn-xs"
                  onClick={handleReset}
                  title={t.chatNewBtn}
                  aria-label={t.chatNewBtn}
                >
                  <RefreshCw size={12} />
                </button>
              )}
            </div>
          </div>
        </header>
      ) : (
        /* ---------- Full-Screen Frosted Header ---------- */
        <>
          <header className="topbar">
            <div className="brand">
              <div className="brand-mark">
                <AiSupportIcon size={20} />
                <span className="brand-online" aria-hidden="true" />
              </div>
              <div className="brand-text">
                <h1 className="brand-name">KlinikVista AI</h1>
                <p className="brand-sub">{t.chatSubtitle}</p>
              </div>
            </div>

            <div className="topbar-actions">
              <LanguageToggle />
              {faqBadge}
              <button
                type="button"
                className="icon-btn"
                onClick={() => setChangeOpen(true)}
                title={lang === "en" ? "Request date change or cancellation" : "Mohon tukar tarikh atau batal"}
              >
                <CalendarClock size={14} />
                <span className="btn-label-sm">{lang === "en" ? "Change / Cancel" : "Tukar / Batal"}</span>
              </button>
              <Link href="/" className="icon-btn" style={{ textDecoration: "none" }}>
                <Home size={14} />
                <span className="btn-label-sm">{t.chatHomeBtn}</span>
              </Link>
              <button
                type="button"
                className="icon-btn"
                aria-pressed={drawerOpen}
                onClick={() => {
                  if (!drawerOpen) setDrawerTab("telemetry");
                  setDrawerOpen((v) => !v);
                }}
              >
                <PanelRight size={14} />
                <span className="btn-label-sm">{t.chatInspectorBtn}</span>
              </button>
              {messages.length > 0 && (
                <button type="button" className="icon-btn" onClick={handleReset} title={t.chatNewBtn}>
                  <RefreshCw size={14} />
                  <span className="btn-label-sm">{t.chatNewBtn}</span>
                </button>
              )}
            </div>
          </header>

          <div className="info-strip" aria-label="Clinic info">
            <div className="info-strip-left">
              <span className={`open-pill ${openStatus.isOpen ? "open" : "closed"}`}>
                <span className="open-pill-dot" aria-hidden="true" />
                {lang === "en" ? openStatus.labelEn : openStatus.labelBm}
              </span>
              <span aria-hidden="true">·</span>
              <span>{t.chatInfoLead}</span>
            </div>
            <a href="tel:999" className="emergency-pill">
              <Phone size={12} />
              <span>{t.chatEmergencyPill}</span>
            </a>
          </div>
        </>
      )}

      <div className="workspace">
        <main className="chat-column">
          <div className="messages-scroll" ref={scrollRef}>
            <div className="messages-inner">
              {messages.length === 0 && (
                <section className="welcome" aria-label={t.welcomeTitle}>
                  <h2 className="welcome-title">{t.welcomeTitle}</h2>
                  <p className="welcome-copy">
                    {mode === "widget" ? t.welcomeBodyWidget : t.welcomeBodyFull}
                  </p>
                  <div className={mode === "widget" ? "quick-grid quick-grid-stack" : "quick-grid"}>
                    {t.quickPrompts.map((q, idx) => {
                      const Icon = PROMPT_ICONS[idx % PROMPT_ICONS.length];
                      return (
                        <button
                          key={q}
                          type="button"
                          className="quick-chip"
                          onClick={() => sendMessage(q)}
                        >
                          <span className="quick-chip-ic" aria-hidden="true">
                            <Icon size={16} />
                          </span>
                          <span>{q}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {messages.map((m) => (
                <div key={m.id} className={`msg-row ${m.role}`}>
                  {m.role === "assistant" ? (
                    <div className="msg-meta">
                      <span className="msg-avatar" aria-hidden="true">
                        <AiSupportIcon size={13} />
                      </span>
                      <span className="msg-sender">KlinikVista AI</span>
                      <span className="tabular">{m.time}</span>
                    </div>
                  ) : (
                    <div className="msg-meta">
                      <span className="tabular">{m.time}</span>
                    </div>
                  )}

                  <div
                    className={`bubble ${
                      m.role === "user"
                        ? "user"
                        : m.kind === "emergency"
                          ? "emergency"
                          : m.kind === "medical_refusal"
                            ? "medical"
                            : "assistant"
                    }`}
                  >
                    {m.kind === "emergency" && (
                      <div className="emergency-head">
                        <AlertIcon />
                        <span>{t.emergencyHeading}</span>
                      </div>
                    )}

                    <MessageText text={m.text} />

                    {m.kind === "emergency" && (
                      <a href="tel:999" className="emergency-cta">
                        <PhoneIcon /> {t.emergencyCallBtn}
                      </a>
                    )}
                  </div>

                  {m.role === "assistant" && (
                    <div className="assistant-foot-row">
                      {m.sources && m.sources.length > 0 && (
                        <div className="sources-row" aria-label="FAQ sources">
                          {m.sources.map((src) => (
                            <button
                              key={src.id}
                              type="button"
                              className="source-chip tabular"
                              onClick={() =>
                                setOpenSource((curr) =>
                                  curr?.msgId === m.id && curr.entry.id === src.id
                                    ? null
                                    : { msgId: m.id, entry: src },
                                )
                              }
                            >
                              <SourceIcon />
                              FAQ #{src.id} · {src.category}
                            </button>
                          ))}
                        </div>
                      )}

                      {m.meta && (
                        <div className="fb-row" aria-label="Feedback">
                          {feedbackMap[m.id] ? (
                            <span className="fb-thanks">
                              {lang === "en" ? "Thanks for your feedback" : "Terima kasih"}
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="fb-btn"
                                onClick={() => sendFeedback(m, "up")}
                                title={lang === "en" ? "Helpful" : "Membantu"}
                                aria-label="Helpful"
                              >
                                <ThumbsUp size={13} />
                              </button>
                              <button
                                type="button"
                                className="fb-btn"
                                onClick={() => sendFeedback(m, "down")}
                                title={lang === "en" ? "Needs improvement" : "Perlu diperbaiki"}
                                aria-label="Needs improvement"
                              >
                                <ThumbsDown size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {openSource?.msgId === m.id && (
                    <div className="source-preview" role="region" aria-label={t.sourceLabel}>
                      <div className="source-preview-head">
                        <span className="tabular">
                          {t.sourceLabel} · FAQ #{openSource.entry.id} ({openSource.entry.category})
                        </span>
                        <button
                          type="button"
                          className="icon-btn icon-btn-xs"
                          onClick={() => setOpenSource(null)}
                          aria-label="Close"
                        >
                          <CloseIcon size={13} />
                        </button>
                      </div>
                      <p className="source-preview-q">{openSource.entry.question}</p>
                      <p className="source-preview-a">{openSource.entry.answer}</p>
                    </div>
                  )}

                  {m.role === "assistant" &&
                    (m.sources?.some((s) => /batal|tukar tarikh/i.test(`${s.question} ${s.answer}`)) ||
                      /kod rujukan|mohon tukar|request change/i.test(m.text)) && (
                      <div style={{ marginTop: 8 }}>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{
                            fontSize: 12.5,
                            padding: "7px 13px",
                            borderColor: "rgba(15, 118, 110, 0.35)",
                            color: "var(--accent)",
                            background: "rgba(240, 253, 250, 0.9)",
                            fontWeight: 600,
                          }}
                          onClick={() => setChangeOpen(true)}
                        >
                          <Calendar size={14} />
                          <span>
                            {lang === "en"
                              ? "Request Change / Cancel (Phone + Ref Code)"
                              : "Mohon Tukar Tarikh / Batal (Telefon + Kod Rujukan)"}
                          </span>
                        </button>
                      </div>
                    )}

                  {m.bookingReady && m.bookingKey && (
                    <BookingCard
                      fields={m.bookingReady}
                      idempotencyKey={m.bookingKey}
                      bookingEnabled={faq.bookingEnabled}
                      onConfirmed={() => setDraft(null)}
                      onEditRequest={() => {
                        setInput(t.editBookingPrefix);
                        inputRef.current?.focus();
                      }}
                    />
                  )}
                </div>
              ))}

              {sending && (
                <div className="msg-row assistant" aria-live="polite" aria-label={t.typingLabel}>
                  <div className="typing">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              )}

              {bookingChips.length > 0 && (
                <div className="tap-chips" aria-label={lang === "en" ? "Quick select" : "Pilihan pantas"}>
                  <span className="tap-chips-label">
                    {lang === "en" ? "Tap to choose:" : "Tekan untuk pilih:"}
                  </span>
                  {bookingChips.map((chip) => (
                    <button
                      key={chip.value}
                      type="button"
                      className="tap-chip"
                      onClick={() => sendMessage(chip.value)}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="composer-wrap">
            {draft && !draft.complete && collectedEntries.length > 0 && (
              <div className="draft-strip" aria-label="Booking progress">
                <span>{t.draftProgress(collectedEntries.length)}</span>
                {collectedEntries.map(([k, v]) => (
                  <span key={k} className="draft-tag">
                    {FIELD_LABEL[lang][k] ?? k}: {v}
                  </span>
                ))}
              </div>
            )}

            <div className="composer-outer">
              <PromptInputBox
                value={input}
                onValueChange={setInput}
                onSend={(msg) => sendMessage(msg)}
                isLoading={sending}
                placeholder={t.inputPlaceholder}
                sendLabel={lang === "en" ? "Send message" : "Hantar mesej"}
                voiceLang={lang === "en" ? "en-US" : "ms-MY"}
                voiceLabel={lang === "en" ? "Voice input" : "Input suara"}
                listeningLabel={lang === "en" ? "Listening…" : "Sedang mendengar…"}
                textareaRef={inputRef}
              />
            </div>

            <p className="composer-note">{t.composerDisclaimer}</p>
          </div>
        </main>

        {drawerOpen && (
          <InspectorDrawer
            tab={drawerTab}
            onTabChange={setDrawerTab}
            onClose={() => setDrawerOpen(false)}
            onRefreshFaq={loadFaq}
            refreshing={faq.loading}
            lastMeta={lastAssistant?.meta ?? null}
            lastKind={lastAssistant?.kind ?? null}
            draft={draft?.fields ?? null}
            faqEntries={faq.entries}
            faqSource={faq.source}
            faqFetchedAt={faq.fetchedAt}
          />
        )}
      </div>

      {changeOpen && (
        <ChangeRequestModal
          initialRef={initialRef}
          onClose={() => setChangeOpen(false)}
        />
      )}
    </div>
  );
}

const FIELD_LABEL: Record<"bm" | "en", Record<string, string>> = {
  bm: { service: "Servis", branch: "Cawangan", date: "Tarikh", name: "Nama", phone: "Telefon" },
  en: { service: "Service", branch: "Branch", date: "Date", name: "Name", phone: "Phone" },
};

function MessageText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <>
      {blocks.map((block, idx) => {
        const lines = block.split("\n").filter((l) => l.trim() !== "");
        const allBullets = lines.length > 0 && lines.every((l) => /^[-•*]\s+/.test(l.trim()));
        if (allBullets) {
          return (
            <ul key={idx}>
              {lines.map((line, i) => (
                <li key={i}>{line.trim().replace(/^[-•*]\s+/, "")}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx}>
            {lines.map((line, i) => (
              <span key={i}>
                {i > 0 && <br />}
                {line}
              </span>
            ))}
          </p>
        );
      })}
    </>
  );
}

function nowTime(): string {
  return new Intl.DateTimeFormat("ms-MY", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

function shortTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("ms-MY", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return "";
  }
}
