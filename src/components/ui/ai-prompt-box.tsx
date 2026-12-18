"use client";

import * as React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowUp, Mic, MicOff, Square, X } from "lucide-react";
import { motion } from "framer-motion";

const cn = (...classes: (string | undefined | null | false)[]) => classes.filter(Boolean).join(" ");

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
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
    const recognitionRef = React.useRef<BrowserSpeechRecognition | null>(null);
    const localRef = React.useRef<HTMLTextAreaElement | null>(null);
    const taRef = externalRef ?? localRef;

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
          recognitionRef.current?.stop();
        } catch {}
      };
    }, []);

    React.useEffect(() => {
      const el = taRef.current;
      if (!el) return;
      el.style.height = "auto";
      const nextHeight = Math.min(el.scrollHeight, 128);
      el.style.height = `${nextHeight}px`;
      el.style.overflowY = el.scrollHeight > 128 ? "auto" : "hidden";
    }, [current, taRef]);

    const toggleVoice = () => {
      if (listening) {
        try {
          recognitionRef.current?.stop();
        } catch {}
        setListening(false);
        return;
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SR) return;
      try {
        const rec: BrowserSpeechRecognition = new SR();
        rec.lang = voiceLang;
        rec.interimResults = true;
        rec.continuous = false;
        const prefix = current.trim() ? `${current.trim()} ` : "";
        rec.onresult = (e) => {
          const transcript = Array.from({ length: e.results.length }, (_, i) => e.results[i][0]?.transcript ?? "")
            .join("")
            .trim();
          if (transcript) setCurrent(`${prefix}${transcript}`);
        };
        rec.onerror = () => setListening(false);
        rec.onend = () => {
          setListening(false);
          taRef.current?.focus();
        };
        recognitionRef.current = rec;
        setListening(true);
        rec.start();
      } catch {
        setListening(false);
      }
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
