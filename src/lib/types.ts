/** Shared types between the API routes and the chat UI. */

export type FaqEntry = {
  id: number;
  category: string;
  question: string;
  answer: string;
};

export type FaqSnapshot = {
  entries: FaqEntry[];
  fetchedAt: string; // ISO timestamp of the Sheet read
  source: "apps-script" | "public-csv";
};

export type ReplyKind =
  | "answer"
  | "not_found"
  | "booking"
  | "medical_refusal"
  | "emergency"
  | "chitchat";

export type BookingFields = {
  name: string | null;
  phone: string | null;
  branch: string | null;
  service: string | null;
  date: string | null; // YYYY-MM-DD
};

export type BookingState = {
  fields: BookingFields;
  missing: (keyof BookingFields)[];
  errors: Partial<Record<keyof BookingFields, string>>;
  complete: boolean;
};

export type ChatTurn = { role: "user" | "assistant"; text: string };

export type ReplyMeta = {
  route: "guardrail" | "ai";
  guardrail?: "emergency" | "medical_advice";
  model?: string;
  latencyMs: number;
  verifiedSources: number[];
  droppedSources: number[];
  faqFetchedAt: string;
};

export type ChatResponse = {
  kind: ReplyKind;
  reply: string;
  sources: FaqEntry[];
  booking: BookingState | null;
  meta: ReplyMeta;
};

export type BookingReceipt = {
  ok: true;
  row: number;
  savedAt: string;
  status: string;
};
