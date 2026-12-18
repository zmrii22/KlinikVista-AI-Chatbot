"use client";

import * as React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowUp, Mic, MicOff, Square, X } from "lucide-react";
import { motion } from "framer-motion";

const cn = (...classes: (string | undefined | null | false)[]) => classes.filter(Boolean).join(" ");

type BrowserSpeechResult = ArrayLike<{ transcript: string }> & { isFinal?: boolean };

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives?: number;
  onstart?: (() => void) | null;
  onresult: ((e: { results: ArrayLike<BrowserSpeechResult> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
};

/* ---------- Frosted Light-Mode Clinical Prompt Input Box (with Free Web Speech Voice) ---------- */

export interface PromptInputBoxProps {
  value?: string;
  onValueChange?: (val: string) => void;
  onSend?: (message: string) => void;
  isLoading?: boolean;
  placeholder?: string;
  sendLabel?: string;
  voiceLang?: "ms-MY" | "en-US";
  voiceLabel?: string;
  listeningLabel?: string;
  className?: string;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
}

export const PromptInputBox = React.forwardRef<HTMLDivElement, PromptInputBoxProps>(
  (
    {
      value,
      onValueChange,
      onSend = () => {},
      isLoading = false,
      placeholder = "Tanya harga, waktu operasi atau buat temu janji…",
      sendLabel = "Hantar",
      voiceLang = "ms-MY",
      voiceLabel = "Input suara",
      listeningLabel = "Sedang mendengar…",
      className,
      textareaRef: externalRef,
    },
    ref,
  ) => {
    const [internal, setInternal] = React.useState(value ?? "");
    const [voiceSupported, setVoiceSupported] = React.useState(false);
    const [listening, setListening] = React.useState(false);
    const [voiceHint, setVoiceHint] = React.useState<string | null>(null);
    const recognitionRef = React.useRef<BrowserSpeechRecognition | null>(null);
    const baseTextRef = React.useRef("");
    const localRef = React.useRef<HTMLTextAreaElement | null>(null);
    const taRef = externalRef ?? localRef;
    const isEn = voiceLang.startsWith("en");

    const current = value !== undefined ? value : internal;
    const setCurrent = React.useCallback(
      (next: string) => {
        if (value === undefined) setInternal(next);
        onValueChange?.(next);
      },
      [value, onValueChange],
    );

    React.useEffect(() => {
      if (typeof window === "undefined") return;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      setVoiceSupported(Boolean(SR));
      return () => {
        try {
          recognitionRef.current?.abort?.();
          recognitionRef.current?.stop();
        } catch {}
      };
    }, []);

    React.useEffect(() => {
      if (!voiceHint) return;
      const t = window.setTimeout(() => setVoiceHint(null), 4500);
      return () => window.clearTimeout(t);
    }, [voiceHint]);

    React.useEffect(() => {
      const el = taRef.current;
      if (!el) return;
      el.style.height = "auto";
      const nextHeight = Math.min(el.scrollHeight, 128);
      el.style.height = `${nextHeight}px`;
      el.style.overflowY = el.scrollHeight > 128 ? "auto" : "hidden";
    }, [current, taRef]);

    const stopVoice = React.useCallback(() => {
      try {
        recognitionRef.current?.stop();
      } catch {}
      recognitionRef.current = null;
      setListening(false);
    }, []);

    const startVoice = React.useCallback(
      (langCode: string, allowFallback: boolean) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (!SR) {
          setVoiceHint(
            isEn
              ? "Voice input is not supported in this browser. Try Chrome, Edge, or Safari."
              : "Input suara tidak disokong pada pelayar ini. Cuba guna Chrome, Edge atau Safari.",
          );
          return;
        }

        // Cleanly abort any stale session before starting a new one
        if (recognitionRef.current) {
          try {
            recognitionRef.current.abort?.();
          } catch {}
          recognitionRef.current = null;
        }

        setVoiceHint(null);
        baseTextRef.current = current.trim();

        try {
          const rec: BrowserSpeechRecognition = new SR();
          rec.lang = langCode;
          rec.interimResults = true;
          rec.continuous = false;
          rec.maxAlternatives = 1;

          rec.onstart = () => {
            setListening(true);
          };

          rec.onresult = (e) => {
            const finals: string[] = [];
            const interims: string[] = [];
            for (let i = 0; i < e.results.length; i++) {
              const res = e.results[i];
              const chunk = (res[0]?.transcript ?? "").trim();
              if (!chunk) continue;
              if (res.isFinal) finals.push(chunk);
              else interims.push(chunk);
            }
            const spoken = [...finals, ...interims].join(" ").replace(/\s+/g, " ").trim();
            if (spoken) {
              const combined = baseTextRef.current ? `${baseTextRef.current} ${spoken}` : spoken;
              setCurrent(combined);
            }
          };

          rec.onerror = (ev) => {
            const code = ev?.error || "unknown";
            if (code === "language-not-supported" && allowFallback) {
              recognitionRef.current = null;
              startVoice("en-US", false);
              return;
            }
            setListening(false);
            recognitionRef.current = null;
            if (code === "aborted") return;
            if (code === "not-allowed" || code === "service-not-allowed") {
              setVoiceHint(
                isEn
                  ? "Microphone permission denied. Please allow microphone access in your browser."
                  : "Izin mikrofon ditolak. Sila benarkan akses mikrofon pada pelayar anda.",
              );
            } else if (code === "no-speech") {
              setVoiceHint(
                isEn
                  ? "No speech detected. Tap the mic and speak closer to your device."
                  : "Tiada suara dikesan. Tekan mikrofon semula dan bercakap dengan jelas.",
              );
            } else if (code === "audio-capture") {
              setVoiceHint(
                isEn ? "No microphone found on this device." : "Tiada mikrofon dikesan pada peranti ini.",
              );
            } else if (code === "network") {
              setVoiceHint(
                isEn
                  ? "Voice service needs an active internet connection."
                  : "Perkhidmatan suara memerlukan sambungan internet yang stabil.",
              );
            } else {
              setVoiceHint(
                isEn
                  ? "Could not capture voice right now. Please try again or type instead."
                  : "Suara tidak dapat dirakam buat masa ini. Cuba lagi atau taip mesej anda.",
              );
            }
          };

          rec.onend = () => {
            setListening(false);
            recognitionRef.current = null;
            taRef.current?.focus();
          };

          recognitionRef.current = rec;
          setListening(true);
          rec.start();
        } catch {
          setListening(false);
          recognitionRef.current = null;
          setVoiceHint(
            isEn
              ? "Unable to start microphone. Please check browser permissions."
              : "Gagal memulakan mikrofon. Sila semak kebenaran mikrofon pelayar.",
          );
        }
      },
      [current, isEn, setCurrent, taRef],
    );

    const toggleVoice = () => {
      if (listening) {
        stopVoice();
        return;
      }
      startVoice(voiceLang, true);
    };

    const handleSubmit = () => {
      const trimmed = current.trim();
      if (!trimmed || isLoading) return;
      if (listening) {
        try {
          recognitionRef.current?.stop();
        } catch {}
        setListening(false);
      }
      onSend(trimmed);
      setCurrent("");
      if (taRef.current) {
        taRef.current.style.height = "auto";
        taRef.current.style.overflowY = "hidden";
      }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    };

    const hasContent = current.trim().length > 0;

    return (
      <TooltipPrimitive.Provider delayDuration={300}>
        <div className="kv-prompt-stack">
          {(listening || voiceHint) && (
            <div className={cn("kv-voice-bar", listening ? "listening" : "error")} role="status" aria-live="polite">
              {listening ? (
                <>
                  <span className="kv-voice-dot" aria-hidden="true" />
                  <span>
                    {isEn
                      ? "Listening (EN)… Speak now, then tap mic to stop."
                      : "Sedang mendengar (BM)… Bercakap sekarang, tekan mikrofon untuk berhenti."}
                  </span>
                </>
              ) : (
                <span>{voiceHint}</span>
              )}
            </div>
          )}
          <div ref={ref} className={cn("kv-prompt-box", listening && "kv-prompt-listening", className)}>
          <textarea
            ref={taRef}
            className="kv-prompt-textarea"
            rows={1}
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={listening ? listeningLabel : placeholder}
            aria-label={placeholder}
            maxLength={1000}
            disabled={isLoading}
          />

          <div className="kv-prompt-actions">
            {voiceSupported && (
              <TooltipPrimitive.Root>
                <TooltipPrimitive.Trigger asChild>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    className={cn("kv-prompt-mic", listening && "active")}
                    disabled={isLoading}
                    onClick={toggleVoice}
                    aria-pressed={listening}
                    aria-label={listening ? listeningLabel : voiceLabel}
                  >
                    {listening ? <MicOff size={16} /> : <Mic size={16} />}
                  </motion.button>
                </TooltipPrimitive.Trigger>
                <TooltipPrimitive.Portal>
                  <TooltipPrimitive.Content side="top" sideOffset={6} className="kv-tooltip">
                    {listening ? listeningLabel : voiceLabel}
                  </TooltipPrimitive.Content>
                </TooltipPrimitive.Portal>
              </TooltipPrimitive.Root>
            )}

            <TooltipPrimitive.Root>
              <TooltipPrimitive.Trigger asChild>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  className="kv-prompt-send"
                  disabled={isLoading || !hasContent}
                  onClick={handleSubmit}
                  aria-label={sendLabel}
                >
                  {isLoading ? (
                    <Square size={15} fill="currentColor" />
                  ) : (
                    <ArrowUp size={18} strokeWidth={2.3} />
                  )}
                </motion.button>
              </TooltipPrimitive.Trigger>
              <TooltipPrimitive.Portal>
                <TooltipPrimitive.Content side="top" sideOffset={6} className="kv-tooltip">
                  {sendLabel}
                </TooltipPrimitive.Content>
              </TooltipPrimitive.Portal>
            </TooltipPrimitive.Root>
          </div>
        </div>
        </div>
      </TooltipPrimitive.Provider>
    );
  },
);
PromptInputBox.displayName = "PromptInputBox";

/* ---------- Optional Preview Dialog (Radix + Framer Motion) ---------- */
export function ImagePreviewDialog({
  imageUrl,
  onClose,
}: {
  imageUrl: string | null;
  onClose: () => void;
}) {
  if (!imageUrl) return null;
  return (
    <DialogPrimitive.Root open={!!imageUrl} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="kv-dialog-overlay" />
        <DialogPrimitive.Content className="kv-dialog-content">
          <DialogPrimitive.Title className="sr-only">Preview</DialogPrimitive.Title>
          <motion.img
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            src={imageUrl}
            alt="Preview"
            style={{ maxWidth: "100%", maxHeight: "80vh", borderRadius: 16 }}
          />
          <DialogPrimitive.Close className="kv-dialog-close" aria-label="Close">
            <X size={18} />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
