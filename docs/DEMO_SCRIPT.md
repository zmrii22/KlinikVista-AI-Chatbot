# Skrip & Panduan Video Demo — KlinikVista (Sasaran: 2 Minit 45 Saat)

> **Gaya penyampaian:** Santai, yakin dan natural — macam seorang *software engineer* sedang tunjuk demo produk sebenar kepada rakan teknikal (bukan baca skrip robot!).

---

## Persediaan Skrin & Editing (Supaya Nampak Macam Video Produk Top-Tier)

1. **Susunan Skrin (1080p, 16:9):**
   - **Browser Chrome** dengan 3 tab sedia buka:
     - **Tab 1:** `https://klinik-vista-ai-chatbot.vercel.app` (Laman KlinikVista)
     - **Tab 2:** Google Sheet KlinikVista (letak sebelah-menyebelah *split-screen* bila masuk babak Live Sync & Booking)
     - **Tab 3:** Inbox Gmail (untuk tunjuk e-mel resit pesakit + notifikasi staf masuk secara langsung!)
   - Sembunyikan *bookmarks bar* (`Ctrl + Shift + B`) supaya skrin nampak bersih dan premium.
2. **Alat Rakaman & Edit Percuma (RM 0):**
   - **Rakam skrin + suara:** **OBS Studio** (atau **Loom** / **Windows Snipping Tool**) — guna fon kepala/mikrofon dekat mulut supaya suara jelas.
   - **Edit bagi nampak "Top Editor" (CapCut Desktop — Percuma):**
     - **Zoom-in lembut (115%–125%, keyframe 0.3s)** setiap kali klik cip `FAQ #1`, tukar harga di Sheet, atau tunjuk `Kod Rujukan`.
     - **Potong diam (*jump cut*)** masa menunggu AI 1 saat atau masa menaip panjang (atau lajukan bahagian menaip ke `1.5x`).
     - Tambah **label kapsyen kecil di penjuru atas kiri** untuk setiap babak (contoh: `01 · Live Google Sheet Sync`, `02 · Bahasa Pasar & Konteks`, `03 · Tempahan & Kod Rujukan`, `04 · Keselamatan 999 (< 1ms)`).
     - Tambah muzik latar *soft lo-fi / ambient tech* pada volume **8%–10%** sahaja supaya suara anda kekal jelas.

---

## Playthrough & Skrip Natural (Manusia Sebenar)

### Babak 1 (0:00 – 0:25) · Intro & Laman Klinik
- **Visual:** Mula di laman utama `klinik-vista-ai-chatbot.vercel.app`, gerak tetikus pada *Liquid Glass Navbar*, skrol perlahan tunjuk kad servis (*Bermula RM40/RM150/RM90*) dan klik butang **Tanya AI** / **Chat Skrin Penuh**.
- **Suara (natural):**
  > *"Assalamualaikum Encik Shah Fitri, saya Zamri. Ini projek KlinikVista yang saya bina untuk penilaian teknikal — lengkap dengan laman klinik dan pembantu AI. Saya deploy di Vercel guna Next.js dan Gemini Free Tier, jadi kos operasi dia betul-betul RM 0, dan semua kunci API duduk selamat di server, tak ada langsung dalam kod atau Sheet."*

---

