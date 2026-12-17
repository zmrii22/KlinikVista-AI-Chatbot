"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type {
  BookingFields,
  BookingState,
  ChatResponse,
  ChatTurn,
  FaqEntry,
  ReplyKind,
  ReplyMeta,
} from "@/lib/types";
import {
  AiSupportIcon,
  AlertIcon,
  CloseIcon,
  InspectorIcon,
  PhoneIcon,
  RefreshIcon,
  SendIcon,
  SourceIcon,
} from "./Icons";
import { BookingCard } from "./BookingCard";
import { InspectorDrawer } from "./InspectorDrawer";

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

const QUICK_PROMPTS = [
  "Berapa harga konsultasi doktor dan cuci luka?",
  "Kalau 3 orang buat medical checkup asas, ada diskaun?",
  "Bila waktu operasi dan di mana cawangan klinik?",
  "Saya nak buat temu janji",
];

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

type ChatAppProps = {
  mode?: "full" | "widget";
  queuedPrompt?: { id: number; text: string } | null;
  onCloseWidget?: () => void;
};

export function ChatApp({ mode = "full", queuedPrompt = null, onCloseWidget }: ChatAppProps) {
  const [sessionId, setSessionId] = useState(() => uid());
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState<BookingState | null>(null);
  const [openSource, setOpenSource] = useState<{ msgId: string; entry: FaqEntry } | null>(null);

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
      if (!res.ok) throw new Error(data.error || "Gagal memuat FAQ");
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
        error: err instanceof Error ? err.message : "Gagal menyambung ke Google Sheet",
      }));
    }
  }

  useEffect(() => {
    loadFaq();
  }, []);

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

  function autoResize(el: HTMLTextAreaElement) {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || sending) return;

    const userMsg: Message = { id: uid(), role: "user", text, time: nowTime() };
    const history: ChatTurn[] = messages.slice(-12).map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    setSending(true);
    setOpenSource(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          sessionId,
          history,
          draft: draft?.fields ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { id: uid(), role: "assistant", text: data.error || "Ralat pelayan. Sila cuba lagi.", time: nowTime() },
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
        {
          id: uid(),
          role: "assistant",
          text: "Sambungan terputus. Sila semak internet anda dan cuba semula.",
          time: nowTime(),
        },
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
    setSessionId(uid());
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant" && m.meta);
  const collectedEntries = draft
    ? Object.entries(draft.fields).filter(([, v]) => Boolean(v))
    : [];

  return (
    <div className={mode === "widget" ? "shell shell-widget" : "shell"}>
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <AiSupportIcon size={mode === "widget" ? 19 : 21} />
            <span className="brand-online" aria-hidden="true" />
          </div>
          <div>
            <h1 className="brand-name">KlinikVista AI</h1>
            <p className="brand-sub">Khidmat Pelanggan AI · Dalam Talian</p>
          </div>
        </div>

        <div className="topbar-actions">
          {mode === "full" && (
            <Link href="/" className="icon-btn" style={{ textDecoration: "none" }}>
              Laman Utama
            </Link>
          )}
          <button
            type="button"
            className="sync-pill tabular"
            onClick={() => {
              setDrawerTab("faq");
              setDrawerOpen(true);
            }}
            title="Lihat data FAQ langsung dari Google Sheet"
          >
            <span
              className={`sync-dot ${faq.error ? "error" : faq.loading ? "loading" : ""}`}
              aria-hidden="true"
            />
            {faq.error ? (
              <span>Sheet tidak tersambung</span>
            ) : faq.loading && !faq.count ? (
              <span>Menyambung…</span>
            ) : (
              <span>
                {faq.count} FAQ
                <span className="sync-label-long">
                  {faq.fetchedAt ? ` · ${shortTime(faq.fetchedAt)}` : ""}
                </span>
              </span>
            )}
          </button>

          <button
            type="button"
            className="icon-btn"
            aria-pressed={drawerOpen}
            onClick={() => {
              if (!drawerOpen) setDrawerTab("telemetry");
              setDrawerOpen((v) => !v);
            }}
            title="Buka panel pemeriksa AI"
          >
            <InspectorIcon />
            {mode === "full" && <span className="btn-label-sm">Inspector</span>}
          </button>

          {mode === "widget" && (
            <Link href="/chat" className="icon-btn" style={{ textDecoration: "none" }} title="Buka skrin penuh">
              Skrin Penuh
            </Link>
          )}

          {messages.length > 0 && (
            <button type="button" className="icon-btn" onClick={handleReset} title="Mula perbualan baharu">
              <RefreshIcon />
              {mode === "full" && <span className="btn-label-sm">Baharu</span>}
            </button>
          )}

          {mode === "widget" && onCloseWidget && (
            <button type="button" className="icon-btn" onClick={onCloseWidget} aria-label="Tutup tetingkap chat">
              <CloseIcon />
            </button>
          )}
        </div>
      </header>

      {mode === "full" && (
        <div className="info-strip" aria-label="Maklumat ringkas klinik">
          <span className="info-strip-item">Jawapan terus dari Google Sheet FAQ</span>
          <span className="info-strip-item">Isn–Jum 9pg–9mlm · Sab 9pg–5ptg · Ahad Tutup</span>
          <a href="tel:999" className="info-strip-item info-strip-emergency">
            <PhoneIcon size={13} /> Kecemasan: 999
          </a>
        </div>
      )}

      <div className="workspace">
        <main className="chat-column">
          <div className="messages-scroll" ref={scrollRef}>
            <div className="messages-inner">
              {messages.length === 0 && (
                <section className="welcome" aria-label="Pengenalan">
                  <h2 className="welcome-title">Selamat datang ke KlinikVista</h2>
                  <p className="welcome-copy">
                    Tanya tentang harga servis, waktu operasi, cawangan atau persediaan medical checkup.
                    Semua jawapan dirujuk terus daripada Google Sheet FAQ klinik, dan saya boleh bantu
                    merekod permintaan temu janji anda.
                  </p>
                  <div className="quick-list">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        className="quick-chip"
                        onClick={() => sendMessage(q)}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {messages.map((m) => (
                <div key={m.id} className={`msg-row ${m.role}`}>
                  {m.role === "assistant" ? (
                    <div className="msg-meta">
                      <span className="msg-avatar" aria-hidden="true">
                        <AiSupportIcon size={14} />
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
                        <span>Amaran Kecemasan</span>
                      </div>
                    )}

                    <MessageText text={m.text} />

                    {m.kind === "emergency" && (
                      <a href="tel:999" className="emergency-cta">
                        <PhoneIcon /> Hubungi 999 Sekarang
                      </a>
                    )}
                  </div>

                  {m.sources && m.sources.length > 0 && (
                    <div className="sources-row" aria-label="Sumber FAQ">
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

                  {openSource?.msgId === m.id && (
                    <div className="source-preview" role="region" aria-label="Petikan FAQ">
                      <div className="source-preview-head">
                        <span className="tabular">
                          Sumber rasmi · FAQ #{openSource.entry.id} ({openSource.entry.category})
                        </span>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ padding: "2px 6px" }}
                          onClick={() => setOpenSource(null)}
                          aria-label="Tutup petikan sumber"
                        >
                          <CloseIcon size={13} />
                        </button>
                      </div>
                      <p className="source-preview-q">{openSource.entry.question}</p>
                      <p className="source-preview-a">{openSource.entry.answer}</p>
                    </div>
                  )}

                  {m.bookingReady && m.bookingKey && (
                    <BookingCard
                      fields={m.bookingReady}
                      idempotencyKey={m.bookingKey}
                      bookingEnabled={faq.bookingEnabled}
                      onConfirmed={() => setDraft(null)}
                      onEditRequest={() => {
                        setInput("Saya ingin ubah butiran temu janji: ");
                        inputRef.current?.focus();
                      }}
                    />
                  )}
                </div>
              ))}

              {sending && (
                <div className="msg-row assistant" aria-live="polite" aria-label="Sedang menaip">
                  <div className="typing">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="composer-wrap">
            {draft && !draft.complete && collectedEntries.length > 0 && (
              <div className="draft-strip" aria-label="Kemajuan temu janji">
                <span>Draf temu janji ({collectedEntries.length}/5):</span>
                {collectedEntries.map(([k, v]) => (
                  <span key={k} className="draft-tag">
                    {FIELD_LABEL[k] ?? k}: {v}
                  </span>
                ))}
              </div>
            )}

            <form
              className="composer-form"
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
            >
              <textarea
                ref={inputRef}
                className="composer-input"
                rows={1}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  autoResize(e.target);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Tanya harga, waktu operasi atau buat temu janji…"
                aria-label="Mesej anda"
                maxLength={1000}
                disabled={sending}
              />
              <button
                type="submit"
                className="send-btn"
                disabled={sending || !input.trim()}
                aria-label="Hantar mesej"
              >
                <SendIcon />
              </button>
            </form>

            <p className="composer-note">
              Jawapan dirujuk terus dari FAQ rasmi · Tidak memberi diagnosis atau cadangan ubat · Kecemasan: hubungi 999
            </p>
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
    </div>
  );
}

const FIELD_LABEL: Record<string, string> = {
  service: "Servis",
  branch: "Cawangan",
  date: "Tarikh",
  name: "Nama",
  phone: "Telefon",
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
