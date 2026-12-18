/**
 * KlinikVista — Google Apps Script Bridge, Live Sheet KPI Dashboard & Automations
 *
 * Paste into Extensions > Apps Script inside your copied Google Sheet.
 *
 * Script Properties (Project Settings > Script Properties):
 *   BRIDGE_TOKEN        (required) Secret matching SHEET_BRIDGE_TOKEN in Vercel
 *   STAFF_EMAIL         (optional) Comma-separated staff/manager emails
 *   APP_URL             (optional) Live web app URL (defaults to https://klinik-vista-ai-chatbot.vercel.app)
 *   TELEGRAM_BOT_TOKEN  (optional) Telegram Bot token
 *   TELEGRAM_CHAT_ID    (optional) Telegram chat/group ID
 *
 * First-time setup after pasting:
 *   1. Run `setupAnalyticsDashboard` once to create the live formula `Dashboard` KPI tab.
 *   2. Deploy > Manage deployments > Edit > New version (keeps the exact same Web App URL).
 */

var FAQ_TAB = "FAQ";
var BOOKING_TAB = "Temu Janji";
var LOG_TAB = "Log";
var GAP_TAB = "Cadangan FAQ";
var DASH_TAB = "Dashboard";
var TZ = "Asia/Kuala_Lumpur";
var DEFAULT_APP_URL = "https://klinik-vista-ai-chatbot.vercel.app";

/** Custom menu inside Google Sheets for 1-click staff actions & live KPI dashboard */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("KlinikVista")
    .addItem("Bina / Kemas Kini Tab Dashboard KPI", "setupAnalyticsDashboard")
    .addSeparator()
    .addItem("Sahkan Semua Temu Janji Menunggu", "menuBulkConfirmPending")
    .addItem("Hantar Ringkasan Pagi Sekarang", "sendDailyDigest")
    .addItem("Uji E-mel Staf & Pesakit", "testEmailNotifications")
    .addItem("Aktifkan Jadual Automatik 8:30 PG", "installTriggers")
    .addToUi();
}

function menuBulkConfirmPending() {
  var res = bulkConfirmPending();
  SpreadsheetApp.getUi().alert("Selesai: " + res.updated + " temu janji menunggu telah disahkan.");
}

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    var expected = PropertiesService.getScriptProperties().getProperty("BRIDGE_TOKEN");

    if (!expected || payload.token !== expected) {
      return jsonOut({ ok: false, error: "unauthorized" });
    }

    switch (payload.action) {
      case "faq":
        return handleFaq();
      case "booking":
        return handleBooking(payload);
      case "request_change":
        return handleRequestChange(payload);
      case "log":
        return handleLog(payload);
      case "feedback":
        return handleFeedback(payload);
      default:
        return jsonOut({ ok: false, error: "unknown_action" });
    }
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doGet() {
  return jsonOut({ ok: true, service: "KlinikVista Sheet Bridge" });
}

function handleFaq() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(FAQ_TAB);
  if (!sheet) return jsonOut({ ok: false, error: "missing_faq_tab" });
  var rows = sheet.getDataRange().getDisplayValues();
  return jsonOut({ ok: true, rows: rows });
}

function generateRefCode() {
  var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var out = "KV-";
  for (var i = 0; i < 6; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

function ensureBookingExtraHeaders(sheet) {
  var h1 = sheet.getRange(1, 8);
  var i1 = sheet.getRange(1, 9);
  var headerBg = sheet.getRange(1, 7).getBackground() || "#1E564D";
  var headerFg = sheet.getRange(1, 7).getFontColor() || "#FFFFFF";
  if (String(h1.getValue()).trim() !== "Kod Rujukan") {
    h1.setValue("Kod Rujukan").setFontWeight("bold").setBackground(headerBg).setFontColor(headerFg);
  }
  if (String(i1.getValue()).trim() !== "Masa Kemas Kini") {
    i1.setValue("Masa Kemas Kini").setFontWeight("bold").setBackground(headerBg).setFontColor(headerFg);
  }
}

function handleBooking(p) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var cache = CacheService.getScriptCache();
    var idemKey = p.idempotencyKey ? "bk_" + String(p.idempotencyKey) : "";
    if (idemKey) {
      var existing = cache.get(idemKey);
      if (existing) return jsonOut(JSON.parse(existing));
    }

    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(BOOKING_TAB);
    if (!sheet) return jsonOut({ ok: false, error: "missing_booking_tab" });
    ensureBookingExtraHeaders(sheet);

    var now = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd HH:mm:ss");
    var status = "Menunggu pengesahan";
    var refCode = generateRefCode();

    var safe = function (v) {
      var s = String(v || "").trim();
      return /^[=+\-@]/.test(s) ? "'" + s : s;
    };

    // Columns A-G match assessment schema; H = Kod Rujukan, I = Masa Kemas Kini
    sheet.appendRow([
      now,
      safe(p.name),
      "'" + safe(p.phone),
      safe(p.branch),
      safe(p.service),
      safe(p.date),
      status,
      refCode,
      now,
    ]);

    var rowNum = sheet.getLastRow();
    var bookingInfo = {
      row: rowNum,
      refCode: refCode,
      savedAt: now,
      name: String(p.name || ""),
      phone: String(p.phone || ""),
      branch: String(p.branch || ""),
      service: String(p.service || ""),
      date: String(p.date || ""),
      patientEmail: String(p.patientEmail || "").trim(),
      prepNoteText: String(p.prepNoteText || "").trim(),
    };

    var staffEmailSent = false;
    var patientEmailSent = false;
    var emailWarnings = [];

    try {
      staffEmailSent = notifyStaffNewBooking(bookingInfo);
    } catch (e1) {
      var msg1 = "staff_email: " + String(e1 && e1.message ? e1.message : e1);
      Logger.log(msg1);
      emailWarnings.push(msg1);
    }

    if (bookingInfo.patientEmail) {
      try {
        patientEmailSent = notifyPatientReceipt(bookingInfo);
      } catch (e2) {
        var msg2 = "patient_email: " + String(e2 && e2.message ? e2.message : e2);
        Logger.log(msg2);
        emailWarnings.push(msg2);
      }
    }

    var result = {
      ok: true,
      row: rowNum,
      savedAt: now,
      status: status,
      refCode: refCode,
      staffEmailSent: staffEmailSent,
      patientEmailSent: patientEmailSent,
      emailWarning: emailWarnings.length ? emailWarnings.join(" | ") : "",
    };
    if (idemKey) cache.put(idemKey, JSON.stringify(result), 600);

    return jsonOut(result);
  } finally {
    lock.releaseLock();
  }
}

