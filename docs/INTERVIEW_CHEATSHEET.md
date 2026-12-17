# Panduan Temu Duga Akhir (Live Modification Cheat Sheet)

Penilai memaklumkan anda akan diminta **menerangkan sistem** dan **membuat sedikit perubahan secara langsung** semasa temu duga akhir. Rujuk jadual ini supaya anda tahu fail dan baris yang tepat dalam masa 5 saat.

---

## 1. Peta Fail Utama (Hanya 6 Fail Teras)

| Tugas | Fail | Apa yang berlaku di sini |
|---|---|---|
| Peraturan klinik (cawangan, servis, waktu) | `src/config/clinic.ts` | Senarai cawangan, alias servis, waktu operasi (0=Ahad tutup) |
| Baca & tulis Google Sheet | `src/lib/sheet/index.ts` & `apps-script/Code.gs` | Panggil Apps Script bridge + `FAQ_CACHE_SECONDS` |
| Keselamatan Lapisan-1 (kod, sebelum AI) | `src/lib/guardrails.ts` | Regex kecemasan (999) & nasihat perubatan/ubat/dos |
| Pengesahan temu janji | `src/lib/booking.ts` | Semak format telefon MY, cawangan, servis, tarikh (tolak Ahad/lepas) |
| Arahan sistem & skema JSON AI | `src/lib/ai/prompt.ts` | System prompt + jadual tarikh 21 hari + JSON schema |
| Aliran penuh jawapan | `src/lib/chat/respond.ts` | Guardrail → Gemini → Sahkan ID FAQ → Sahkan draf temu janji |

---

## 2. Perubahan Lazim yang Mungkin Diminta Semasa Temu Duga

| Permintaan Penilai | Fail untuk diedit | Cara ubah (30 saat) |
|---|---|---|
| **"Tambah cawangan baharu (contoh: Subang Jaya)"** | `src/config/clinic.ts` + Google Sheet `FAQ` #8 | Tambah `"Subang Jaya"` dalam `CLINIC.branches` dan kemas kini baris FAQ #8. |
| **"Tambah servis baharu (contoh: ECG)"** | `src/config/clinic.ts` + Google Sheet `FAQ` | Tambah kunci `"ECG": ["ecg", "jantung"]` dalam `CLINIC.services` dan tambah baris harga di tab `FAQ`. |
| **"Tukar mesej bila jawapan tiada dalam FAQ"** | `src/lib/chat/respond.ts` | Ubah pemalar `NOT_FOUND` di bahagian atas fail. |
| **"Tambah kata kunci kecemasan baharu (contoh: tercekik)"** | `src/lib/guardrails.ts` | Tambah `/tercekik|choking/` dalam tatasusunan `EMERGENCY`. |
| **"Ubah status default dalam tab Temu Janji"** | `apps-script/Code.gs` | Ubah `var status = "Menunggu pengesahan";` dalam `handleBooking`, kemudian Deploy → Manage deployments → New version. |
| **"Kurangkan cache FAQ kepada 0 saat (baca live setiap mesej)"** | `.env.local` / Vercel Env Vars | Tukar `FAQ_CACHE_SECONDS=0`. |
| **"Tukar model AI kepada model lain"** | `.env.local` / Vercel Env Vars | Tukar `GEMINI_MODEL` tanpa ubah kod. |
| **"Tambah butang soalan pantas baharu di halaman utama"** | `src/components/ChatApp.tsx` | Tambah item dalam tatasusunan `QUICK_PROMPTS`. |

---

## 3. Soalan Teknikal yang Mungkin Ditanya (Jawapan Ringkas)

1. **Kenapa tidak bina UI terus dalam Google Apps Script?**
   - Apps Script Web App memaparkan banner amaran Google di bahagian atas, berjalan dalam iframe yang lambat dan tidak menyokong tooling TypeScript/ujian unit moden. Kami tetap menggunakan Apps Script untuk kekuatan sebenarnya (jambatan baca/tulis Google Sheet dengan `LockService` tanpa perlu setup GCP Service Account), manakala UI & logik AI berjalan di Next.js (Vercel).
2. **Bagaimana anda pastikan AI tidak mereka jawapan (hallucination)?**
   - Tiga lapisan: (1) Gemini dipaksa mengembalikan JSON berstruktur dengan `source_ids[]`; (2) Pelayan menyemak setiap `source_id` benar-benar wujud dalam snapshot `FAQ` terkini; (3) Jika `kind="answer"` tetapi tiada sumber sah, pelayan menolak jawapan tersebut dan menggantikannya dengan mesej `NOT_FOUND`.
3. **Kenapa keselamatan kecemasan diletak dalam kod, bukan dalam prompt sahaja?**
   - Dalam konteks kesihatan, prompt boleh dipintas (prompt injection) dan panggilan AI boleh mengalami latensi atau rate limit. Pemeriksaan deterministik (`src/lib/guardrails.ts`) bertindak dalam < 5 ms sebelum API AI dipanggil, dan tetap memetik teks rasmi daripada baris FAQ kecemasan.
4. **Bagaimana anda elak rekod berganda dalam `Temu Janji` jika pesakit klik dua kali?**
   - Menggunakan `LockService.getScriptLock()` + `idempotencyKey` yang disimpan dalam `CacheService` selama 10 minit di `apps-script/Code.gs`, serta perlindungan formula injection (`=`, `+`, `-`, `@`).
