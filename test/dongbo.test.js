// Chạy: npm test. Chạy apps-script/DongBo.gs với Sheet và Firestore giả trong bộ nhớ.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

process.env.TZ = 'Asia/Ho_Chi_Minh';
const pad = (n) => String(n).padStart(2, '0');

function dung(trang) {
  const kho = new Map(); let banSao = 0, dem = 0;
  const sheet = (o) => ({
    o, getLastRow: () => o.length, getLastColumn: () => o[0].length, getMaxRows: () => 1000, insertRowsAfter() {}, getMaxColumns: () => 26, insertColumnsAfter() {},
    getRange: (r, c, n, m) => ({
      getValues: () => o.slice(r - 1, r - 1 + n).map((d) => d.slice(c - 1, c - 1 + m)),
      getDisplayValues: () => o.slice(r - 1, r - 1 + n).map((d) => d.slice(c - 1, c - 1 + m).map(String)),
      setNumberFormat() {},
      setValues: (v) => v.forEach((d, i) => { while (o.length < r + i) o.push(Array(o[0].length).fill('')); d.forEach((x, j) => { o[r - 1 + i][c - 1 + j] = x; }); })
    })
  });
  const sh = Object.fromEntries(Object.entries(trang).map(([t, o]) => [t, sheet(o)]));
  const moi = {
    Date, Logger: { log() {} }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    ScriptApp: { getOAuthToken: () => 't' },
    CAU_HINH: { PROJECT_ID: 'p', SHEET_ID: 's', OWNER_USER_ID: 'u_toi' },
    SpreadsheetApp: { openById: () => ({ getName: () => 'x', copy: () => { banSao++; }, getSheetByName: (t) => sh[t] || null, insertSheet: (t) => (sh[t] = sheet([[]])) }) },
    Utilities: { formatDate: (d, mui, f) => f.replace('yyyy', d.getFullYear()).replace('MM', pad(d.getMonth() + 1)).replace('dd', pad(d.getDate())).replace('HH', pad(d.getHours())).replace('mm', pad(d.getMinutes())) },
    UrlFetchApp: { fetch: (url, o) => {
      let kq = {};
      if (url.endsWith(':commit')) JSON.parse(o.payload).writes.forEach((w) => kho.set(w.update.name, { ...w.update, createTime: 'c' + dem }));
      else { const t = url.match(/documents\/(\w+)/)[1]; kq = { documents: [...kho.values()].filter((d) => d.name.includes('/' + t + '/')) }; }
      dem++;
      return { getResponseCode: () => 200, getContentText: () => JSON.stringify(kq) };
    } }
  };
  vm.createContext(moi); vm.runInContext(readFileSync(new URL('../apps-script/DongBo.gs', import.meta.url), 'utf8'), moi);
  return { moi, kho, sh, banSao: () => banSao };
}
const ngay = (y, m, d, h = 12, p = 0) => new Date(y, m - 1, d, h, p);
const mau = () => ({
  CongViec: [['Ten', 'HanChot', 'Gio', 'SoLanHoan', 'UserId'], ['A', ngay(2026, 12, 20), '9:05', 1, 'u_toi'], ['Của người khác', ngay(2026, 12, 21), '', '', 'u_x'], ['', '', '', '', ''], ['=B', '', '', '', '']],
  YTuong: [['Ten', 'CongSuc', 'Diem', 'NgayCham'], ['Y', 2, 12, ngay(2026, 12, 24)]],
  TaiChinh: [['Thang', 'SoTien'], ['2026-12', 5000]], NhatKy: [['ThoiGian', 'Ten'], [ngay(2026, 12, 17, 12, 14), 'A']]
});

