"use client";

import * as React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowUp, Square, X } from "lucide-react";
import { motion } from "framer-motion";

const cn = (...classes: (string | undefined | null | false)[]) => classes.filter(Boolean).join(" ");

/* ---------- Frosted Light-Mode Clinical Prompt Input Box ---------- */

export interface PromptInputBoxProps {
  value?: string;
  onValueChange?: (val: string) => void;
  onSend?: (message: string) => void;
  isLoading?: boolean;
  placeholder?: string;
  sendLabel?: string;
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
      className,
      textareaRef: externalRef,
    },
    ref,
  ) => {
    const [internal, setInternal] = React.useState(value ?? "");
    const localRef = React.useRef<HTMLTextAreaElement | null>(null);
    const taRef = externalRef ?? localRef;

    const current = value !== undefined ? value : internal;
    const setCurrent = (next: string) => {
      if (value === undefined) setInternal(next);
      onValueChange?.(next);
    };

    React.useEffect(() => {
      const el = taRef.current;
      if (!el) return;
      el.style.height = "auto";
      const nextHeight = Math.min(el.scrollHeight, 128);
      el.style.height = `${nextHeight}px`;
      el.style.overflowY = el.scrollHeight > 128 ? "auto" : "hidden";
    }, [current, taRef]);

    const handleSubmit = () => {
      const trimmed = current.trim();
      if (!trimmed || isLoading) return;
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
        <div ref={ref} className={cn("kv-prompt-box", className)}>
          <textarea
            ref={taRef}
            className="kv-prompt-textarea"
            rows={1}
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            aria-label={placeholder}
            maxLength={1000}
            disabled={isLoading}
          />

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