/* ========================================================================== */
/* SECURE STAFF-VERIFIED CANCEL / RESCHEDULE (Requires Phone + Kod Rujukan)   */
/* ========================================================================== */

function normPhoneDigits(v) {
  var d = String(v || "").replace(/\D/g, "");
  if (d.indexOf("60") === 0) d = "0" + d.slice(2);
  return d;
}

function handleRequestChange(p) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var targetPhone = normPhoneDigits(p.phone);
    var targetRef = String(p.refCode || "").trim().toUpperCase();
    var op = String(p.op || "");
    var newDate = String(p.newDate || "").trim();
    var feeRm = Number(p.feeRm || 0);

    if (targetPhone.length < 9 || !targetRef) {
      return jsonOut({ ok: false, error: "Sila masukkan nombor telefon dan Kod Rujukan yang sah." });
    }

    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(BOOKING_TAB);
    if (!sheet || sheet.getLastRow() < 2) {
      return jsonOut({ ok: false, error: "Rekod temu janji tidak dijumpai." });
    }
    ensureBookingExtraHeaders(sheet);

    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getDisplayValues();
    var matchIdx = -1;
    for (var i = 0; i < rows.length; i++) {
      if (normPhoneDigits(rows[i][2]) === targetPhone && String(rows[i][7] || "").trim().toUpperCase() === targetRef) {
        matchIdx = i;
        break;
      }
    }

    if (matchIdx === -1) {
      return jsonOut({ ok: false, error: "Tiada padanan ditemui bagi gabungan Nombor Telefon & Kod Rujukan tersebut." });
    }

    var rowNum = matchIdx + 2;
    var r = rows[matchIdx];
    var currentDate = r[5] || "";
    var feeText = feeRm > 0 ? " (Caj RM20 <24j)" : "";

    var nextStatus =
      op === "reschedule" && newDate
        ? "Mohon tukar ke " + newDate + feeText + " — semakan staf"
        : "Mohon batal" + feeText + " — semakan staf";

    sheet.getRange(rowNum, 7).setValue(nextStatus);
    stampAndStyleStatus(sheet, rowNum, nextStatus);

    try {
      notifyStaffChangeRequest({
        row: rowNum,
        refCode: targetRef,
        name: r[1],
        phone: r[2],
        branch: r[3],
        service: r[4],
        currentDate: currentDate,
        op: op,
        newDate: newDate,
        feeRm: feeRm,
        nextStatus: nextStatus,
      });
    } catch (_) {}

    return jsonOut({
      ok: true,
      row: rowNum,
      refCode: targetRef,
      currentDate: currentDate,
      status: nextStatus,
    });
  } finally {
    lock.releaseLock();
  }
}

/* ========================================================================== */
/* LIVE EXECUTIVE KPI DASHBOARD TAB INSIDE GOOGLE SHEETS (`Dashboard`)        */
/* ========================================================================== */