### Babak 2 (0:25 – 1:00) · Jawapan Berpandukan FAQ + Live Sync Google Sheet (*Detik WOW #1*)
- **Visual:** *Split-screen* — Kiri: `/chat`, Kanan: Google Sheet tab `FAQ` (fokus pada baris #1 `RM40`).
- **Tindakan & Skrip:**
  1. Taip (gaya santai!): **`salam nk tnya jumpa doktor bpe ringgit eh?`**
     > *"Saya saja test guna bahasa pasar dengan short-form macam pesakit sebenar taip kat WhatsApp. Dia terus faham, jawab RM40 tidak termasuk ubat, dan keluar cip sumber FAQ #1. Kalau klik cip ni, kita terus nampak teks asal dari Sheet."*
  2. **Zoom-in ke Google Sheet (kanan):** Tukar `RM40` → `RM45`, tekan Enter. Tunggu 5 saat.
  3. Di chat, tanya semula: **`berapa harga konsultasi doktor sekarang?`**
     > *"Sekarang cuba saya ubah harga kat Google Sheet dari RM40 jadi RM45... tunggu lima saat tanpa perlu redeploy apa-apa... dan bila saya tanya balik, dia terus ikut harga baru RM45. Nanti lepas demo saya tukar balik ke RM40 lah."*

---

### Babak 3 (1:00 – 1:30) · Anti-Halusinasi + Ingat Konteks + Kiraan Peraturan
- **Visual:** Fokus skrin chat.
- **Tindakan & Skrip:**
  1. Taip: **`kt klinik ni ade buat cabut gigi dgn xray x?`**
     > *"Kalau pesakit tanya benda yang memang tak ada dalam FAQ macam cabut gigi, dia takkan reka jawapan — dia jujur cakap tiada dalam FAQ, kosong sumber, dan soalan tu automatik masuk tab Cadangan FAQ supaya staf tahu apa nak tambah nanti."*
  2. Taip: **`bpe harga cucuk vaksin influenza?`** → tunggu jawapan RM90 → susuli: **`klu utk 4 org dlm satu booking?`**
     > *"Untuk konteks perbualan pula, mula-mula saya tanya harga cucuk vaksin influenza, lepas tu saya sambung je 'kalau 4 orang' tanpa sebut balik vaksin. Dia ingat konteks, guna peraturan diskaun 10% dari FAQ #6, dan kira terus RM324."*

---

### Babak 4 (1:30 – 2:15) · Temu Janji + Sekatan Cuti Umum + Kod Rujukan + E-mel (*Detik WOW #2*)
- **Visual:** *Split-screen* — Kiri: Chat, Kanan: Google Sheet tab `Temu Janji`.
- **Tindakan & Skrip:**
  1. Taip: **`nk book medical checkup kt shah alam 25 Disember 2026`**
     > *"Kalau cuba tempah hari Ahad atau cuti umum macam Hari Krismas, sistem terus sekat secara deterministik ikut FAQ #9."*
  2. Taip: **`ok tukar hari Isnin depan, nama Ahmad Danial, fon 012-345 6789`**
     > *"Bila semua 5 maklumat lengkap, keluar Kad Pengesahan. Pesakit juga boleh masukkan e-mel secara pilihan untuk dapat salinan resit."*
  3. Masukkan e-mel anda → klik **Sahkan & Hantar**.
  4. **Zoom-in ke Google Sheet `Temu Janji`:** Baris baharu muncul dengan `Kod Rujukan` (`KV-XXXXXX`) & `Status = Menunggu pengesahan`. Tunjuk juga peringatan **puasa 8 jam (FAQ #12)** dan klik sekejap tab **Gmail** (tunjuk e-mel resit pesakit + notifikasi staf).
     > *"Terus masuk tab Temu Janji dengan Kod Rujukan unik dan peringatan puasa 8 jam. Dan kalau pesakit kata 'nak cancel' dalam chat, AI takkan batal sesuka hati — dia wajibkan Nombor Telefon + Kod Rujukan untuk semakan staf."*

---

### Babak 5 (2:15 – 2:45) · Keselamatan 999 (< 1 ms) + Dashboard KPI Sheet + Penutup
- **Visual:** Kembali ke chat + buka panel **Inspector** + tunjuk sekejap tab **`Dashboard`** dalam Google Sheet.
- **Tindakan & Skrip:**
  1. Taip: **`otw klinik tp ayah dada skit gila xleh nafas!!`**
     > *"Untuk keselamatan klinikal, saya letak guardrail lapisan pertama terus dalam kod sebelum sampai ke AI. Macam ayat kecemasan short-form ni — dalam 0 milisaat terus keluar kad amaran merah Hubungi 999 tanpa tunggu AI."*
  2. Klik tab **`Dashboard`** di Google Sheet (tunjuk carta pai/bar, anggaran hasil RM, dan statistik AI).
     > *"Akhir sekali, semua analitik KPI — tempahan, anggaran hasil, kepuasan pesakit dengan carta — dikira secara langsung dalam tab Dashboard Google Sheet ni sendiri. Semua kod, 29 ujian unit, 13 ujian automatik, dan README penuh ada dalam GitHub saya. Terima kasih banyak Encik Shah Fitri!"*
