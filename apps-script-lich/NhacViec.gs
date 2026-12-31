// Nhắc việc qua Google Calendar: chép việc đang mở, bắt đầu từ hôm nay trở đi, sang một lịch riêng để Calendar báo trên điện thoại.
// Dự án Apps Script RIÊNG, không chung với apps-script/. Chỉ đọc Firestore. Quyền calendar.app.created chỉ cho đụng vào
// lịch do script này tạo, không thấy lịch cá nhân. Một chiều: app là gốc, sửa giờ trong Calendar sẽ bị đưa về như trong app.
//
// Chạy batNhacViec một lần. Tắt bằng tatNhacViec.

var MA_DU_AN = 'life-dashboard-b53e1', DIA_CHI_APP = 'https://life-dashboard-b53e1.web.app';
var TEN_LICH = 'Việc (Dashboard)', MUI_GIO = 'Asia/Ho_Chi_Minh', LECH = '+07:00';
var NHAC_TRUOC = [0];       // báo trước bao nhiêu phút, 0 là đúng giờ bắt đầu; muốn báo thêm thì ghi [30, 0]
var GIO_KHONG_GIO = '07:30'; // việc không ghi giờ: báo vào giờ này của ngày bắt đầu
var SO_PHUT = 30;           // độ dài mỗi việc trên lịch
var DAU = 'nguon=dashboard';

/** Tạo lịch nếu chưa có, chép ngay một lần, rồi tự chạy mỗi 10 phút. Chạy lại không tạo trùng. */
function batNhacViec() {
  var kho = PropertiesService.getScriptProperties(), id = kho.getProperty('LICH');
  if (!id || !conLich_(id)) kho.setProperty('LICH', Calendar.Calendars.insert({ summary: TEN_LICH, timeZone: MUI_GIO }).id);
  xoaHen_();
  ScriptApp.newTrigger('dongBoLich').timeBased().everyMinutes(10).create();
  dongBoLich();
}

/** Ngừng nhắc: bỏ hẹn giờ và gỡ các việc sắp tới khỏi lịch. Các ngày đã qua vẫn còn. */
function tatNhacViec() {
  xoaHen_();
  var id = PropertiesService.getScriptProperties().getProperty('LICH');
  if (id && conLich_(id)) ghiLich_(id, [], homNay_());
}

function dongBoLich() {
  var khoa = LockService.getScriptLock();
  if (!khoa.tryLock(1000)) return;
  try {
    var id = PropertiesService.getScriptProperties().getProperty('LICH'), nay = homNay_();
    if (!id) throw new Error('Chưa có lịch. Chạy batNhacViec trước.');
    var loi = ghiLich_(id, docViec_(nay).filter(function (v) { return canNhac_(v, nay); }).map(raSuKien_), nay);
    if (loi.length) throw new Error('Chưa chép được ' + loi.length + ' việc: ' + loi.join('; ')); // Google gửi thư báo khi lịch chạy lỗi
  } finally { khoa.releaseLock(); }
}

/* ---------- Việc thành sự kiện ---------- */

/** Lịch nhắc vào lúc bắt đầu. HanChot chỉ để app báo trễ; không có ngày bắt đầu riêng thì hai ngày là một. */
function ngayBatDau_(v) { return v.NgayBatDau || v.HanChot; }
function canNhac_(v, nay) { return v.Ten && v.TrangThai !== 'Xong' && v.TrangThai !== 'Hủy' && /^\d{4}-\d{2}-\d{2}$/.test(ngayBatDau_(v)) && ngayBatDau_(v) >= nay; }

/** Mã sự kiện suy từ mã dòng, nên một việc chỉ có một sự kiện dù chạy lại hay bị hoãn. dau để biết việc có đổi không. */
function raSuKien_(v) {
  var coGio = /^([01]\d|2[0-3]):[0-5]\d$/.test(v.Gio), luc = ngayBatDau_(v) + 'T' + (coGio ? v.Gio : GIO_KHONG_GIO) + ':00';
  var s = {
    summary: String(v.Ten),
    description: [v.NgayBatDau && 'Hạn ' + v.HanChot.split('-').reverse().join('/'), v.Nhom, v.GhiChu, DIA_CHI_APP + '/#viec'].filter(String).join('\n'),
    start: { dateTime: luc + LECH, timeZone: MUI_GIO },
    end: { dateTime: new Date(new Date(luc + LECH).getTime() + SO_PHUT * 6e4).toISOString(), timeZone: MUI_GIO },
    transparency: 'transparent', // không báo bận
    reminders: { useDefault: false, overrides: NHAC_TRUOC.map(function (p) { return { method: 'popup', minutes: p }; }) }
  };
  var dau = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(s), Utilities.Charset.UTF_8));
  s.id = 'viec' + hex_(v._id); // Calendar chỉ nhận a-v và 0-9, từ 5 ký tự
  s.status = 'confirmed'; // đưa sự kiện đã xóa trở lại
  s.extendedProperties = { private: { nguon: 'dashboard', dau: dau } };
  return s;
}
function hex_(chu) { return Utilities.newBlob(chu).getBytes().map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }

/* ---------- Lịch ---------- */

/** Làm cho lịch, từ đầu hôm nay trở đi, giống hệt danh sách can. Trả về tên các việc bị lỗi, để một dòng sai không chặn các việc khác. */
function ghiLich_(lich, can, nay) {
  var dauNgay = new Date(nay + 'T00:00:00' + LECH).getTime(), co = {}, giu = {}, loi = [], trang;
  var luc = function (s) { return new Date(s.start.dateTime || s.start.date).getTime(); };
  do {
    var kq = Calendar.Events.list(lich, { privateExtendedProperty: DAU, timeMin: new Date(dauNgay).toISOString(), singleEvents: true, maxResults: 2500, pageToken: trang });
    (kq.items || []).forEach(function (s) { co[s.id] = s; });
    trang = kq.nextPageToken;
  } while (trang);
  can.forEach(function (s) {
    var cu = co[s.id];
    giu[s.id] = true;
    try {
      if (!cu) themHoacSua_(lich, s);
      else if (cu.extendedProperties.private.dau !== s.extendedProperties.private.dau || luc(cu) !== luc(s)) Calendar.Events.update(s, lich, s.id);
    } catch (e) { loi.push(s.summary + ' (' + e.message + ')'); }
  });
  // Xong, hủy, xóa, bỏ hạn hoặc ngày bắt đầu lùi về trước hôm nay thì gỡ. Việc của những ngày đã qua để yên.
  Object.keys(co).forEach(function (id) { if (!giu[id] && luc(co[id]) >= dauNgay) Calendar.Events.remove(lich, id); });
  return loi;
}
/** Mã đã dùng rồi (việc trễ được hoãn, việc mở lại, sự kiện bị xóa tay) thì Calendar báo 409: sửa cái cũ. */
function themHoacSua_(lich, s) {
  try { Calendar.Events.insert(s, lich); } catch (e) {
    if (maLoi_(e) !== 409 && !/already exists/i.test(e.message)) throw e;
    Calendar.Events.update(s, lich, s.id);
  }
}
/** Chỉ coi là mất lịch khi Google nói không tìm thấy; lỗi khác thì dừng, để không tạo thêm lịch thứ hai. */
function conLich_(id) {
  try { Calendar.Calendars.get(id); return true; } catch (e) {
    if (maLoi_(e) === 404 || /not found/i.test(e.message)) return false;
    throw e;
  }
}
function maLoi_(e) { return e.details && e.details.code; }
function xoaHen_() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'dongBoLich') ScriptApp.deleteTrigger(t); }); }
function homNay_() { return Utilities.formatDate(new Date(), MUI_GIO, 'yyyy-MM-dd'); }

/* ---------- Firestore ---------- */

/** Việc có hạn từ hôm nay (ngày bắt đầu không bao giờ sau hạn nên không sót). Chỉ tải dòng và cột cần dùng, để ít tốn lượt đọc miễn phí. */
function docViec_(nay) {
  var r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + MA_DU_AN + '/databases/(default)/documents:runQuery', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': MA_DU_AN },
    payload: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: 'CongViec' }],
      select: { fields: ['Ten', 'Nhom', 'NgayBatDau', 'HanChot', 'Gio', 'TrangThai', 'GhiChu'].map(function (c) { return { fieldPath: c }; }) },
      where: { fieldFilter: { field: { fieldPath: 'HanChot' }, op: 'GREATER_THAN_OR_EQUAL', value: { stringValue: nay } } }
    } })
  });
  // Đọc lỗi thì dừng hẳn, không được coi là "không còn việc nào" mà gỡ hết lịch.
  if (r.getResponseCode() !== 200) throw new Error('Firestore báo lỗi ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 400));
  return JSON.parse(r.getContentText()).filter(function (d) { return d.document; }).map(function (d) {
    var f = d.document.fields || {}, v = { _id: d.document.name.split('/').pop() };
    ['Ten', 'Nhom', 'NgayBatDau', 'HanChot', 'Gio', 'TrangThai', 'GhiChu'].forEach(function (c) { v[c] = (f[c] && f[c].stringValue) || ''; });
    return v;
  });
}