function setupAnalyticsDashboard() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  // Ensure supporting tabs exist so formulas never show #REF!
  if (!ss.getSheetByName(LOG_TAB)) {
    var l = ss.insertSheet(LOG_TAB);
    l.appendRow(["Masa", "Sesi", "Laluan", "Jenis", "Model / Rule", "Latensi (ms)", "Sumber FAQ", "Soalan"]);
    l.getRange(1, 1, 1, 8).setFontWeight("bold");
  }
  if (!ss.getSheetByName(GAP_TAB)) {
    var g = ss.insertSheet(GAP_TAB);
    g.appendRow(["Masa", "Soalan Pesakit (Tiada dalam FAQ)", "Sesi", "Status"]);
    g.getRange(1, 1, 1, 4).setFontWeight("bold");
  }

  var dash = ss.getSheetByName(DASH_TAB);
  if (!dash) {
    dash = ss.insertSheet(DASH_TAB, 0);
  } else {
    dash.clear();
  }

  dash.setColumnWidth(1, 28);
  dash.setColumnWidth(2, 260);
  dash.setColumnWidth(3, 140);
  dash.setColumnWidth(4, 36);
  dash.setColumnWidth(5, 260);
  dash.setColumnWidth(6, 140);

  // Title banner
  dash.getRange("B2:F2").merge()
    .setValue("KLINIKVISTA — PAPAN PEMUKA ANALITIK & KPI LANGSUNG")
    .setBackground("#0F766E").setFontColor("#FFFFFF").setFontWeight("bold").setFontSize(14)
    .setVerticalAlignment("middle");
  dash.setRowHeight(2, 38);

  dash.getRange("B3:F3").merge()
    .setValue("Semua angka dikira secara langsung daripada tab Temu Janji, Log, dan Cadangan FAQ (auto-kemas kini).")
    .setBackground("#F0FDFA").setFontColor("#0F766E").setFontSize(10);

  // Section 1: Ringkasan Temu Janji (Left) & Prestasi AI (Right)
  dash.getRange("B5:C5").merge().setValue("1. RINGKASAN TEMU JANJI").setBackground("#1E293B").setFontColor("#FFFFFF").setFontWeight("bold");
  dash.getRange("E5:F5").merge().setValue("2. PRESTASI & KESELAMATAN AI").setBackground("#1E293B").setFontColor("#FFFFFF").setFontWeight("bold");

  var bookingMetrics = [
    ["Jumlah Permintaan Temu Janji", '=COUNTA(\'Temu Janji\'!B2:B)'],
    ["Menunggu Pengesahan Staf", '=COUNTIF(\'Temu Janji\'!G2:G, "*Menunggu*")'],
    ["Disahkan (Confirmed)", '=COUNTIF(\'Temu Janji\'!G2:G, "Disahkan")'],
    ["Mohon Batal / Tukar (Semakan Staf)", '=COUNTIF(\'Temu Janji\'!G2:G, "*Mohon*")'],
    ["Selesai (Completed)", '=COUNTIF(\'Temu Janji\'!G2:G, "*Selesai*")'],
    ["Dibatalkan", '=COUNTIF(\'Temu Janji\'!G2:G, "Dibatalkan*")'],
    [
      "Anggaran Hasil (Disahkan / Selesai)",
      '=COUNTIFS(\'Temu Janji\'!E2:E,"Konsultasi doktor",\'Temu Janji\'!G2:G,"Disahkan")*40' +
        '+COUNTIFS(\'Temu Janji\'!E2:E,"Konsultasi doktor",\'Temu Janji\'!G2:G,"Selesai")*40' +
        '+COUNTIFS(\'Temu Janji\'!E2:E,"Medical checkup asas",\'Temu Janji\'!G2:G,"Disahkan")*150' +
        '+COUNTIFS(\'Temu Janji\'!E2:E,"Medical checkup asas",\'Temu Janji\'!G2:G,"Selesai")*150' +
        '+COUNTIFS(\'Temu Janji\'!E2:E,"Ujian darah gula dan kolesterol",\'Temu Janji\'!G2:G,"Disahkan")*60' +
        '+COUNTIFS(\'Temu Janji\'!E2:E,"Ujian darah gula dan kolesterol",\'Temu Janji\'!G2:G,"Selesai")*60' +
        '+COUNTIFS(\'Temu Janji\'!E2:E,"Vaksin influenza",\'Temu Janji\'!G2:G,"Disahkan")*90' +
        '+COUNTIFS(\'Temu Janji\'!E2:E,"Vaksin influenza",\'Temu Janji\'!G2:G,"Selesai")*90' +
        '+COUNTIFS(\'Temu Janji\'!E2:E,"Cuci luka",\'Temu Janji\'!G2:G,"Disahkan")*75' +
        '+COUNTIFS(\'Temu Janji\'!E2:E,"Cuci luka",\'Temu Janji\'!G2:G,"Selesai")*75',
    ],
  ];

  var aiMetrics = [
    ["Jumlah Soalan Dijawab", '=COUNTIF(Log!C2:C, "<>feedback")'],
    ["Purata Latensi AI (ms)", '=IFERROR(ROUND(AVERAGEIFS(Log!F2:F, Log!C2:C, "ai", Log!F2:F, ">0"), 0), 0)'],
    ["Sekatan Kecemasan 999 (Lapisan-1)", '=COUNTIF(Log!D2:D, "emergency")'],
    ["Sekatan Nasihat Ubat / Diagnosis", '=COUNTIF(Log!D2:D, "medical_refusal")'],
    ["Soalan Tiada dalam FAQ (Jurang)", '=COUNTA(\'Cadangan FAQ\'!B2:B)'],
    ["Kepuasan Pesakit (👍 %)", '=IFERROR(TEXT(COUNTIF(Log!D2:D, "FEEDBACK_UP") / (COUNTIF(Log!D2:D, "FEEDBACK_UP") + COUNTIF(Log!D2:D, "FEEDBACK_DOWN")), "0%"), "Belum ada undian")'],
    ["Jumlah Undian Maklum Balas", '=COUNTIF(Log!C2:C, "feedback")'],
  ];

  dash.getRange(6, 2, bookingMetrics.length, 2).setValues(bookingMetrics);
  dash.getRange(6, 5, aiMetrics.length, 2).setValues(aiMetrics);
  dash.getRange("C12").setNumberFormat('"RM "#,##0');

  // Section 3: Pecahan Cawangan (Left) & Pecahan Servis (Right)
  dash.getRange("B14:C14").merge().setValue("3. TEMPAHAN MENGIKUT CAWANGAN").setBackground("#0F766E").setFontColor("#FFFFFF").setFontWeight("bold");
  dash.getRange("E14:F14").merge().setValue("4. TEMPAHAN MENGIKUT SERVIS").setBackground("#0F766E").setFontColor("#FFFFFF").setFontWeight("bold");

  var branchMetrics = [
    ["Shah Alam", '=COUNTIF(\'Temu Janji\'!D2:D, "Shah Alam")'],
    ["Klang", '=COUNTIF(\'Temu Janji\'!D2:D, "Klang")'],
    ["Kuching / Lain-lain", '=MAX(0, COUNTA(\'Temu Janji\'!D2:D) - C15 - C16)'],
  ];

  var serviceMetrics = [
    ["Konsultasi doktor", '=COUNTIF(\'Temu Janji\'!E2:E, "Konsultasi doktor")'],
    ["Medical checkup asas", '=COUNTIF(\'Temu Janji\'!E2:E, "Medical checkup asas")'],
    ["Ujian darah gula dan kolesterol", '=COUNTIF(\'Temu Janji\'!E2:E, "Ujian darah gula dan kolesterol")'],
    ["Vaksin influenza", '=COUNTIF(\'Temu Janji\'!E2:E, "Vaksin influenza")'],
    ["Cuci luka", '=COUNTIF(\'Temu Janji\'!E2:E, "Cuci luka")'],
  ];

  dash.getRange(15, 2, branchMetrics.length, 2).setValues(branchMetrics);
  dash.getRange(15, 5, serviceMetrics.length, 2).setValues(serviceMetrics);

  // Clean styling & borders
  var valueRanges = ["C6:C12", "F6:F12", "C15:C17", "F15:F19"];
  valueRanges.forEach(function (a1) {
    dash.getRange(a1).setFontWeight("bold").setHorizontalAlignment("right").setBackground("#F8FAFC");
  });
  ["B5:C12", "E5:F12", "B14:C17", "E14:F19"].forEach(function (a1) {
    dash.getRange(a1).setBorder(true, true, true, true, true, true, "#CBD5E1", SpreadsheetApp.BorderStyle.SOLID);
  });
  dash.getRange("B6:B12").setBackground("#FFFFFF");
  dash.getRange("E6:E12").setBackground("#FFFFFF");
  dash.getRange("B15:B17").setBackground("#FFFFFF");
  dash.getRange("E15:E19").setBackground("#FFFFFF");
  dash.getRange("B12:C12").setBackground("#ECFDF5").setFontColor("#065F46");

  // Auto-generate Pie Chart (Branches) & Bar Chart (Services) cleanly
  dash.getCharts().forEach(function (ch) {
    dash.removeChart(ch);
  });

  var branchChart = dash
    .newChart()
    .setChartType(Charts.ChartType.PIE)
    .addRange(dash.getRange("B15:C17"))
    .setPosition(21, 2, 0, 0)
    .setOption("title", "Tempahan Mengikut Cawangan")
    .setOption("pieHole", 0.42)
    .setOption("colors", ["#0F766E", "#14B8A6", "#94A3B8"])
    .setOption("width", 400)
    .setOption("height", 260)
    .build();
  dash.insertChart(branchChart);

  var serviceChart = dash
    .newChart()
    .setChartType(Charts.ChartType.BAR)
    .addRange(dash.getRange("E15:F19"))
    .setPosition(21, 5, 0, 0)
    .setOption("title", "Tempahan Mengikut Servis")
    .setOption("legend", { position: "none" })
    .setOption("colors", ["#0F766E"])
    .setOption("width", 420)
    .setOption("height", 260)
    .build();
  dash.insertChart(serviceChart);

  // Add clean Status dropdown validation on Temu Janji Column G (G2:G500)
  var bookingSheet = ss.getSheetByName(BOOKING_TAB);
  if (bookingSheet) {
    ensureBookingExtraHeaders(bookingSheet);
    var rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(["Menunggu pengesahan", "Disahkan", "Selesai", "Dibatalkan"], true)
      .setAllowInvalid(true)
      .build();
    bookingSheet.getRange("G2:G500").setDataValidation(rule);
  }
}

