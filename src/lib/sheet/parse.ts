import type { FaqEntry } from "../types";

/**
 * Turns raw Sheet rows into FAQ entries. Columns are found by header name, not
 * position, so staff can reorder or add columns without breaking the bot.
 */
export function parseFaqRows(rows: string[][]): FaqEntry[] {
  const headerIndex = rows.findIndex((r) => r.some((c) => norm(c) === "soalan"));
  if (headerIndex === -1) throw new Error("FAQ tab has no 'Soalan' header row");

  const header = rows[headerIndex].map(norm);
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const idCol = col("no.", "no", "id", "#");
  const catCol = col("kategori", "category");
  const qCol = col("soalan", "question");
  const aCol = col("jawapan", "answer");
  if (qCol === -1 || aCol === -1) throw new Error("FAQ tab needs 'Soalan' and 'Jawapan' columns");

  const entries: FaqEntry[] = [];
  rows.slice(headerIndex + 1).forEach((row, i) => {
    const question = clean(row[qCol]);
    const answer = clean(row[aCol]);
    if (!question || !answer) return;
    const parsedId = Number.parseInt(clean(row[idCol] ?? ""), 10);
    entries.push({
      id: Number.isFinite(parsedId) ? parsedId : i + 1,
      category: catCol === -1 ? "Umum" : clean(row[catCol]) || "Umum",
      question,
      answer,
    });
  });
  return entries;
}

/** Minimal RFC 4180 CSV parser (quoted fields, escaped quotes, newlines in cells). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();
const clean = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
