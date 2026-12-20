// Chạy: npm test. Chạy apps-script/XuatBoNho.gs với Drive và Firestore giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

process.env.TZ = 'Asia/Ho_Chi_Minh';
const doc = (f) => readFileSync(new URL('../apps-script/' + f, import.meta.url), 'utf8');
const pad = (n) => String(n).padStart(2, '0');

/** gio: lúc chạy. dl: dữ liệu Firestore. nguoi: tài khoản mà mã đăng nhập trỏ tới. */
function dung({ gio = '2026-12-20T21:02:00', dl = {}, nguoi = null } = {}) {
  const tep = {}, ghi = [], bay = new Date(gio);
  const thuMuc = (ten) => ({
    getFoldersByName: (t) => { const co = Object.keys(tep).some((k) => k.startsWith(t + '/')); return { hasNext: () => co, next: () => thuMuc(t) }; },
    createFolder: (t) => thuMuc(t),
    getFilesByName: (f) => { const k = ten + '/' + f; return { hasNext: () => k in tep, next: () => ({ setContent: (v) => { tep[k] = v; } }) }; },
    createFile: (f, v) => { const k = ten + '/' + f; assert.ok(!(k in tep), 'tạo trùng ' + k); tep[k] = v; }
  });
  const moi = {
    Logger: { log() {} }, console: { error() {} }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, ScriptApp: { getOAuthToken: () => 't' },
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [bay])); } },
    CAU_HINH: { PROJECT_ID: 'p', EMAIL_CHU: 'chu@x.vn', API_KEY: 'k', THU_MUC_BO_NHO: 'bn' },
    DriveApp: { getFolderById: (id) => { assert.equal(id, 'bn'); return thuMuc(''); } },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: (s) => ({ setMimeType: () => s }) },
    Utilities: { formatDate: (d, m, f) => f.replace('yyyy', d.getFullYear()).replace('MM', pad(d.getMonth() + 1)).replace('dd', pad(d.getDate())).replace('HH', pad(d.getHours())).replace('mm', pad(d.getMinutes())) },
    UrlFetchApp: { fetch: (url, o) => {
      let kq = {}, ma = 200;
      if (url.includes('accounts:lookup')) { if (JSON.parse(o.payload).idToken === 'dung') kq = { users: [nguoi] }; else ma = 400; }
      else if (o.method === 'patch') ghi.push(url);
      else { const t = url.match(/documents\/(\w+)/)[1]; kq = { documents: (dl[t] || []).map((d, i) => ({ name: t + i, createTime: pad(i), fields: moi.raTruong_(d) })) }; }
      return { getResponseCode: () => ma, getContentText: () => JSON.stringify(kq) };
    } }
  };
  vm.createContext(moi); vm.runInContext(doc('DongBo.gs') + '\n' + doc('XuatBoNho.gs'), moi);
  return { moi, tep, ghi };
}
// Dữ liệu giả, số tiền bịa. Bản đối chiếu với file thật của dashboard cũ là test/xuat.rieng.test.js, không commit.
const v = (Ten, Nhom, HanChot, Gio = '', TrangThai = 'Chưa làm', NgayXong = '', SoLanHoan = '') => ({ Ten, Nhom, HanChot, Gio, TrangThai, NgayXong, SoLanHoan });
const t = (Loai, Nhom, SoTien, ChiTiet = '') => ({ Thang: '2026-12', Loai, Nhom, SoTien, ChiTiet });
const W51 = () => ({
  CongViec: [v('A', 'Dự án', '2026-12-20', '14:00', 'Thu thập yêu cầu', '', 1), v('B', 'Báo cáo', '2026-12-18'), v('C', 'X', '2026-12-18', '09:00', 'Xong', '2026-12-18'), v('D', 'X', '2026-12-18', '09:00', 'Xong', '2026-12-18'),
    v('E', 'X', '2026-12-18', '20:00'), v('F', 'X', '2026-12-19', '09:00'), v('G', 'Báo cáo', '2026-12-21', '20:00'), v('H', '', '2026-12-21', '20:00'), v('I', 'X', '2026-12-21', '15:00'), v('K', 'X', '2026-12-24', '08:00')],
  NhatKy: [{ ThoiGian: '2026-12-17 12:14', HanhDong: 'Hoãn', Ten: 'A', HanMoi: '2026-12-20 14:00' }, { ThoiGian: '2026-12-18 08:47', HanhDong: 'Xong', Ten: 'C' }, { ThoiGian: '2026-12-18 09:27', HanhDong: 'Xong', Ten: 'D' }],
  YTuong: [{ Ten: 'Y1', AnhHuong: 3, KhanCap: 2, PhuHop: 4, CongSuc: 3, NgayCham: '2026-12-20', TrangThai: '' }, { Ten: 'Y2', AnhHuong: 3, KhanCap: 2, PhuHop: 4, CongSuc: 2, NgayCham: '2026-12-24', TrangThai: '' }],
  TaiChinh: [t('Thu', 'Lương', 10000000), t('Thu', 'Tech', 2000000), t('Thu', 'Khác', 1000000), t('Chi', 'Gia đình', 4000000), t('Chi', 'Mua sắm', 1500000), t('Chi', 'Sinh hoạt', 2000000), t('Chi', 'Khác', 300000, 'Bida'), t('Chi', 'Tech (AI)', 200000)],
  ThanhQua: [{ Tuan: '2026-12-14', VanDeDaGiaiQuyet: 1, GioTapTrungSau: 5, YTuongGatBo: 0, GhiChu: 'Xong v3' }, { Tuan: '2026-12-11', VanDeDaGiaiQuyet: 1, GioTapTrungSau: 2, YTuongGatBo: '' }]
});
const so = (chu) => Object.fromEntries([...chu.split('```')[1].matchAll(/^ {2}(\w+): (.+)$/gm)].map((m) => [m[1], m[2]]));

