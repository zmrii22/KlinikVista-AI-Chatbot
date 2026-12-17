import { describe, expect, it } from "vitest";
import { parseCsv, parseFaqRows } from "@/lib/sheet/parse";

describe("Sheet FAQ parser", () => {
  it("parses CSV with quoted commas and extracts FAQ rows by header name", () => {
    const csv = [
      'No.,Kategori,Soalan,Jawapan',
      '1,Harga,Berapa harga konsultasi doktor?,"RM40 seorang. Harga tidak termasuk ubat."',
      '5,Harga,Berapa harga cuci luka?,"RM35 seorang. Cuci luka memerlukan konsultasi doktor, yang dicaj berasingan."',
    ].join("\n");

    const rows = parseCsv(csv);
    const faq = parseFaqRows(rows);

    expect(faq).toHaveLength(2);
    expect(faq[0]).toEqual({
      id: 1,
      category: "Harga",
      question: "Berapa harga konsultasi doktor?",
      answer: "RM40 seorang. Harga tidak termasuk ubat.",
    });
    expect(faq[1].answer).toContain("konsultasi doktor, yang dicaj berasingan");
  });

  it("throws when required headers are missing", () => {
    expect(() => parseFaqRows([["A", "B"], ["1", "2"]])).toThrow(/Soalan/);
  });
});
