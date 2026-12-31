// Nối Sheet "Dashboard cá nhân" với Firestore. Đặt trong một dự án Apps Script RIÊNG
// (không dán vào dự án cũ, vì appsscript.json ở đây giới hạn quyền).
//
// Cấu hình ở CauHinh.gs.
//
// Thứ tự: demThu > chuyenSheetSangFirestore (một lần) > saoLuuRaSheet > batSaoLuu

var TRANG_DB = ['CongViec', 'Viec', 'YTuong', 'TaiChinh', 'SucKhoe', 'GioTietKiem', 'ThanhQua', 'NhatKyNgay', 'NhatKy', 'CaiDat'];
// Trang mới chưa có trong Sheet: sao lưu tự tạo với dòng tiêu đề này (giống COT trong public/js/lenh.js).
var TRANG_TU_TAO = { NhatKyNgay: ['Ngay', 'Gio', 'HoatDong', 'CamXuc', 'MucCamXuc', 'ViTri', 'GhiChu', 'UserId'] };
// Cột mới của trang đã có trong Sheet: sao lưu tự thêm tiêu đề vào cuối dòng 1 nếu chưa có.
var COT_THEM = { CongViec: ['LapLai', 'NgayGoc', 'NgayBatDau', 'TruocHan'] };
var COT_TINH = ['DiemUuTien', 'NhomUuTien', 'Diem', 'PhutTietKiemMoiTuan']; // cột công thức trong Sheet: không chép, không ghi đè
var COT_NGAY = ['HanChot', 'NgayXong', 'NgayCham', 'NgayChot', 'Ngay', 'HanCu', 'HanMoi', 'Tuan', 'NgayGoc', 'NgayBatDau'];
var MUI_GIO = 'Asia/Ho_Chi_Minh';

/** Chỉ đếm, không ghi gì. Xem nhật ký để biết dòng nào sẽ được chuyển. */
function demThu() {
  var ss = moSheet_(), chu = CAU_HINH.OWNER_USER_ID;
  TRANG_DB.forEach(function (t) {
    var sh = ss.getSheetByName(t);
    if (!sh) { Logger.log(t + ': không có trang này'); return; }
    var kq = docTrang_(sh, chu);
    Logger.log(t + ': chuyển ' + kq.cuaToi.length + ' dòng, bỏ qua ' + kq.nguoiKhac.length + ' dòng của UserId khác ' + JSON.stringify(kq.uidKhac));
  });
}

/** Chạy MỘT lần. Tạo bản sao dự phòng của Sheet trước, rồi chép dữ liệu lên Firestore. Sheet không bị sửa. */
function chuyenSheetSangFirestore() {
  TRANG_DB.forEach(function (t) { if (docFirestore_(t, 1).length) throw new Error('Firestore đã có dữ liệu ở ' + t + '. Dừng lại để không ghi đè.'); });
  var ss = moSheet_(), chu = CAU_HINH.OWNER_USER_ID;
  ss.copy(ss.getName() + ' (dự phòng ' + Utilities.formatDate(new Date(), MUI_GIO, 'yyyy-MM-dd HH:mm') + ')');
  var ghi = [];
  TRANG_DB.forEach(function (t) {
    var sh = ss.getSheetByName(t); if (!sh) return;
    docTrang_(sh, chu).cuaToi.forEach(function (d) {
      ghi.push({ update: { name: goc_() + '/' + t + '/s' + ('00000' + d.dong).slice(-6), fields: raTruong_(d.cot) } });
    });
  });
  for (var i = 0; i < ghi.length; i += 400) goi_(':commit', 'post', { writes: ghi.slice(i, i + 400) });
  Logger.log('Đã chuyển ' + ghi.length + ' dòng.');
}

/** Chép Firestore ra Sheet: thay các dòng của bạn, giữ dòng của UserId khác và các cột công thức. */
function saoLuuRaSheet() {
  var khoa = LockService.getScriptLock();
  if (!khoa.tryLock(1000)) return;
  try {
    var ss = moSheet_(), chu = CAU_HINH.OWNER_USER_ID;
    TRANG_DB.forEach(function (t) {
      var sh = ss.getSheetByName(t); if (!sh && !TRANG_TU_TAO[t]) return;
      var ds = docFirestore_(t);
      if (!sh) { if (!ds.length) return; sh = taoTrang_(ss, t); } // chỉ tạo trang mới khi đã có dòng để chép
      var cu = docTrang_(sh, chu);
      if (!ds.length && cu.cuaToi.length) { Logger.log(t + ': Firestore trống, giữ nguyên Sheet'); return; }
      if (ds.length) themCot_(sh, COT_THEM[t] || []);
      ds.forEach(function (d) { if ('UserId' in d) d.UserId = chu; }); // trả lại mã của bạn như trong Sheet cũ
      ghiTrang_(sh, ds.concat(cu.nguoiKhac.map(function (d) { return d.cot; })));
    });
  } finally { khoa.releaseLock(); }
}

/** Tự sao lưu mỗi 15 phút. Chạy lại không tạo trùng. */
function batSaoLuu() { tatSaoLuu(); ScriptApp.newTrigger('saoLuuRaSheet').timeBased().everyMinutes(15).create(); }
function tatSaoLuu() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'saoLuuRaSheet') ScriptApp.deleteTrigger(t); }); }

/* ---------- Sheet ---------- */

function taoTrang_(ss, t) {
  var sh = ss.insertSheet(t);
  sh.getRange(1, 1, 1, TRANG_TU_TAO[t].length).setValues([TRANG_TU_TAO[t]]);
  return sh;
}