test('tuần 51 ra đúng mọi con số cho dữ liệu giả', () => {
  const { moi, tep, ghi } = dung({ dl: W51() });
  moi.xuatBoNho();
  assert.deepEqual(so(tep['Tuan/2026-W51.md']), {
    viec_tinh_dung_han: '6', viec_dung_han: '2', ty_le_dung_han_phan_tram: '33', viec_xong_trong_ky: '2', viec_qua_han_chua_xong: '3', so_lan_hoan: '1', viec_hoan_tu_2_lan_trong_ky: '0', viec_dang_mo_da_hoan_tu_2_lan: '0',
    so_ngay_chot_toi_da: '14', y_tuong_moi_trong_ky: '1', chot_lam_trong_ky: '0', chot_bo_trong_ky: '0', chot_trong_han_14_ngay: '0', con_treo_cuoi_ky: '1', treo_qua_14_ngay: '0',
    ghi_chu: '"tính theo các tháng chạm vào kỳ: 2026-12"', thu_tech: '2000000', thu_khac_ngoai_luong: '1000000', thu_ngoai_luong: '3000000', thu_luong: '10000000', thu_tong: '13000000', chi_tong: '8000000', de_danh: '0', con_lai: '5000000',
    thanh_qua_so_tuan_co_ghi: '1', thanh_qua_van_de_giai_quyet: '1', thanh_qua_gio_tap_trung_sau: '5', thanh_qua_y_tuong_gat_bo: '0',
    du_an_dang_mo: '1', viec_lam_gap: '0', gioi_han: '3', vuot_gioi_han: 'false', suc_khoe_so_lan_ghi: '0', buoi_van_dong: '0', km: '0', gio_ngu_trung_binh: 'null', buoi_hoc_cung_con_da_xong: '0'
  });
  assert.match(tep['Tuan/2026-W51.md'], /2 việc hoàn thành, 8 việc chưa xong \(3 quá hạn\), 1 lần hoãn, 0 việc hủy\. Tỷ lệ đúng hạn 33% \(2 trên 6 việc\)/);
  assert.match(tep['Tuan/2026-W51.md'], /- Khác: 300\.000 đ \(Bida 300\.000 đ\)/);
  assert.deepEqual(Object.keys(tep).sort(), ['Nam/2026.md', 'Quy/2026-Q4.md', 'Thang/2026-12.md', 'Tuan/2026-W51.md']);
  assert.ok(ghi[0].endsWith('/CaiDat/xuatDrive'));
});
test('đầu kỳ mới ghi lại kỳ vừa hết, số của kỳ cũ không trôi theo ngày, xuất lại không tạo trùng', () => {
  const { moi, tep } = dung({ gio: '2026-12-21T21:05:00', dl: W51() });
  moi.xuatBoNho(); moi.xuatBoNho();
  assert.ok(tep['Tuan/2026-W51.md'] && tep['Tuan/2026-W52.md']);
  assert.equal(so(tep['Tuan/2026-W51.md']).viec_qua_han_chua_xong, '3');
  assert.equal(so(tep['Tuan/2026-W52.md']).viec_qua_han_chua_xong, '4');
});
test('tên kỳ: tuần vắt qua năm, quý, tháng hai', () => {
  const { moi } = dung(), ma = (l, n) => { const k = moi.ky_(l, n); return [k.ma, k.tu, k.den].join(' '); };
  assert.equal(ma('tuan', '2027-01-03'), '2026-W53 2026-12-28 2027-01-03');
  assert.equal(ma('tuan', '2027-01-04'), '2027-W01 2027-01-04 2027-01-10');
  assert.equal(ma('tuan', '2025-12-29'), '2026-W01 2025-12-29 2026-01-04');
  assert.equal(ma('thang', '2028-02-10'), '2028-02 2028-02-01 2028-02-29');
  assert.equal(ma('quy', '2027-01-01'), '2027-Q1 2027-01-01 2027-03-31');
  assert.deepEqual([...moi.cacKy_('2027-01-01')].map((k) => k.ma), ['2026-W53', '2026-12', '2027-01', '2026-Q4', '2027-Q1', '2026', '2027']);
});
test('Firestore trống thì không đè file cũ', () => {
  const { moi, tep } = dung();
  assert.throws(() => moi.xuatBoNho(), /chưa có dữ liệu/);
  assert.deepEqual(tep, {});
});
test('nút Xuất ngay chỉ nhận chủ app', () => {
  const goi = (token, nguoi) => { const d = dung({ dl: W51(), nguoi }); return [JSON.parse(d.moi.doPost({ postData: { contents: typeof token === 'string' && token.startsWith('{') ? token : JSON.stringify({ token }) } })), Object.keys(d.tep).length]; };
  const chu = { email: 'Chu@x.vn', emailVerified: true };
  assert.deepEqual(goi('dung', chu)[0].luc, '2026-12-20 21:02');
  for (const [token, nguoi] of [['sai', chu], [undefined, chu], [{ a: 1 }, chu], ['dung', { email: 'la@x.vn', emailVerified: true }], ['dung', { ...chu, emailVerified: false }], ['dung', undefined], ['{hong', chu]]) {
    const [kq, soTep] = goi(token, nguoi);
    assert.ok(kq.loi); assert.equal(soTep, 0);
  }
});