/* ========================================================================== */
/* STAFF BULK CONFIRM + AUTO-TIMESTAMP                                        */
/* ========================================================================== */

function bulkConfirmPending() {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(BOOKING_TAB);
    if (!sheet || sheet.getLastRow() < 2) return { updated: 0 };
    ensureBookingExtraHeaders(sheet);

    var lastRow = sheet.getLastRow();
    var statuses = sheet.getRange(2, 7, lastRow - 1, 1).getDisplayValues();
    var updated = 0;

    for (var i = 0; i < statuses.length; i++) {
      var s = String(statuses[i][0] || "").toLowerCase();
      if (s.indexOf("menunggu") !== -1) {
        var r = i + 2;
        sheet.getRange(r, 7).setValue("Disahkan");
        stampAndStyleStatus(sheet, r, "Disahkan");
        updated++;
      }
    }
    return { updated: updated };
  } finally {
    lock.releaseLock();
  }
}

function stampAndStyleStatus(sheet, row, status) {
  ensureBookingExtraHeaders(sheet);
  var now = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd HH:mm:ss");
  sheet.getRange(row, 9).setValue(now);

  var cell = sheet.getRange(row, 7);
  var val = String(status || "").toLowerCase();
  if (val.indexOf("sah") !== -1 && val.indexOf("menunggu") === -1) {
    cell.setBackground("#DCFCE7").setFontColor("#166534");
  } else if (val.indexOf("batal") !== -1 || val.indexOf("mohon") !== -1) {
    cell.setBackground("#FEE2E2").setFontColor("#991B1B");
  } else if (val.indexOf("selesai") !== -1) {
    cell.setBackground("#E2E8F0").setFontColor("#334155");
  } else {
    cell.setBackground("#FEF9C3").setFontColor("#854D0E");
  }
}

/* ========================================================================== */
/* LOGS, FEEDBACK & FAQ GAP TRACKER                                           */
/* ========================================================================== */

