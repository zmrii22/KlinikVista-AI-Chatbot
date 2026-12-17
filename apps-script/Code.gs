/**
 * KlinikVista — Google Apps Script Bridge
 *
 * Paste this file into Extensions > Apps Script inside your copied Google Sheet.
 * Set a secret token in Project Settings > Script Properties:
 *   Key:   BRIDGE_TOKEN
 *   Value: any long random string (use the same value in Vercel / .env.local)
 *
 * Then click Deploy > New deployment > Web app:
 *   Execute as: Me
 *   Who has access: Anyone
 *
 * Copy the Web app URL into SHEET_BRIDGE_URL.
 */

var FAQ_TAB = "FAQ";
var BOOKING_TAB = "Temu Janji";
var LOG_TAB = "Log";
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
    // Prevent duplicate rows if the user double-clicks Confirm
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

    // Prevent spreadsheet formula injection (=, +, -, @ at start of cell)
    var safe = function (v) {
      var s = String(v || "").trim();
      return /^[=+\-@]/.test(s) ? "'" + s : s;
    };

    // Columns match the assessment Sheet:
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

    var result = {
      ok: true,
      row: sheet.getLastRow(),
      savedAt: now,
      status: status,
    };

    if (idemKey) cache.put(idemKey, JSON.stringify(result), 600);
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
  sheet.appendRow([
    now,
    String(p.session || ""),
    String(p.route || ""),
    String(p.kind || ""),
    String(p.model || ""),
    Number(p.latencyMs || 0),
    String(p.sources || ""),
    String(p.question || "").slice(0, 140),
  ]);
  return jsonOut({ ok: true });
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
