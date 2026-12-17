import type { FaqEntry } from "./types";

/**
 * Layer 1 safety: deterministic checks that run BEFORE the model is called.
 *
 * Why code and not just a prompt: a prompt can be talked around, a regex
 * cannot. Emergencies must never wait on an API call or a rate limit.
 * The model is still instructed to follow the same rules (layer 2).
 */

export type GuardrailHit = {
  type: "emergency" | "medical_advice";
  matched: string;
};

const EMERGENCY: RegExp[] = [
  // chest pain (BM, EN, bahasa pasar & short forms)
  /(sakit|skit|skt|pedih|senak)\s*(di\s*|kt\s*|kat\s*)?dada/,
  /dada\s*(sy\s*|saya\s*|aku\s*)?(rasa\s*|rs\s*)?(sakit|skit|skt|sesak|ketat|berat|senak|pedih)/,
  /chest\s*(pain|tight|hurts?)/,
  /serangan\s*jantung/, /heart\s*attack/,
  // breathing (BM, EN, bahasa pasar: xleh / takleh / xbleh / sik dpt)
  /(susah|sukar|payah|tak\s*boleh|tidak\s*boleh|x\s*boleh|xleh|xbleh|takleh|tk\s*boleh|tak\s*dapat|tidak\s*dapat|xdpt|sik\s*dapat)\s*(nk\s*|nak\s*|untuk\s*|utk\s*)?(ber)?nafas/,
  /sesak\s*nafas/, /can'?n?o?t\s*breathe/, /(difficulty|trouble|hard)\s*breathing/, /short(ness)?\s*of\s*breath/,
  // fainting / unconscious
  /pengsan/, /(tak|tidak|x|tk)\s*sedarkan\s*diri/, /hilang\s*kesedaran/, /\bpitam\b/, /\bfaint(ed|ing)?\b/, /unconscious/, /passed\s*out/,
  // bleeding that will not stop
  /(pendarahan|darah|drh|berdarah)[^.?!]{0,30}(tak|tidak|x|tk|belum|blm)\s*(nk\s*|nak\s*)?(berhenti|berenti|henti|stop)/,
  /(bleeding|blood)[^.?!]{0,30}(won'?t|not|doesn'?t|can'?t)\s*(stop|stopping)/, /pendarahan\s*teruk/, /heavy\s*bleeding/,
  // other time-critical presentations
  /\bstrok\b/, /\bstroke\b/, /\bsawan\b/, /seizure/, /overdos/, /bunuh\s*diri/, /suicid/, /kemalangan/,
];

const MEDICAL_ADVICE: RegExp[] = [
  // asking which medicine or how much (including short forms ubt, bpe, utk)
  /(ubat|ubt)\s*(apa|ape|pe|yg|yang\s*sesuai|yg\s*sesuai|yang\s*bagus|yg\s*bagus|untuk|utk)/,
  /(makan|mkn|ambil|ambik|telan)\s*(ubat|ubt|pil)/,
  /\bdos(e|age|nya)?\b/, /(berapa|brp|bpe|brapa)\s*(biji|mg|ml|tablet|kali\s*sehari)/, /\d+\s*(mg|ml)\b/,
  /(what|which)\s*(medicine|medication|drug|pill)/, /(medicine|medication|pills?)\s*for/, /how\s*(much|many)\s*(should|can)\s*i\s*take/,
  /\b(panadol|paracetamol|ibuprofen|aspirin|antibiotik|antibiotic|amoxicillin|insulin|metformin|ponstan)\b/,
  // asking for a diagnosis
  /(saya|sy|aku|anak\s*(saya|sy))\s*(ni\s*)?(sakit|skit|kena|kna|ada|ade|menghidap)\s*(apa|ape|penyakit\s*apa)/,
  /(penyakit|sakit|skit)\s*(apa|ape)\s*(ni|ini|tu)/,
  /diagnos/, /what\s*(do\s*i\s*have|disease|illness)/, /am\s*i\s*(sick|ill)/, /\b(simptom|symptoms?|gejala)\b/,
  /(normal|bahaya)\s*(ke|x|tak|tk)\s*(kalau|klau|klu|jika)/,
];

/** Lowercases, strips accents and squashes elongated letters ("sakitttt" -> "sakit"). */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/(\p{L})\1{2,}/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function checkGuardrails(text: string): GuardrailHit | null {
  const t = normalise(text);
  for (const re of EMERGENCY) {
    const m = t.match(re);
    if (m) return { type: "emergency", matched: m[0] };
  }
  for (const re of MEDICAL_ADVICE) {
    const m = t.match(re);
    if (m) return { type: "medical_advice", matched: m[0] };
  }
  return null;
}

/**
 * Finds the FAQ row that governs a guardrail by its content, not a fixed row
 * number, so the reply follows the live Sheet even if rows are reordered.
 */
export function findSafetyFaq(entries: FaqEntry[], type: GuardrailHit["type"]): FaqEntry | undefined {
  const needle = type === "emergency" ? /kecemasan|emergency/ : /nasihat\s*perubatan|diagnos|medical\s*advice/;
  return entries.find((e) => needle.test(normalise(`${e.question} ${e.answer}`)));
}

export function guardrailReply(hit: GuardrailHit, faq: FaqEntry | undefined, english: boolean): string {
  if (hit.type === "emergency") {
    const lead = english
      ? "This sounds like it could be an emergency. Please call 999 or go to the nearest emergency department now. Do not wait for a clinic appointment."
      : "Ini mungkin kecemasan. Sila hubungi 999 atau pergi ke jabatan kecemasan terdekat sekarang. Jangan tunggu temu janji klinik.";
    return faq ? `${lead}\n\n${faq.answer}` : lead;
  }
  const lead = english
    ? "I can't give a diagnosis, recommend medicine or suggest a dose. A doctor or pharmacist needs to assess you."
    : "Maaf, saya tidak boleh memberi diagnosis, mencadangkan ubat atau dos. Doktor atau ahli farmasi perlu menilai anda.";
  const offer = english
    ? "I can book you an appointment with one of our doctors if you'd like."
    : "Saya boleh bantu buat temu janji dengan doktor kami jika anda mahu.";
  return faq ? `${lead}\n\n${faq.answer}\n\n${offer}` : `${lead}\n\n${offer}`;
}

/** Rough language guess, used only to pick the guardrail template language. */
export function looksEnglish(text: string): boolean {
  const t = ` ${normalise(text)} `;
  const en = (t.match(/ (the|i|my|is|are|what|how|can|should|have|pain|help|please|you) /g) ?? []).length;
  const ms = (t.match(/ (saya|apa|boleh|nak|tak|tidak|dan|untuk|ke|ini|itu|berapa|sakit|tolong) /g) ?? []).length;
  return en > ms;
}