function handleLog(p) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(LOG_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(LOG_TAB);
    sheet.appendRow(["Masa", "Sesi", "Laluan", "Jenis", "Model / Rule", "Latensi (ms)", "Sumber FAQ", "Soalan"]);
    sheet.getRange(1, 1, 1, 8).setFontWeight("bold");
  }
  var now = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd HH:mm:ss");
  var question = String(p.question || "").slice(0, 140);
  sheet.appendRow([
    now,
    String(p.session || ""),
    String(p.route || ""),
    String(p.kind || ""),
    String(p.model || ""),
    Number(p.latencyMs || 0),
    String(p.sources || ""),
    question,
  ]);

  if (String(p.kind || "") === "not_found" && question) {
    var gapSheet = ss.getSheetByName(GAP_TAB);
    if (!gapSheet) {
      gapSheet = ss.insertSheet(GAP_TAB);
      gapSheet.appendRow(["Masa", "Soalan Pesakit (Tiada dalam FAQ)", "Sesi", "Status"]);
      gapSheet.getRange(1, 1, 1, 4).setFontWeight("bold");
    }
    gapSheet.appendRow([now, question, String(p.session || ""), "Perlu semakan"]);
  }

  return jsonOut({ ok: true });
}

function handleFeedback(p) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(LOG_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(LOG_TAB);
    sheet.appendRow(["Masa", "Sesi", "Laluan", "Jenis", "Model / Rule", "Latensi (ms)", "Sumber FAQ", "Soalan"]);
    sheet.getRange(1, 1, 1, 8).setFontWeight("bold");
  }
  var now = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd HH:mm:ss");
  var tag = String(p.rating) === "up" ? "FEEDBACK_UP" : "FEEDBACK_DOWN";
  sheet.appendRow([
    now,
    String(p.session || ""),
    "feedback",
    tag,
    String(p.model || "-"),
    0,
    "",
    String(p.snippet || "").slice(0, 140),
  ]);
  return jsonOut({ ok: true });
}

/* ========================================================================== */
/* BRANDED CLINICAL HTML EMAILS (Booking + Change Request)                    */
/* ========================================================================== */

function escHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function clinicEmailFooterHtml() {
  return (
    '    <div style="background:#F8FAFC;border-top:1px solid #E2E8F0;padding:18px 26px;font-size:12px;color:#64748B;line-height:1.6;">' +
    '      <strong style="color:#0F766E;">Visi KlinikVista:</strong> Menjadi rangkaian klinik komuniti pilihan utama dengan perkhidmatan kesihatan digital yang pantas, selamat dan telus.<br/>' +
    '      <strong style="color:#0F766E;">Misi KlinikVista:</strong> Memberikan rawatan berkualiti tinggi dan mudah diakses untuk setiap keluarga di Shah Alam &amp; Klang.<br/>' +
    '      <div style="margin-top:8px;color:#94A3B8;">Waktu Operasi: Isn–Jum 9:00 PG – 9:00 MLM · Sab 9:00 PG – 5:00 PTG · Ahad &amp; Cuti Umum Tutup · <span style="color:#DC2626;font-weight:600;">Kecemasan: 999</span></div>' +
    '    </div>'
  );
}

function cleanEmailList(raw) {
  return String(raw || "")
    .replace(/;/g, ",")
    .split(",")
    .map(function (s) {
      return s.trim();
    })
    .filter(function (s) {
      return s.indexOf("@") !== -1;
    })
    .join(",");
}