function themCot_(sh, ten) {
  var m = sh.getLastColumn(), dau = sh.getRange(1, 1, 1, m).getValues()[0].map(function (h) { return String(h).trim(); });
  var thieu = ten.filter(function (c) { return dau.indexOf(c) < 0; });
  if (!thieu.length) return;
  if (m + thieu.length > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), m + thieu.length - sh.getMaxColumns());
  sh.getRange(1, m + 1, 1, thieu.length).setValues([thieu]);
}

function docTrang_(sh, chu) {
  var kq = { cuaToi: [], nguoiKhac: [], uidKhac: [] }, n = sh.getLastRow(), m = sh.getLastColumn();
  if (n < 2) return kq;
  var vung = sh.getRange(1, 1, n, m), v = vung.getValues(), hien = vung.getDisplayValues();
  var dau = v[0].map(function (h) { return String(h).trim(); });
  for (var i = 1; i < n; i++) {
    if (v[i][0] === '') continue;
    var d = {};
    dau.forEach(function (c, j) { if (c && COT_TINH.indexOf(c) < 0) d[c] = tuO_(c, v[i][j], hien[i][j]); });
    var uid = String(d.UserId || '').trim();
    if (uid && uid !== chu) { kq.nguoiKhac.push({ dong: i + 1, cot: d }); if (kq.uidKhac.indexOf(uid) < 0) kq.uidKhac.push(uid); }
    else { if ('UserId' in d) d.UserId = ''; kq.cuaToi.push({ dong: i + 1, cot: d }); }
  }
  return kq;
}

function ghiTrang_(sh, ds) {
  var m = sh.getLastColumn(), soDong = Math.max(sh.getLastRow() - 1, ds.length);
  if (!soDong) return;
  var dau = sh.getRange(1, 1, 1, m).getValues()[0].map(function (h) { return String(h).trim(); });
  if (soDong + 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), soDong + 1 - sh.getMaxRows());
  dau.forEach(function (c, j) {
    if (!c || COT_TINH.indexOf(c) >= 0) return;
    var cot = [];
    for (var i = 0; i < soDong; i++) cot.push([i < ds.length ? raO_(c, ds[i][c]) : '']);
    var o = sh.getRange(2, j + 1, soDong, 1);
    if (c === 'Thang') o.setNumberFormat('@'); // không thì Sheet đổi 2026-12 thành ngày
    o.setValues(cot);
  });
}

/** Ô trong Sheet thành giá trị cho app. */
function tuO_(cot, v, hien) {
  if (v === '' || v === null || v === undefined) return '';
  if (cot === 'Gio') { var g = String(hien).match(/(\d{1,2}):(\d{2})/); return g ? ('0' + g[1]).slice(-2) + ':' + g[2] : String(hien); }
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return Utilities.formatDate(v, MUI_GIO, cot === 'Thang' ? 'yyyy-MM' : cot === 'ThoiGian' ? 'yyyy-MM-dd HH:mm' : 'yyyy-MM-dd');
  }
  return v;
}
/** Giá trị của app thành ô trong Sheet. Ngày đặt lúc 12 giờ trưa như dữ liệu cũ, để không lệch múi giờ. */
function raO_(cot, v) {
  if (v === undefined || v === null) return '';
  if (typeof v !== 'string') return v;
  var p = v.match(/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?$/);
  if (p && (COT_NGAY.indexOf(cot) >= 0 || cot === 'ThoiGian')) return new Date(+p[1], p[2] - 1, +p[3], p[4] ? +p[4] : 12, p[5] ? +p[5] : 0);
  return /^[=+]/.test(v) ? "'" + v : v; // chữ bắt đầu bằng = không được thành công thức
}

/* ---------- Firestore ---------- */

function raTruong_(d) {
  var kq = {};
  Object.keys(d).forEach(function (k) { var v = d[k]; kq[k] = typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { doubleValue: v } : { stringValue: String(v) }; });
  return kq;
}
function tuTruong_(f) {
  var kq = {};
  Object.keys(f || {}).forEach(function (k) {
    var o = f[k];
    kq[k] = 'stringValue' in o ? o.stringValue : 'booleanValue' in o ? o.booleanValue : 'integerValue' in o ? Number(o.integerValue) : 'doubleValue' in o ? o.doubleValue : '';
  });
  return kq;
}
/** Mọi dòng của một trang, theo thứ tự được thêm vào. */
function docFirestore_(t, toiDa) {
  var ds = [], trang = '';
  do {
    var j = goi_('/' + t + '?pageSize=' + (toiDa || 300) + (trang ? '&pageToken=' + encodeURIComponent(trang) : ''), 'get');
    ds = ds.concat(j.documents || []); trang = j.nextPageToken;
  } while (trang && !toiDa);
  ds.sort(function (a, b) { var x = a.createTime + a.name, y = b.createTime + b.name; return x < y ? -1 : x > y ? 1 : 0; });
  return ds.map(function (d) { return tuTruong_(d.fields); });
}
function goc_() { return 'projects/' + CAU_HINH.PROJECT_ID + '/databases/(default)/documents'; }
function goi_(duong, method, body) {
  var r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + goc_() + duong, {
    method: method, contentType: 'application/json', payload: body ? JSON.stringify(body) : undefined, muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': CAU_HINH.PROJECT_ID }
  });
  if (r.getResponseCode() !== 200) throw new Error('Firestore báo lỗi ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 400));
  return JSON.parse(r.getContentText());
}
function moSheet_() { return SpreadsheetApp.openById(CAU_HINH.SHEET_ID); }
