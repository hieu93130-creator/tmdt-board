const STATE_SHEET = "_Data";
const VIEW_SHEET = "Công việc";
const CHUNK_SIZE = 45000;

function getSS() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getOrCreateSheet(ss, name) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  return sh;
}

function readState() {
  const ss = getSS();
  const sh = ss.getSheetByName(STATE_SHEET);
  if (!sh) return null;
  const lastRow = sh.getLastRow();
  if (lastRow < 1) return null;
  const vals = sh.getRange(1, 1, lastRow, 1).getValues();
  const raw = vals.map(r => r[0] || "").join("");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function writeState(state) {
  const ss = getSS();
  const sh = getOrCreateSheet(ss, STATE_SHEET);
  const raw = JSON.stringify(state);
  sh.clearContents();
  const rows = [];
  for (let i = 0; i < raw.length; i += CHUNK_SIZE) {
    rows.push([raw.slice(i, i + CHUNK_SIZE)]);
  }
  if (rows.length) {
    sh.getRange(1, 1, rows.length, 1).setValues(rows);
  }
  syncReadableSheet(ss, state);
}

function syncReadableSheet(ss, state) {
  const sh = getOrCreateSheet(ss, VIEW_SHEET);
  const statusMap = { todo: "Cần làm", doing: "Đang làm", done: "Hoàn thành" };
  const prioMap = { urgent: "Rất quan trọng", high: "Quan trọng", must: "Phải làm", chill: "Chill" };
  const fmtTs = ts => ts ? Utilities.formatDate(new Date(ts), "Asia/Ho_Chi_Minh", "HH:mm dd/MM/yyyy") : "";

  const header = [["Trạng thái", "Công việc", "Mức ưu tiên", "Người thực hiện", "Ngày giao", "Hạn deadline", "Nhận lúc", "Xong lúc"]];
  const tasks = Array.isArray(state.tasks) ? state.tasks : [];
  const rows = tasks.map(t => [
    statusMap[t.status] || t.status || "",
    t.title || "",
    prioMap[t.priority] || t.priority || "",
    Array.isArray(t.assignees) ? t.assignees.join(", ") : "",
    t.assignedDate || "",
    t.deadline || "",
    fmtTs(t.startedAt),
    fmtTs(t.doneAt)
  ]);

  sh.clearContents();
  const all = header.concat(rows);
  sh.getRange(1, 1, all.length, header[0].length).setValues(all);
  sh.getRange(1, 1, 1, header[0].length).setFontWeight("bold");
  sh.setFrozenRows(1);
}

/**
 * Tùy chọn: Bắn Push Notification phía server khi có thay đổi trạng thái việc.
 * Vào Apps Script → Project Settings → Script Properties → thêm:
 *   PUSH_WORKER_URL = https://tmdt-board-push.<ten-ban>.workers.dev
 *   PUSH_SECRET     = (mã bảo mật trùng với Worker, nếu có)
 */
function notifyPushWorkerIfChanged(prevState, nextState) {
  const props = PropertiesService.getScriptProperties();
  const workerUrl = (props.getProperty("PUSH_WORKER_URL") || "https://tmdt-board-push.teamluna-tmdt.workers.dev").trim().replace(/\/+$/, "");
  if (!workerUrl || !prevState || !Array.isArray(prevState.tasks)) return;

  const secret = (props.getProperty("PUSH_SECRET") || "").trim();
  const statusMap = { todo: "Cần làm", doing: "Đang làm", done: "Hoàn thành" };
  const prevMap = {};
  prevState.tasks.forEach(t => { prevMap[t.id] = t; });

  const nextTasks = Array.isArray(nextState.tasks) ? nextState.tasks : [];
  const latestEv = Array.isArray(nextState.events) && nextState.events[0] ? nextState.events[0] : null;
  const actor = latestEv && latestEv.actor ? latestEv.actor : "Đồng đội";

  nextTasks.forEach(nt => {
    const ot = prevMap[nt.id];
    let payload = null;
    if (!ot) {
      payload = {
        actor: actor,
        assignees: nt.assignees || [],
        title: "🆕 Bạn có công việc mới",
        body: actor + ' vừa giao "' + (nt.title || "") + '"',
        taskId: nt.id,
        tag: "tmdt-" + nt.id
      };
    } else if (ot.status !== nt.status) {
      const toLbl = statusMap[nt.status] || nt.status;
      payload = {
        actor: actor,
        assignees: nt.assignees || [],
        title: "📌 Trạng thái việc → " + toLbl,
        body: actor + ' vừa chuyển "' + (nt.title || "") + '" sang ' + toLbl,
        taskId: nt.id,
        tag: "tmdt-" + nt.id
      };
    }
    if (payload) {
      try {
        const headers = {};
        if (secret) headers["X-Push-Secret"] = secret;
        UrlFetchApp.fetch(workerUrl + "/notify", {
          method: "post",
          contentType: "application/json",
          headers: headers,
          payload: JSON.stringify(payload),
          muteHttpExceptions: true
        });
      } catch (e) {}
    }
  });
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  const state = readState();
  return jsonOut({ ok: true, data: state });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const body = e && e.postData && e.postData.contents ? e.postData.contents : "";
    const state = JSON.parse(body);
    if (!state || !Array.isArray(state.members)) {
      return jsonOut({ ok: false, error: "Invalid payload" });
    }
    const prevState = readState();
    writeState(state);
    notifyPushWorkerIfChanged(prevState, state);
    return jsonOut({ ok: true });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