function notifyStaffNewBooking(b) {
  var props = PropertiesService.getScriptProperties();
  var email = cleanEmailList(props.getProperty("STAFF_EMAIL"));
  var tgToken = props.getProperty("TELEGRAM_BOT_TOKEN");
  var tgChat = props.getProperty("TELEGRAM_CHAT_ID");
  var appUrl = (props.getProperty("APP_URL") || DEFAULT_APP_URL).replace(/\/$/, "");
  var sheetUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();
  var changeUrl = appUrl + "/chat?ref=" + encodeURIComponent(b.refCode);

  var plainText =
    "KlinikVista — Permintaan Temu Janji Baharu\n" +
    "----------------------------------------\n" +
    "Kod Rujukan: " + b.refCode + "\n" +
    "Baris Sheet: #" + b.row + "\n" +
    "Nama: " + b.name + "\n" +
    "Telefon: " + b.phone + "\n" +
    "Cawangan: " + b.branch + "\n" +
    "Servis: " + b.service + "\n" +
    "Tarikh Pilihan: " + b.date + "\n" +
    "Masa Masuk: " + b.savedAt + "\n\n" +
    "Buka Google Sheet: " + sheetUrl + "\n" +
    "Mohon Tukar / Batal (guna Kod Rujukan): " + changeUrl;

  var htmlBody =
    '<div style="font-family:Segoe UI,Arial,sans-serif;background:#F8FAFC;padding:24px;color:#1E293B;">' +
    '  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 4px 16px rgba(15,118,110,0.08);">' +
    '    <div style="background:#0F766E;color:#FFFFFF;padding:22px 26px;">' +
    '      <div style="font-size:20px;font-weight:700;letter-spacing:-0.02em;">+ KlinikVista</div>' +
    '      <div style="font-size:13px;opacity:0.9;margin-top:3px;">Penjagaan Kesihatan Moden, Pantas &amp; Prihatin · Notifikasi Temu Janji Baharu</div>' +
    '    </div>' +
    '    <div style="padding:24px 26px;">' +
    '      <p style="margin:0 0 16px;font-size:14px;color:#475569;">Satu permintaan temu janji baharu telah direkodkan melalui Pembantu AI KlinikVista:</p>' +
    '      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px;">' +
    '        <tr><td style="padding:8px 0;color:#64748B;width:130px;border-bottom:1px solid #F1F5F9;">Kod Rujukan</td><td style="padding:8px 0;font-family:monospace;font-weight:700;color:#0F766E;border-bottom:1px solid #F1F5F9;">' + escHtml(b.refCode) + '</td></tr>' +
    '        <tr><td style="padding:8px 0;color:#64748B;border-bottom:1px solid #F1F5F9;">Nama Pesakit</td><td style="padding:8px 0;font-weight:600;border-bottom:1px solid #F1F5F9;">' + escHtml(b.name) + '</td></tr>' +
    '        <tr><td style="padding:8px 0;color:#64748B;border-bottom:1px solid #F1F5F9;">No. Telefon</td><td style="padding:8px 0;font-weight:600;border-bottom:1px solid #F1F5F9;"><a href="tel:' + escHtml(b.phone) + '" style="color:#0F766E;text-decoration:none;">' + escHtml(b.phone) + '</a></td></tr>' +
    '        <tr><td style="padding:8px 0;color:#64748B;border-bottom:1px solid #F1F5F9;">Cawangan</td><td style="padding:8px 0;font-weight:600;border-bottom:1px solid #F1F5F9;">' + escHtml(b.branch) + '</td></tr>' +
    '        <tr><td style="padding:8px 0;color:#64748B;border-bottom:1px solid #F1F5F9;">Servis</td><td style="padding:8px 0;font-weight:600;border-bottom:1px solid #F1F5F9;">' + escHtml(b.service) + '</td></tr>' +
    '        <tr><td style="padding:8px 0;color:#64748B;border-bottom:1px solid #F1F5F9;">Tarikh Pilihan</td><td style="padding:8px 0;font-weight:700;color:#0F766E;border-bottom:1px solid #F1F5F9;">' + escHtml(b.date) + '</td></tr>' +
    '        <tr><td style="padding:8px 0;color:#64748B;">Rekod Sheet</td><td style="padding:8px 0;font-family:monospace;font-size:13px;">Temu Janji · Baris #' + b.row + ' (' + escHtml(b.savedAt) + ')</td></tr>' +
    '      </table>' +
    '      <div style="margin:20px 0 8px;">' +
    '        <a href="' + sheetUrl + '" style="display:inline-block;background:#0F766E;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:13.5px;padding:10px 18px;border-radius:999px;margin-right:8px;margin-bottom:8px;">Sahkan di Google Sheet</a>' +
    '        <a href="' + changeUrl + '" style="display:inline-block;background:#F0FDFA;color:#0F766E;border:1px solid #99F6E4;text-decoration:none;font-weight:600;font-size:13.5px;padding:9px 16px;border-radius:999px;margin-right:8px;margin-bottom:8px;">Tukar Tarikh / Batal</a>' +
    '        <a href="tel:' + escHtml(b.phone) + '" style="display:inline-block;background:#F1F5F9;color:#334155;text-decoration:none;font-weight:600;font-size:13.5px;padding:10px 16px;border-radius:999px;margin-bottom:8px;">Hubungi Pesakit</a>' +
    '      </div>' +
    '    </div>' +
    clinicEmailFooterHtml() +
    '  </div>' +
    '</div>';

  var sent = false;
  if (email) {
    MailApp.sendEmail({
      to: email,
      name: "KlinikVista",
      subject: "[KlinikVista] Temu Janji Baharu [" + b.refCode + "] — " + b.name + " (" + b.branch + ")",
      body: plainText,
      htmlBody: htmlBody,
    });
    sent = true;
  }

  if (tgToken && tgChat) {
    UrlFetchApp.fetch("https://api.telegram.org/bot" + tgToken + "/sendMessage", {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ chat_id: tgChat, text: plainText }),
      muteHttpExceptions: true,
    });
  }
  return sent;
}

