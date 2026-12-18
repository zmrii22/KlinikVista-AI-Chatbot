/**
 * KlinikVista — Google Apps Script Bridge & Clinic Automations
 *
 * Paste into Extensions > Apps Script inside your copied Google Sheet.
 *
 * Script Properties (Project Settings > Script Properties):
 *   BRIDGE_TOKEN        (required) Long random secret matching SHEET_BRIDGE_TOKEN in Vercel
 *   STAFF_EMAIL         (optional) Receptionist/manager email for instant booking & daily digest alerts
 *   TELEGRAM_BOT_TOKEN  (optional) Telegram Bot API token for instant chat alerts
 *   TELEGRAM_CHAT_ID    (optional) Target Telegram chat/group ID
 *
 * Deployment:
 *   Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone)
 *
 * Automations:
 *   1. Instant booking notification (Email + optional Telegram) when a booking is saved
 *   2. FAQ Gap Tracker: automatically logs `not_found` questions to a `Cadangan FAQ` tab
 *   3. `onEdit` trigger: auto-timestamps Column H (`Masa Kemas Kini`) when staff updates Status
 *   4. Daily 8:30 AM clinic digest: run `installTriggers()` once in the Apps Script editor
 */

var FAQ_TAB = "FAQ";
var BOOKING_TAB = "Temu Janji";
var LOG_TAB = "Log";
var GAP_TAB = "Cadangan FAQ";
var TZ = "Asia/Kuala_Lumpur";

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

    var now = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd HH:mm:ss");
    var status = "Menunggu pengesahan";

    var safe = function (v) {
      var s = String(v || "").trim();
      return /^[=+\-@]/.test(s) ? "'" + s : s;
    };

    // Masa Masuk | Nama | Telefon | Cawangan | Servis | Tarikh Pilihan | Status
    sheet.appendRow([
      now,
      safe(p.name),
      "'" + safe(p.phone),
      safe(p.branch),
      safe(p.service),
      safe(p.date),
      status,
    ]);

    var rowNum = sheet.getLastRow();
    var result = { ok: true, row: rowNum, savedAt: now, status: status };
    if (idemKey) cache.put(idemKey, JSON.stringify(result), 600);

    // Best-effort instant staff notification (never breaks booking response)
    try {
      notifyStaffNewBooking({
        row: rowNum,
        savedAt: now,
        name: String(p.name || ""),
        phone: String(p.phone || ""),
        branch: String(p.branch || ""),
        service: String(p.service || ""),
        date: String(p.date || ""),
      });
    } catch (_) {}

    return jsonOut(result);
  } finally {
    lock.releaseLock();
  }
}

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

  // FAQ Gap Flagging: automatically record unanswered questions into `Cadangan FAQ`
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
/* AUTOMATION 1: Instant Staff Notification (Email + optional Telegram)       */
/* ========================================================================== */

function notifyStaffNewBooking(b) {
  var props = PropertiesService.getScriptProperties();
  var email = props.getProperty("STAFF_EMAIL");
  var tgToken = props.getProperty("TELEGRAM_BOT_TOKEN");
  var tgChat = props.getProperty("TELEGRAM_CHAT_ID");

  var text =
    "Permintaan Temu Janji Baharu (KlinikVista)\n" +
    "----------------------------------------\n" +
    "Baris Sheet: #" + b.row + "\n" +
    "Nama: " + b.name + "\n" +
    "Telefon: " + b.phone + "\n" +
    "Cawangan: " + b.branch + "\n" +
    "Servis: " + b.service + "\n" +
    "Tarikh Pilihan: " + b.date + "\n" +
    "Masa Masuk: " + b.savedAt + "\n\n" +
    "Sila hubungi pesakit untuk pengesahan dan kemas kini Status di tab Temu Janji.";

  if (email) {
    MailApp.sendEmail({
      to: email,
      subject: "[KlinikVista] Temu Janji Baharu — " + b.name + " (" + b.branch + ")",
      body: text,
    });
  }

  if (tgToken && tgChat) {
    UrlFetchApp.fetch("https://api.telegram.org/bot" + tgToken + "/sendMessage", {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ chat_id: tgChat, text: text }),
      muteHttpExceptions: true,
    });
  }
}

/* ========================================================================== */
/* AUTOMATION 2: Auto-Timestamp & Highlight on Staff Status Update (`onEdit`) */
/* ========================================================================== */

function onEdit(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  if (sheet.getName() !== BOOKING_TAB) return;
  if (e.range.getRow() < 2 || e.range.getColumn() !== 7) return; // Column G = Status

  var val = String(e.value || "").trim().toLowerCase();
  if (!val) return;

  // Ensure Column H header exists
  if (!sheet.getRange(1, 8).getValue()) {
    sheet.getRange(1, 8).setValue("Masa Kemas Kini").setFontWeight("bold");
  }

  var now = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd HH:mm:ss");
  sheet.getRange(e.range.getRow(), 8).setValue(now);

  if (val.indexOf("sah") !== -1 || val.indexOf("confirm") !== -1) {
    e.range.setBackground("#DCFCE7").setFontColor("#166534");
  } else if (val.indexOf("batal") !== -1 || val.indexOf("cancel") !== -1) {
    e.range.setBackground("#FEE2E2").setFontColor("#991B1B");
  } else if (val.indexOf("selesai") !== -1 || val.indexOf("done") !== -1) {
    e.range.setBackground("#E2E8F0").setFontColor("#334155");
  }
}

/* ========================================================================== */
/* AUTOMATION 3: Daily Morning Clinic Digest (8:30 AM MYT Time Trigger)       */
/* ========================================================================== */

function sendDailyDigest() {
  var email = PropertiesService.getScriptProperties().getProperty("STAFF_EMAIL");
  if (!email) return;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var today = Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd");

  var bookingSheet = ss.getSheetByName(BOOKING_TAB);
  var todayRows = [];
  var pendingRows = [];
  if (bookingSheet && bookingSheet.getLastRow() > 1) {
    var data = bookingSheet.getRange(2, 1, bookingSheet.getLastRow() - 1, 7).getDisplayValues();
    data.forEach(function (r) {
      if (r[5] === today) todayRows.push("- " + r[1] + " (" + r[2] + ") | " + r[3] + " | " + r[4] + " [" + r[6] + "]");
      if (String(r[6]).toLowerCase().indexOf("menunggu") !== -1) {
        pendingRows.push("- " + r[5] + " | " + r[1] + " (" + r[2] + ") | " + r[3] + " | " + r[4]);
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
    "\n\n2. MENUNGGU PENGESAHAN STAF (" + pendingRows.length + ")\n" +
    (pendingRows.length ? pendingRows.join("\n") : "- Semua permintaan telah disahkan.") +
    "\n\n3. SOALAN PESAKIT TIADA DALAM FAQ (" + gaps.length + ")\n" +
    (gaps.length ? gaps.join("\n") : "- Tiada jurang FAQ baharu.") +
    "\n\nBuka Google Sheet: " + ss.getUrl();

  MailApp.sendEmail({
    to: email,
    subject: "[KlinikVista] Ringkasan Pagi — " + today + " (" + pendingRows.length + " menunggu)",
    body: body,
  });
}

/**
 * Run this ONCE manually inside the Apps Script editor (Select `installTriggers` > Run)
 * to activate the daily 8:00-9:00 AM digest trigger without creating duplicates.
 */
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
