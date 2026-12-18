export type Lang = "bm" | "en";

export type Translation = {
  // Nav & Landing
  navHome: string;
  navServices: string;
  navBranches: string;
  navFullChat: string;
  navAskAi: string;
  heroBadge: (count: number, branches: string) => string;
  heroTitleLine1: string;
  heroTitleLine2: string;
  heroSubtitle: string;
  heroBookCta: string;
  heroServicesCta: string;
  trustNoHidden: string;
  trustDoctors: string;
  trustFaqSynced: (count: number) => string;
  floatTitle: string;
  floatPreview: (branch: string) => string;
  floatConfirm: string;
  floatReschedule: string;
  floatFooter: string;
  infoBranches: string;
  infoBranchesSub: (count: number) => string;
  infoHours: string;
  infoPayment: string;
  infoEmergency: string;
  infoEmergencyBody: string;
  servicesTitle: string;
  servicesSubtitle: string;
  servicesAskLink: string;
  services: { title: string; desc: string; prompt: string }[];
  branchesTitle: string;
  branchesSubtitle: string;
  branchBookCta: (branch: string) => string;
  footerCopy: (count: number) => string;
  footerEmergency: string;

  // Chat UI (Full-screen & Widget)
  chatSubtitle: string;
  chatHomeBtn: string;
  chatInspectorBtn: string;
  chatNewBtn: string;
  chatExpandTitle: string;
  chatCloseTitle: string;
  chatSheetError: string;
  chatConnecting: string;
  chatInfoLead: string;
  chatInfoHours: string;
  chatEmergencyPill: string;
  welcomeTitle: string;
  welcomeBodyFull: string;
  welcomeBodyWidget: string;
  quickPrompts: string[];
  inputPlaceholder: string;
  composerDisclaimer: string;
  emergencyHeading: string;
  emergencyCallBtn: string;
  draftProgress: (count: number) => string;
  sourceLabel: string;
  typingLabel: string;
  networkError: string;
  serverError: string;
  editBookingPrefix: string;
};