/** Sends a branded receipt email to the patient when they provide an optional email address */
function notifyPatientReceipt(b) {
  var props = PropertiesService.getScriptProperties();
  var appUrl = (props.getProperty("APP_URL") || DEFAULT_APP_URL).replace(/\/$/, "");
  var changeUrl = appUrl + "/chat?ref=" + encodeURIComponent(b.refCode);

  var prepHtml = b.prepNoteText
    ? '<div style="margin:14px 0;padding:12px 14px;border-radius:10px;background:#FFFBEB;border:1px solid #FDE68A;font-size:13px;color:#78350F;">' +
      '<strong>Persediaan Medical Checkup (FAQ #12):</strong> ' + escHtml(b.prepNoteText) +
      '</div>'
    : "";

  var plain =
    "Terima kasih, " + b.name + "!\n\n" +
    "Permintaan temu janji anda di KlinikVista telah direkodkan:\n" +
    "Kod Rujukan: " + b.refCode + "\n" +
    "Cawangan: " + b.branch + "\n" +
    "Servis: " + b.service + "\n" +
    "Tarikh Pilihan: " + b.date + "\n" +
    "Status: Menunggu pengesahan staf klinik\n\n" +
    (b.prepNoteText ? "Persediaan: " + b.prepNoteText + "\n\n" : "") +
    "Staf klinik akan menghubungi anda untuk pengesahan.\n" +
    "Mohon Tukar Tarikh / Batal: " + changeUrl;

  var html =
    '<div style="font-family:Segoe UI,Arial,sans-serif;background:#F8FAFC;padding:24px;color:#1E293B;">' +
    '  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 4px 16px rgba(15,118,110,0.08);">' +
    '    <div style="background:#0F766E;color:#FFFFFF;padding:22px 26px;">' +
    '      <div style="font-size:20px;font-weight:700;letter-spacing:-0.02em;">+ KlinikVista</div>' +
    '      <div style="font-size:13px;opacity:0.92;margin-top:3px;">Resit Permintaan Temu Janji Anda</div>' +
    '    </div>' +
    '    <div style="padding:24px 26px;">' +
    '      <p style="margin:0 0 12px;font-size:15px;">Salam sejahtera <strong>' + escHtml(b.name) + '</strong>,</p>' +
    '      <p style="margin:0 0 16px;font-size:14px;color:#475569;">Permintaan temu janji anda telah direkodkan. Staf klinik kami akan menghubungi anda tidak lama lagi untuk pengesahan muktamad.</p>' +
    '      <div style="background:#F0FDFA;border:1px solid #99F6E4;border-radius:12px;padding:12px 16px;margin-bottom:16px;">' +
    '        <div style="font-size:11.5px;color:#0F766E;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;">Kod Rujukan Anda</div>' +
    '        <div style="font-family:monospace;font-size:22px;font-weight:800;color:#0F766E;margin-top:2px;">' + escHtml(b.refCode) + '</div>' +
    '      </div>' +
    '      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">' +
    '        <tr><td style="padding:8px 0;color:#64748B;width:130px;border-bottom:1px solid #F1F5F9;">Cawangan</td><td style="padding:8px 0;font-weight:600;border-bottom:1px solid #F1F5F9;">' + escHtml(b.branch) + '</td></tr>' +
    '        <tr><td style="padding:8px 0;color:#64748B;border-bottom:1px solid #F1F5F9;">Servis</td><td style="padding:8px 0;font-weight:600;border-bottom:1px solid #F1F5F9;">' + escHtml(b.service) + '</td></tr>' +
    '        <tr><td style="padding:8px 0;color:#64748B;border-bottom:1px solid #F1F5F9;">Tarikh Pilihan</td><td style="padding:8px 0;font-weight:700;color:#0F766E;border-bottom:1px solid #F1F5F9;">' + escHtml(b.date) + '</td></tr>' +
    '        <tr><td style="padding:8px 0;color:#64748B;">Status</td><td style="padding:8px 0;font-weight:600;color:#B45309;">Menunggu pengesahan staf</td></tr>' +
    '      </table>' +
    prepHtml +
    '      <p style="margin:12px 0 16px;font-size:12.5px;color:#64748B;">Perlu tukar tarikh atau batal? Tiada caj jika dimaklumkan sekurang-kurangnya 24 jam sebelum temu janji (caj RM20 jika kurang 24 jam).</p>' +
    '      <div>' +
    '        <a href="' + changeUrl + '" style="display:inline-block;background:#0F766E;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:13.5px;padding:10px 18px;border-radius:999px;margin-right:8px;margin-bottom:8px;">Tukar Tarikh / Batal</a>' +
    '        <a href="' + appUrl + '" style="display:inline-block;background:#F1F5F9;color:#334155;text-decoration:none;font-weight:600;font-size:13.5px;padding:10px 16px;border-radius:999px;margin-bottom:8px;">Laman KlinikVista</a>' +
    '      </div>' +
    '    </div>' +
    clinicEmailFooterHtml() +
    '  </div>' +
    '</div>';

  var toEmail = cleanEmailList(b.patientEmail);
  if (!toEmail) return false;
  var staffReply = cleanEmailList(props.getProperty("STAFF_EMAIL")).split(",")[0] || "";
  var mailOpts = {
    to: toEmail,
    name: "KlinikVista",
    subject: "[KlinikVista] Resit Permintaan Temu Janji [" + b.refCode + "] — " + b.date,
    body: plain,
    htmlBody: html,
  };
  if (staffReply) mailOpts.replyTo = staffReply;
  MailApp.sendEmail(mailOpts);
  return true;
}

/** 1-click diagnostic test from Apps Script or Google Sheets menu (KlinikVista > Uji E-mel Staf & Pesakit) */
function testEmailNotifications() {
  var quota = MailApp.getRemainingDailyQuota();
  var staffEmail = cleanEmailList(PropertiesService.getScriptProperties().getProperty("STAFF_EMAIL"));
  var activeUser = "";
  try {
    activeUser = Session.getActiveUser().getEmail() || "";
  } catch (_) {}
  var target = staffEmail ? staffEmail.split(",")[0] : activeUser;
  if (!target) {
    throw new Error("Tiada STAFF_EMAIL ditetapkan di Project Settings > Script Properties.");
  }
  var sample = {
    row: 99,
    refCode: "KV-TEST01",
    savedAt: Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd HH:mm:ss"),
    name: "Ujian Pesakit KlinikVista",
    phone: "012-3456789",
    branch: "Shah Alam",
    service: "Medical checkup asas",
    date: Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd"),
    patientEmail: target,
    prepNoteText: "Perlu berpuasa 8 jam. Air kosong dibenarkan.",
  };
  var okStaff = notifyStaffNewBooking(sample);
  var okPatient = notifyPatientReceipt(sample);
  var summary =
    "Ujian E-mel Selesai!\n" +
    "Staf (" + (staffEmail || "tidak ditetapkan") + "): " + (okStaff ? "BERJAYA" : "TIDAK DIHANTAR") + "\n" +
    "Resit Pesakit (" + target + "): " + (okPatient ? "BERJAYA" : "GAGAL") + "\n" +
    "Baki kuota MailApp hari ini: " + quota;
  Logger.log(summary);
  try {
    SpreadsheetApp.getUi().alert(summary);
  } catch (_) {}
}

