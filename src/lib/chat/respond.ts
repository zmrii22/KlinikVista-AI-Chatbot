import "server-only";
import { checkGuardrails, findSafetyFaq, guardrailReply, looksEnglish } from "../guardrails";
import { branchesFromFaq, emptyFields, evaluateBooking, extractBookingHints } from "../booking";
import { generateJson, type GeminiMessage } from "../ai/gemini";
import { buildSystemPrompt, REPLY_SCHEMA, type ModelReply } from "../ai/prompt";
import type { BookingFields, BookingState, ChatResponse, ChatTurn, FaqEntry, FaqSnapshot } from "../types";

/**
 * The whole answer pipeline in one place:
 *
 *   1. Guardrails (code)  -> emergency / medical advice never reach the model
 *   2. Model (Gemini)     -> structured JSON grounded in the live FAQ
 *   3. Verification (code)-> cited FAQ ids must exist, else "not in FAQ"
 *   4. Booking (code)     -> extracted fields are validated deterministically
 */

const MAX_HISTORY_TURNS = 12;

const NOT_FOUND = {
  ms: "Maaf, maklumat itu tiada dalam FAQ klinik kami, jadi saya tidak mahu meneka. Sila tanya staf klinik semasa mereka menghubungi anda, atau saya boleh bantu buat temu janji.",
  en: "Sorry, that isn't covered in our clinic FAQ, so I won't guess. You can ask our staff directly, or I can help you book an appointment.",
};

const BOOKING_READY = {
  ms: "Terima kasih! Sila semak butiran di bawah dan tekan Sahkan. Staf klinik akan menghubungi anda untuk pengesahan.",
  en: "Thank you! Please check the details below and press Confirm. Clinic staff will contact you to confirm.",
};

const MISSING_LABEL: Record<keyof BookingFields, { ms: string; en: string }> = {
  name: { ms: "nama penuh", en: "full name" },
  phone: { ms: "nombor telefon", en: "phone number" },
  branch: { ms: "cawangan (Shah Alam atau Klang)", en: "branch (Shah Alam or Klang)" },
  service: { ms: "jenis servis", en: "service" },
  date: { ms: "tarikh pilihan", en: "preferred date" },
};