test('chuyển Sheet lên Firestore đúng kiểu, bỏ dòng người khác và cột công thức', () => {
  const { moi, kho, banSao } = dung(mau());
  moi.chuyenSheetSangFirestore();
  const f = (ten) => kho.get('projects/p/databases/(default)/documents/' + ten)?.fields;
  assert.equal(banSao(), 1);
  assert.equal(f('CongViec/s000002').HanChot.stringValue, '2026-12-20');
  assert.equal(f('CongViec/s000002').Gio.stringValue, '09:05');
  assert.equal(f('CongViec/s000002').SoLanHoan.doubleValue, 1);
  assert.equal(f('CongViec/s000003'), undefined);
  assert.equal(f('CongViec/s000002').UserId.stringValue, '');
  assert.equal(f('YTuong/s000002').Diem, undefined);
  assert.equal(f('NhatKy/s000002').ThoiGian.stringValue, '2026-12-17 12:14');
  assert.throws(() => moi.chuyenSheetSangFirestore(), /đã có dữ liệu/);
});
test('sao lưu ra Sheet giữ dòng người khác, cột công thức, và không mất dữ liệu', () => {
  const { moi, sh } = dung(mau());
  moi.chuyenSheetSangFirestore(); moi.saoLuuRaSheet();
  assert.deepEqual(sh.CongViec.o.map((d) => d[0]), ['Ten', 'A', "'=B", 'Của người khác', '']);
  assert.deepEqual(sh.CongViec.o[0], ['Ten', 'HanChot', 'Gio', 'SoLanHoan', 'UserId', 'LapLai', 'NgayGoc', 'NgayBatDau', 'TruocHan']); // cột mới tự thêm ở cuối
  moi.saoLuuRaSheet();
  assert.equal(sh.CongViec.o[0].length, 9);
  assert.equal(sh.CongViec.o[1][1].getTime(), ngay(2026, 12, 20).getTime());
  assert.equal(sh.CongViec.o[3][4], 'u_x');
  assert.equal(sh.CongViec.o[1][4], 'u_toi');
  assert.equal(sh.YTuong.o[1][2], 12);
  assert.equal(sh.TaiChinh.o[1][0], '2026-12');
});
test('sao lưu chép kiểu lặp lại và hạn gốc', () => {
  const { moi, kho, sh } = dung(mau()), ten = 'projects/p/databases/(default)/documents/CongViec/a';
  kho.set(ten, { name: ten, createTime: 'c', fields: { Ten: { stringValue: 'Đóng tiền' }, HanChot: { stringValue: '2026-12-07' }, LapLai: { stringValue: 'Tháng' }, NgayGoc: { stringValue: '2026-12-05' } } });
  moi.saoLuuRaSheet();
  assert.deepEqual([sh.CongViec.o[1][0], sh.CongViec.o[1][5], sh.CongViec.o[1][6].getTime()], ['Đóng tiền', 'Tháng', ngay(2026, 12, 5).getTime()]);
});
test('Firestore trống thì không xóa Sheet', () => {
  const { moi, sh } = dung(mau());
  moi.saoLuuRaSheet();
  assert.equal(sh.CongViec.o[1][0], 'A');
});
test('sao lưu tự tạo trang NhatKyNgay khi đã có nhật ký, chưa có thì không tạo', () => {
  const { moi, kho, sh } = dung(mau());
  moi.saoLuuRaSheet();
  assert.equal(sh.NhatKyNgay, undefined);
  const ten = 'projects/p/databases/(default)/documents/NhatKyNgay/a';
  kho.set(ten, { name: ten, createTime: 'c', fields: { Ngay: { stringValue: '2026-12-21' }, Gio: { stringValue: '20:30' }, HoatDong: { stringValue: 'Đọc sách' }, MucCamXuc: { doubleValue: 4 }, ViTri: { stringValue: '' }, UserId: { stringValue: '' } } });
  moi.saoLuuRaSheet();
  assert.deepEqual(sh.NhatKyNgay.o[0], ['Ngay', 'Gio', 'HoatDong', 'CamXuc', 'MucCamXuc', 'ViTri', 'GhiChu', 'UserId']);
  assert.equal(sh.NhatKyNgay.o[1][0].getTime(), ngay(2026, 12, 21).getTime());
  assert.deepEqual(sh.NhatKyNgay.o[1].slice(2), ['Đọc sách', '', 4, '', '', 'u_toi']);
});