function notifyStaffChangeRequest(c) {
  var email = cleanEmailList(PropertiesService.getScriptProperties().getProperty("STAFF_EMAIL"));
  if (!email) return;
  var sheetUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();
  var actionLabel = c.op === "reschedule" ? "Mohon Tukar Tarikh ke " + c.newDate : "Mohon Pembatalan";
  var feeLabel = c.feeRm > 0 ? "RM20 (< 24 jam — FAQ #11)" : "Percuma (≥ 24 jam — FAQ #11)";

  var plain =
    "Permohonan Semakan Staf — " + actionLabel + "\n" +
    "Kod Rujukan: " + c.refCode + " (Baris #" + c.row + ")\n" +
    "Pesakit: " + c.name + " (" + c.phone + ")\n" +
    "Cawangan / Servis: " + c.branch + " · " + c.service + "\n" +
    "Tarikh Asal: " + c.currentDate + "\n" +
    "Status Caj: " + feeLabel + "\n" +
    "Google Sheet: " + sheetUrl;

  var html =
    '<div style="font-family:Segoe UI,Arial,sans-serif;background:#F8FAFC;padding:24px;color:#1E293B;">' +
    '  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #FECACA;">' +
    '    <div style="background:#B91C1C;color:#FFFFFF;padding:20px 26px;">' +
    '      <div style="font-size:18px;font-weight:700;">+ KlinikVista · Semakan Staf Diperlukan</div>' +
    '      <div style="font-size:13px;opacity:0.92;margin-top:3px;">' + escHtml(actionLabel) + ' (' + escHtml(c.refCode) + ')</div>' +
    '    </div>' +
    '    <div style="padding:22px 26px;font-size:14px;">' +
    '      <p style="margin:0 0 14px;color:#475569;">Pesakit telah menghantar permohonan menggunakan <strong>Nombor Telefon &amp; Kod Rujukan sah</strong>. Sila sahkan dan hubungi pesakit:</p>' +
    '      <p style="margin:4px 0;"><strong>Pesakit:</strong> ' + escHtml(c.name) + ' (<a href="tel:' + escHtml(c.phone) + '" style="color:#0F766E;">' + escHtml(c.phone) + '</a>)</p>' +
    '      <p style="margin:4px 0;"><strong>Cawangan &amp; Servis:</strong> ' + escHtml(c.branch) + ' · ' + escHtml(c.service) + '</p>' +
    '      <p style="margin:4px 0;"><strong>Tarikh Asal:</strong> ' + escHtml(c.currentDate) + '</p>' +
    '      <p style="margin:4px 0;"><strong>Status Baharu:</strong> ' + escHtml(c.nextStatus) + '</p>' +
    '      <p style="margin:4px 0 16px;"><strong>Anggaran Caj:</strong> ' + escHtml(feeLabel) + '</p>' +
    '      <a href="' + sheetUrl + '" style="display:inline-block;background:#0F766E;color:#FFFFFF;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:999px;">Semak di Google Sheet</a>' +
    '    </div>' +
    clinicEmailFooterHtml() +
    '  </div>' +
    '</div>';

  MailApp.sendEmail({
    to: email,
    name: "KlinikVista",
    subject: "[KlinikVista] Semakan Staf: " + actionLabel + " [" + c.refCode + "]",
    body: plain,
    htmlBody: html,
  });
}

function onEdit(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  if (sheet.getName() !== BOOKING_TAB) return;
  if (e.range.getRow() < 2 || e.range.getColumn() !== 7) return;
  var val = String(e.value || "").trim();
  if (!val) return;
  stampAndStyleStatus(sheet, e.range.getRow(), val);
}

function sendDailyDigest() {
  var email = cleanEmailList(PropertiesService.getScriptProperties().getProperty("STAFF_EMAIL"));
  if (!email) return;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var today = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd");

  var bookingSheet = ss.getSheetByName(BOOKING_TAB);
  var todayRows = [];
  var pendingRows = [];
  if (bookingSheet && bookingSheet.getLastRow() > 1) {
    var data = bookingSheet.getRange(2, 1, bookingSheet.getLastRow() - 1, 8).getDisplayValues();
    data.forEach(function (r) {
      if (r[5] === today) todayRows.push("- [" + (r[7] || "-") + "] " + r[1] + " (" + r[2] + ") | " + r[3] + " | " + r[4] + " [" + r[6] + "]");
      if (String(r[6]).toLowerCase().indexOf("menunggu") !== -1 || String(r[6]).toLowerCase().indexOf("mohon") !== -1) {
        pendingRows.push("- " + r[5] + " | [" + (r[7] || "-") + "] " + r[1] + " (" + r[2] + ") | " + r[6]);
      }
    });
  }

  var gapSheet = ss.getSheetByName(GAP_TAB);
  var gaps = [];
  if (gapSheet && gapSheet.getLastRow() > 1) {
    var gData = gapSheet.getRange(2, 1, gapSheet.getLastRow() - 1, 4).getDisplayValues();
    gData.slice(-10).forEach(function (r) {
      if (r[3] === "Perlu semakan") gaps.push("- " + r[1] + " (" + r[0] + ")");
    });
  }

  var body =
    "Ringkasan Pagi KlinikVista (" + today + ")\n" +
    "========================================\n\n" +
    "1. TEMU JANJI HARI INI (" + todayRows.length + ")\n" +
    (todayRows.length ? todayRows.join("\n") : "- Tiada temu janji untuk hari ini.") +
    "\n\n2. PERLU TINDAKAN / PENGESAHAN STAF (" + pendingRows.length + ")\n" +
    (pendingRows.length ? pendingRows.join("\n") : "- Semua permintaan telah disemak.") +
    "\n\n3. SOALAN PESAKIT TIADA DALAM FAQ (" + gaps.length + ")\n" +
    (gaps.length ? gaps.join("\n") : "- Tiada jurang FAQ baharu.") +
    "\n\nBuka Google Sheet (tab Dashboard & Temu Janji): " + ss.getUrl();

  MailApp.sendEmail({
    to: email,
    name: "KlinikVista",
    subject: "[KlinikVista] Ringkasan Pagi — " + today + " (" + pendingRows.length + " perlu tindakan)",
    body: body,
  });
}

function installTriggers() {
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function (t) {
    if (t.getHandlerFunction() === "sendDailyDigest") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("sendDailyDigest").timeBased().everyDays(1).atHour(8).nearMinute(30).create();
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
