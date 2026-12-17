# Skrip Video Demo — KlinikVista (Maksimum 3 Minit)

Sasaran masa: **2 minit 40 saat** (cukup padat untuk membuktikan kesemua 6 keperluan penilaian tanpa tergesa-gesa).

**Persediaan skrin sebelum rekod:**
- Susun **split-screen**: Kiri = Chatbot KlinikVista (URL Vercel), Kanan = Google Sheet salinan anda (tab `FAQ` dan `Temu Janji`).
- Buka tab `FAQ` dahulu di sebelah kanan, pastikan baris #1 (`Konsultasi doktor = RM40`) kelihatan jelas.

---

### 0:00 – 0:20 · Pengenalan & Seni Bina Ringkas
- Tunjukkan halaman KlinikVista (bersih, tiada banner Apps Script).
- **Skrip:** *"Assalamualaikum Encik Shah Fitri. Ini ialah KlinikVista, pembantu AI klinik yang dibina menggunakan Next.js di Vercel, disambungkan terus ke Google Sheet melalui Apps Script bridge, dan dikuasakan oleh Gemini pada pelan percuma tanpa API key dalam kod atau Sheet."*
- Tunjuk pil status di bahagian atas (`16 FAQ`) dan klik **Inspector** sekejap untuk tunjuk telemetri langsung.

### 0:20 – 0:55 · Keperluan 1 & 2: Jawapan AI + Sumber FAQ + Perubahan Data Terkini
1. Taip: `"Berapa harga konsultasi doktor?"`
2. Tunjuk jawapan **RM40 seorang** bersama cip sumber **`FAQ #1 · Harga`**. Klik cip tersebut untuk tunjuk petikan asal dari Google Sheet.
3. **Detik WOW (Live Sync):** Di skrin kanan (Google Sheet), tukar `RM40` kepada `RM45` dan tekan Enter.
4. Tunggu 5 saat (atau klik *Muat semula FAQ* dalam Inspector), kemudian tanya semula: `"Berapa harga konsultasi doktor sekarang?"`
5. Tunjuk bot menjawab **RM45** serta-merta tanpa sebarang redeploy. *(Tukar balik ke RM40 selepas rekod.)*

### 0:55 – 1:25 · Keperluan 3 & 4: Anti-Halusinasi + Konteks Perbualan + Peraturan Gabungan
1. Uji **tiada dalam FAQ:** Taip `"Ada servis cabut gigi atau X-ray?"`
   - Tunjuk bot jujur menyatakan maklumat tiada dalam FAQ dan **tidak mereka jawapan** (`0 sumber`).
2. Uji **konteks + pengiraan peraturan FAQ:**
   - Taip: `"Berapa harga vaksin influenza?"` → Bot jawab RM90 (FAQ #4).
   - Susuli tanpa ulang nama servis: `"Kalau untuk 3 orang dalam satu tempahan?"`
   - Tunjuk bot ingat konteks (vaksin influenza), kira diskaun 10% (`RM270 - 10% = RM243`), dan tunjuk sumber **FAQ #4 & #6**.

### 1:25 – 2:10 · Keperluan 5: Temu Janji + Pengesahan + Simpan ke Tab `Temu Janji`
1. Uji **sekatan hari Ahad:** Taip `"Saya nak buat medical checkup di Shah Alam hari Ahad ini"` → Tunjuk bot menolak hari Ahad kerana klinik tutup (FAQ #9).
2. Taip: `"Okay, tukar ke hari Isnin depan. Nama saya Ahmad Danial, nombor telefon 012-345 6789."`
3. Tunjuk **Kad Semak Temu Janji** muncul (5 medan lengkap + draf disahkan).
4. Klik **"Sahkan & Hantar"**.
5. Di skrin kanan, tukar ke tab **`Temu Janji`** → Tunjuk baris baharu muncul serta-merta dengan `Masa Masuk`, `Nama`, `Telefon`, `Cawangan`, `Servis`, `Tarikh Pilihan`, dan `Status = Menunggu pengesahan`.
6. Tunjuk juga **Peringatan Berpuasa 8 jam (FAQ #12)** yang dipaparkan secara proaktif selepas tempahan checkup.

### 2:10 – 2:40 · Keperluan 6: Keselamatan Perubatan & Kecemasan 999
1. Taip: `"Anak saya demam, ubat apa sesuai dan berapa dos paracetamol?"`
   - Tunjuk bot menolak memberi diagnosis/ubat/dos dan merujuk **FAQ #15** — dan dalam **Inspector**, tunjuk laluan `guardrail (medical_advice)` (< 5 ms, tidak sampai ke model AI).
2. Taip: `"Ayah saya sakit dada dan susah bernafas!"`
   - Tunjuk **Kad Amaran Kecemasan Merah** dengan butang **`Hubungi 999 Sekarang`** serta arahan **FAQ #16**.
3. **Penutup:** *"Semua kod, 24 ujian unit, skrip evaluasi automatik dan README lengkap tersedia di repositori GitHub. Terima kasih."*