export async function respond(input: {
  message: string;
  history: ChatTurn[];
  draft: BookingFields | null;
  faq: FaqSnapshot;
  preferredLang?: "ms" | "en";
}): Promise<ChatResponse> {
  const started = Date.now();
  const { message, faq, preferredLang = "ms" } = input;
  const draft = input.draft ?? emptyFields();
  const english = preferredLang === "en" ? true : looksEnglish(message);

  // 1. Deterministic guardrails
  const hit = checkGuardrails(message);
  if (hit) {
    const row = findSafetyFaq(faq.entries, hit.type);
    return {
      kind: hit.type === "emergency" ? "emergency" : "medical_refusal",
      reply: guardrailReply(hit, row, english),
      sources: row ? [row] : [],
      booking: hasAny(draft) ? evaluateBooking(draft, {}) : null,
      meta: {
        route: "guardrail",
        guardrail: hit.type,
        latencyMs: Date.now() - started,
        verifiedSources: row ? [row.id] : [],
        droppedSources: [],
        faqFetchedAt: faq.fetchedAt,
      },
    };
  }

  // 2. Model call, grounded in the FAQ snapshot read for this request
  const ai = await generateJson<ModelReply>({
    system: buildSystemPrompt(faq.entries, draft, preferredLang),
    messages: toGeminiMessages([...input.history, { role: "user", text: message }]),
    schema: REPLY_SCHEMA,
  });
  const out = ai.data;
  const lang = out.language === "en" ? "en" : "ms";

  // 3. Verify citations against the live FAQ
  const byId = new Map(faq.entries.map((e) => [e.id, e]));
  const cited = [...new Set(out.source_ids ?? [])];
  const verified = cited.filter((id) => byId.has(id));
  const dropped = cited.filter((id) => !byId.has(id));
  let kind = out.kind;
  let reply = out.reply?.trim() || NOT_FOUND[lang];
  let sources: FaqEntry[] = verified.map((id) => byId.get(id)!);

  if (kind === "answer" && sources.length === 0) kind = "not_found"; // uncited answer = possible hallucination
  if (kind === "not_found") {
    reply = NOT_FOUND[lang];
    sources = [];
  }
  if (kind === "chitchat") sources = [];
  if (kind === "medical_refusal" || kind === "emergency") {
    const row = findSafetyFaq(faq.entries, kind === "emergency" ? "emergency" : "medical_advice");
    if (row && !sources.some((s) => s.id === row.id)) sources.push(row);
    if (kind === "emergency" && !reply.includes("999")) {
      reply = guardrailReply({ type: "emergency", matched: "model" }, row, lang === "en");
    }
  }

  // Never let the model falsely claim an appointment was cancelled/rescheduled via plain chat text
  if (
    /(telah|sudah|berjaya)\s+(di)?(batal|tukar|ubah)|has been (cancel|reschedul)|is now cancel|successfully (cancel|reschedul)/i.test(
      reply,
    )
  ) {
    const cancelFaq = faq.entries.find((e) => /batal|tukar tarikh/i.test(`${e.question} ${e.answer}`));
    if (cancelFaq && !sources.some((s) => s.id === cancelFaq.id)) sources.push(cancelFaq);
    kind = "answer";
    reply =
      lang === "en"
        ? "For security, appointments cannot be cancelled or rescheduled through chat text alone. Please click the 'Request Change / Cancel' button below and enter your Phone Number and Reference Code (Kod Rujukan, e.g. KV-XXXXXX) so our clinic staff can verify and update your booking."
        : "Untuk keselamatan, pembatalan atau penukaran tarikh tidak dilakukan secara automatik melalui teks chat semata-mata. Sila klik butang 'Mohon Tukar / Batal' di bawah dan masukkan Nombor Telefon serta Kod Rujukan anda (cth. KV-XXXXXX) untuk semakan dan pengesahan staf klinik.";
  }

  // 4. Booking: merge model extraction + deterministic hints so lightweight models never drop fields
  const allowedBranches = branchesFromFaq(faq.entries);
  const modelBooking = out.booking ?? {};
  const hints = kind === "booking" || hasAny(draft) ? extractBookingHints(message, undefined, allowedBranches) : {};
  const incomingBooking: Partial<BookingFields> = {
    name: modelBooking.name ?? null,
    phone: modelBooking.phone ?? hints.phone ?? null,
    branch: modelBooking.branch ?? hints.branch ?? null,
    service: modelBooking.service ?? hints.service ?? null,
    date: modelBooking.date ?? hints.date ?? null,
  };
  const hasIncomingBooking = Object.values(incomingBooking).some((v) => v != null && String(v).trim() !== "");
  let booking: BookingState | null = null;

  if (kind === "booking" || hasAny(draft) || hasIncomingBooking) {
    booking = evaluateBooking(draft, incomingBooking, lang, allowedBranches);
    const errors = Object.values(booking.errors);
    if (errors.length) {
      kind = "booking";
      reply = errors.join(" ");
    } else if (booking.complete) {
      kind = "booking";
      reply = BOOKING_READY[lang];
    } else if (kind === "booking" || hasIncomingBooking) {
      // Never let the model falsely claim a booking was recorded while fields are still missing
      if (/telah\s*(di)?rekod|telah\s*disimpan|telah\s*ditempah|recorded|has been saved/i.test(reply)) {
        const missingLabels = booking.missing.map((m) => MISSING_LABEL[m][lang]).join(", ");
        reply =
          lang === "en"
            ? `I still need a few details before we can submit your booking: ${missingLabels}.`
            : `Saya masih perlukan beberapa maklumat sebelum menghantar temu janji anda: ${missingLabels}.`;
      }
    }
    if (!hasAny(booking.fields)) booking = null;
  }

  return {
    kind,
    reply,
    sources,
    booking,
    meta: {
      route: "ai",
      model: ai.model,
      latencyMs: Date.now() - started,
      verifiedSources: verified,
      droppedSources: dropped,
      faqFetchedAt: faq.fetchedAt,
    },
  };
}

function hasAny(f: BookingFields): boolean {
  return Object.values(f).some(Boolean);
}

/** Last N turns, alternating roles, starting with the user (Gemini requirement). */
function toGeminiMessages(turns: ChatTurn[]): GeminiMessage[] {
  const recent = turns.slice(-MAX_HISTORY_TURNS);
  const firstUser = recent.findIndex((t) => t.role === "user");
  const out: GeminiMessage[] = [];
  for (const t of recent.slice(Math.max(firstUser, 0))) {
    const role = t.role === "user" ? "user" : "model";
    const text = t.text.slice(0, 1000);
    const last = out[out.length - 1];
    if (last && last.role === role) last.parts[0].text += `\n${text}`;
    else out.push({ role, parts: [{ text }] });
  }
  return out;
}