export const TRANSLATIONS: Record<Lang, Translation> = {
  bm: {
    navHome: "Utama",
    navServices: "Servis",
    navBranches: "Cawangan",
    navFullChat: "Chat Skrin Penuh",
    navAskAi: "Tanya AI",
    heroBadge: (count, branches) => `${count} Cawangan Aktif · ${branches}`,
    heroTitleLine1: "Rawatan klinik moden.",
    heroTitleLine2: "Ditempah dalam seminit.",
    heroSubtitle:
      "Semak harga servis, syarat berpuasa, diskaun kumpulan dan buat permintaan temu janji terus melalui Pembantu AI KlinikVista.",
    heroBookCta: "Tempah Temu Janji AI",
    heroServicesCta: "Lihat Servis & Harga",
    trustNoHidden: "Tiada caj tersembunyi",
    trustDoctors: "Doktor bertauliah",
    trustFaqSynced: (count) => `${count} FAQ disegerakkan`,
    floatTitle: "Pembantu AI KlinikVista",
    floatPreview: (branch) =>
      `Temu janji di cawangan ${branch} pada Isnin, 10:00 pagi sedia untuk disemak.`,
    floatConfirm: "Sahkan Temu Janji",
    floatReschedule: "Ubah Masa",
    floatFooter: "Disimpan ke Sheet · Menunggu pengesahan staf",
    infoBranches: "Cawangan",
    infoBranchesSub: (count) => `${count} cawangan aktif`,
    infoHours: "Waktu Operasi",
    infoPayment: "Pembayaran",
    infoEmergency: "Kecemasan 999",
    infoEmergencyBody: "Hubungi 999 atau terus ke jabatan kecemasan terdekat.",
    servicesTitle: "Servis Klinik",
    servicesSubtitle:
      "Klik mana-mana servis untuk menyemak harga terkini atau menempah melalui Pembantu AI.",
    servicesAskLink: "Tanya harga & tempah",
    services: [
      {
        title: "Konsultasi Doktor",
        desc: "Pemeriksaan kesihatan umum, rawatan gejala ringan dan rujukan doktor bertauliah.",
        prompt: "Berapa harga konsultasi doktor dan ada caj tambahan waktu malam?",
      },
      {
        title: "Medical Checkup Asas",
        desc: "Saringan kesihatan lengkap termasuk ujian asas dan penerangan keputusan oleh doktor.",
        prompt: "Berapa harga medical checkup asas dan perlu berpuasa tak?",
      },
      {
        title: "Vaksin Influenza",
        desc: "Perlindungan tahunan influenza untuk individu dan keluarga. Diskaun kumpulan tersedia.",
        prompt: "Berapa harga vaksin influenza dan kalau 3 orang ada diskaun?",
      },
      {
        title: "Ujian Darah & Cuci Luka",
        desc: "Ujian darah gula & kolesterol serta rawatan cucian luka bersama pemeriksaan doktor.",
        prompt: "Berapa harga ujian darah gula kolesterol dan cuci luka?",
      },
    ],
    branchesTitle: "Cawangan Kami",
    branchesSubtitle: "Senarai cawangan disegerakkan terus daripada Google Sheet FAQ rasmi klinik.",
    branchBookCta: (branch) => `Tempah di ${branch}`,
    footerCopy: (count) =>
      `KlinikVista · Sistem demo penilaian teknikal (data rekaan sepenuhnya) · ${count} FAQ langsung.`,
    footerEmergency: "Kecemasan: Hubungi 999",

    chatSubtitle: "Khidmat Pelanggan AI · Dalam Talian",
    chatHomeBtn: "Laman Utama",
    chatInspectorBtn: "Inspector",
    chatNewBtn: "Baharu",
    chatExpandTitle: "Buka skrin penuh",
    chatCloseTitle: "Tutup tetingkap chat",
    chatSheetError: "Sheet terputus",
    chatConnecting: "Menyambung…",
    chatInfoLead: "Jawapan terus dari Google Sheet FAQ",
    chatInfoHours: "Isn–Jum 9pg–9mlm · Sab 9pg–5ptg · Ahad Tutup",
    chatEmergencyPill: "Kecemasan: 999",
    welcomeTitle: "Selamat datang ke KlinikVista",
    welcomeBodyFull:
      "Tanya tentang harga servis, waktu operasi, cawangan atau persediaan medical checkup. Semua jawapan dirujuk terus daripada Google Sheet FAQ klinik, dan saya boleh bantu merekod permintaan temu janji anda.",
    welcomeBodyWidget:
      "Tanya tentang harga servis, waktu operasi, cawangan atau persediaan medical checkup…",
    quickPrompts: [
      "Berapa harga konsultasi doktor dan cuci luka?",
      "Kalau 3 orang buat medical checkup asas, ada diskaun?",
      "Bila waktu operasi dan di mana cawangan klinik?",
      "Saya nak buat temu janji",
    ],
    inputPlaceholder: "Tanya harga, waktu operasi atau buat temu janji…",
    composerDisclaimer:
      "Jawapan dirujuk terus dari FAQ rasmi · Tidak memberi diagnosis atau cadangan ubat · Kecemasan: hubungi 999",
    emergencyHeading: "Amaran Kecemasan",
    emergencyCallBtn: "Hubungi 999 Sekarang",
    draftProgress: (count) => `Draf temu janji (${count}/5):`,
    sourceLabel: "Sumber rasmi",
    typingLabel: "Sedang menaip",
    networkError: "Sambungan terputus. Sila semak internet anda dan cuba semula.",
    serverError: "Ralat pelayan. Sila cuba lagi.",
    editBookingPrefix: "Saya ingin ubah butiran temu janji: ",
  },
  en: {
    navHome: "Home",
    navServices: "Services",
    navBranches: "Branches",
    navFullChat: "Full-Screen Chat",
    navAskAi: "Ask AI",
    heroBadge: (count, branches) => `${count} Active Branches · ${branches}`,
    heroTitleLine1: "Modern clinic care.",
    heroTitleLine2: "Booked in a minute.",
    heroSubtitle:
      "Check service prices, fasting prep, group discounts, and submit an appointment request directly with the KlinikVista AI Assistant.",
    heroBookCta: "Book with AI",
    heroServicesCta: "View Services & Prices",
    trustNoHidden: "No hidden fees",
    trustDoctors: "Certified doctors",
    trustFaqSynced: (count) => `${count} live FAQs synced`,
    floatTitle: "KlinikVista AI Assistant",
    floatPreview: (branch) =>
      `Appointment at ${branch} branch on Monday, 10:00 AM is ready to review.`,
    floatConfirm: "Confirm Booking",
    floatReschedule: "Change Time",
    floatFooter: "Saved to Sheet · Awaiting staff confirmation",
    infoBranches: "Branches",
    infoBranchesSub: (count) => `${count} active branches`,
    infoHours: "Operating Hours",
    infoPayment: "Payment",
    infoEmergency: "Emergency 999",
    infoEmergencyBody: "Call 999 or head to the nearest emergency department immediately.",
    servicesTitle: "Clinic Services",
    servicesSubtitle:
      "Select any service to check live pricing or request an appointment via our AI Assistant.",
    servicesAskLink: "Check price & book",
    services: [
      {
        title: "Doctor Consultation",
        desc: "General health check, minor illness treatment, and certified doctor assessment.",
        prompt: "How much is a doctor consultation and is there an evening surcharge?",
      },
      {
        title: "Basic Medical Checkup",
        desc: "Essential health screening with lab tests and in-clinic doctor review of results.",
        prompt: "How much is the basic medical checkup and do I need to fast?",
      },
      {
        title: "Influenza Vaccine",
        desc: "Annual flu protection for individuals and families. Group discount available.",
        prompt: "How much is the influenza vaccine and is there a discount for 3 people?",
      },
      {
        title: "Blood Test & Wound Dressing",
        desc: "Blood sugar & cholesterol testing plus wound dressing with doctor consultation.",
        prompt: "How much are the blood sugar/cholesterol test and wound dressing?",
      },
    ],
    branchesTitle: "Our Branches",
    branchesSubtitle: "Branch locations synced live from the clinic's official Google Sheet FAQ.",
    branchBookCta: (branch) => `Book at ${branch}`,
    footerCopy: (count) =>
      `KlinikVista · Technical assessment demo (fictional clinic data) · ${count} live FAQs.`,
    footerEmergency: "Emergency: Call 999",

    chatSubtitle: "AI Customer Care · Online",
    chatHomeBtn: "Home",
    chatInspectorBtn: "Inspector",
    chatNewBtn: "New",
    chatExpandTitle: "Open full-screen chat",
    chatCloseTitle: "Close chat window",
    chatSheetError: "Sheet offline",
    chatConnecting: "Syncing…",
    chatInfoLead: "Answers synced live from Clinic FAQ Sheet",
    chatInfoHours: "Mon–Fri 9am–9pm · Sat 9am–5pm · Sun Closed",
    chatEmergencyPill: "Emergency: 999",
    welcomeTitle: "Welcome to KlinikVista",
    welcomeBodyFull:
      "Ask about service pricing, operating hours, branch locations, or medical checkup preparation. Every answer is grounded live in our clinic FAQ Sheet, and I can record your appointment request.",
    welcomeBodyWidget:
      "Ask about prices, operating hours, branches, or medical checkup prep…",
    quickPrompts: [
      "How much are doctor consultation and wound dressing?",
      "Is there a group discount for 3 people doing a basic medical checkup?",
      "What are the operating hours and clinic branches?",
      "I would like to book an appointment",
    ],
    inputPlaceholder: "Ask about prices, operating hours, or book an appointment…",
    composerDisclaimer:
      "Grounded live in official FAQ · No medical diagnosis or prescriptions · Emergency: call 999",
    emergencyHeading: "Emergency Alert",
    emergencyCallBtn: "Call 999 Now",
    draftProgress: (count) => `Booking draft (${count}/5):`,
    sourceLabel: "Official source",
    typingLabel: "Typing",
    networkError: "Connection lost. Please check your internet and try again.",
    serverError: "Server error. Please try again.",
    editBookingPrefix: "I want to update my appointment details: ",
  },
};
