"use client";

import type { BookingFields, FaqEntry, ReplyMeta } from "@/lib/types";
import { CloseIcon, RefreshIcon } from "./Icons";

type Props = {
  tab: "telemetry" | "faq";
  onTabChange: (tab: "telemetry" | "faq") => void;
  onClose: () => void;
  onRefreshFaq: () => void;
  refreshing: boolean;
  lastMeta: ReplyMeta | null;
  lastKind: string | null;
  draft: BookingFields | null;
  faqEntries: FaqEntry[];
  faqSource: string | null;
  faqFetchedAt: string | null;
};

export function InspectorDrawer({
  tab,
  onTabChange,
  onClose,
  onRefreshFaq,
  refreshing,
  lastMeta,
  lastKind,
  draft,
  faqEntries,
  faqSource,
  faqFetchedAt,
}: Props) {
  return (
    <aside className="drawer" aria-label="Panel pemeriksa dan data FAQ">
      <div className="drawer-head">
        <div className="drawer-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            className="drawer-tab"
            aria-selected={tab === "telemetry"}
            onClick={() => onTabChange("telemetry")}
          >
            Inspector
          </button>
          <button
            type="button"
            role="tab"
            className="drawer-tab"
            aria-selected={tab === "faq"}
            onClick={() => onTabChange("faq")}
          >
            FAQ Langsung ({faqEntries.length})
          </button>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup panel">
          <CloseIcon />
        </button>
      </div>

      <div className="drawer-body">
        {tab === "telemetry" ? (
          <>
            <section className="meta-box">
              <h2 className="meta-title">Jawapan Terakhir</h2>
              {lastMeta ? (
                <dl className="meta-dl">
                  <dt>Laluan</dt>
                  <dd className="mono">{lastMeta.route}</dd>
                  <dt>Jenis</dt>
                  <dd className="mono">{lastKind ?? "-"}</dd>
                  <dt>Model / Rule</dt>
                  <dd className="mono">{lastMeta.model ?? lastMeta.guardrail ?? "-"}</dd>
                  <dt>Latensi</dt>
                  <dd className="mono tabular">{lastMeta.latencyMs} ms</dd>
                  <dt>Sumber sah</dt>
                  <dd className="mono tabular">
                    {lastMeta.verifiedSources.length
                      ? lastMeta.verifiedSources.map((id) => `#${id}`).join(", ")
                      : "tiada"}
                  </dd>
                  <dt>Dibuang</dt>
                  <dd className="mono tabular">
                    {lastMeta.droppedSources.length
                      ? lastMeta.droppedSources.map((id) => `#${id}`).join(", ")
                      : "0"}
                  </dd>
                </dl>
              ) : (
                <p style={{ margin: 0, fontSize: 13, color: "var(--ink-muted)" }}>
                  Hantar satu soalan untuk melihat laluan guardrail, model, sumber disahkan dan latensi.
                </p>
              )}
            </section>

            <section className="meta-box">
              <h2 className="meta-title">Sambungan Google Sheet</h2>
              <dl className="meta-dl">
                <dt>Sumber</dt>
                <dd className="mono">{faqSource ?? "-"}</dd>
                <dt>Jumlah FAQ</dt>
                <dd className="mono tabular">{faqEntries.length} baris</dd>
                <dt>Disemak</dt>
                <dd className="mono tabular">
                  {faqFetchedAt ? formatTime(faqFetchedAt) : "-"}
                </dd>
              </dl>
              <button
                type="button"
                className="btn-secondary"
                style={{ marginTop: 10, width: "100%", fontSize: 13, padding: "7px 10px" }}
                disabled={refreshing}
                onClick={onRefreshFaq}
              >
                <RefreshIcon /> {refreshing ? "Menyemak Sheet…" : "Muat semula FAQ sekarang"}
              </button>
            </section>

            <section className="meta-box">
              <h2 className="meta-title">Draf Temu Janji</h2>
              <pre className="code-block mono">
                {JSON.stringify(draft ?? { status: "tiada draf aktif" }, null, 2)}
              </pre>
            </section>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn-secondary"
              style={{ width: "100%", fontSize: 13, padding: "7px 10px" }}
              disabled={refreshing}
              onClick={onRefreshFaq}
            >
              <RefreshIcon /> {refreshing ? "Menyemak Sheet…" : "Segar semula dari Google Sheet"}
            </button>
            {faqEntries.map((entry) => (
              <article key={entry.id} className="faq-item">
                <div className="faq-item-id tabular">
                  FAQ #{entry.id} · {entry.category}
                </div>
                <p className="faq-item-q">{entry.question}</p>
                <p className="faq-item-a">{entry.answer}</p>
              </article>
            ))}
          </>
        )}
      </div>
    </aside>
  );
}

function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("ms-MY", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
