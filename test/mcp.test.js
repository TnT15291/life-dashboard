// Chạy: npm test. Máy chủ MCP (mcp-worker/) với kho giả trong bộ nhớ, không cần Firebase hay Cloudflare.
import test from 'node:test';
import assert from 'node:assert/strict';
import { xuLyYeuCau } from '../mcp-worker/src/index.js';

function khoGia(duLieu) {
  const kho = Object.fromEntries(Object.entries(duLieu).map(([t, ds]) => [t, new Map(ds.map((d) => [d._id, { ...d }]))]));
  const trang = (t) => kho[t] || (kho[t] = new Map());
  return {
    kho,
    docTrang: async (t) => [...trang(t).entries()].map(([id, d]) => ({ ...d, _id: id })),
    giaoDich: async (fn) => {
      const ghi = [];
      const kq = await fn({
        lay: async (t, id) => { const d = trang(t).get(id); if (!d) return null; const { _id, ...x } = d; return x; },
        dat: (t, id, v) => ghi.push(() => trang(t).set(id, { ...v })),
        capNhat: (t, id, v) => ghi.push(() => trang(t).set(id, { ...trang(t).get(id), ...v })),
        xoa: (t, id) => ghi.push(() => trang(t).delete(id))
      });
      ghi.forEach((f) => f()); // chỉ ghi khi cả giao dịch không lỗi
      return kq;
    }
  };
}
const KHOA = 'k'.repeat(40);
async function goi(kho, body, { duong = '/' + KHOA, method = 'POST' } = {}) {
  const req = new Request('https://dashboard-mcp.x.workers.dev' + duong, { method, ...(method === 'POST' ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } } : {}) });
  const r = await xuLyYeuCau(req, { MCP_KHOA: KHOA }, kho);
  const text = await r.text();
  return { code: r.status, body: text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : '' };
}
let n = 0;
const rpc = (method, params) => ({ jsonrpc: '2.0', id: ++n, method, params });
const cc = async (kho, name, args) => { const r = await goi(kho, rpc('tools/call', { name, arguments: args })); return r.body.result; };
const homNay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

const mau = () => khoGia({
  CongViec: [
    { _id: 'a', Ten: 'Nộp báo cáo', Nhom: 'Công việc', HanChot: '2020-01-01', TrangThai: 'Chưa làm', SoLanHoan: 1, UserId: '', Gio: '', NgayXong: '', GhiChu: '', DiaBan: '' },
    { _id: 'b', Ten: 'Việc xong rồi', HanChot: '2020-01-01', TrangThai: 'Xong', UserId: '' },
    { _id: 'c', Ten: 'Hôm nay', HanChot: homNay, TrangThai: 'Chưa làm', UserId: '' }
  ],
  TaiChinh: [{ _id: 't1', Thang: homNay.slice(0, 7), Loai: 'Thu', SoTien: 1000, UserId: '' }, { _id: 't2', Thang: homNay.slice(0, 7), Loai: 'Chi', SoTien: 300, UserId: '' }],
  YTuong: [{ _id: 'y', Ten: 'Ý tưởng A', TrangThai: '', NgayChot: '', UserId: '' }]
});

test('sai khóa hoặc thiếu khóa thì 404, GET thì 405', async () => {
  const k = mau();
  assert.equal((await goi(k, rpc('ping'), { duong: '/sai' })).code, 404);
  assert.equal((await goi(k, rpc('ping'), { duong: '/' })).code, 404);
  assert.equal((await goi(k, rpc('ping'), { duong: '/' + 'x'.repeat(40) })).code, 404);
  assert.equal((await goi(k, null, { method: 'GET' })).code, 405);
  assert.equal((await goi(khoGia({}), rpc('ping'), { duong: '/ngan' })).code, 404);
  assert.equal((await goi(k, rpc('ping'))).code, 200);
});

test('initialize, thông báo, tools/list', async () => {
  const k = mau();
  const r = await goi(k, rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude' } }));
  assert.equal(r.body.result.protocolVersion, '2025-06-18');
  assert.ok(r.body.result.capabilities.tools);
  assert.equal((await goi(k, { jsonrpc: '2.0', method: 'notifications/initialized' })).code, 202);
  const ten = (await goi(k, rpc('tools/list'))).body.result.tools.map((t) => t.name);
  assert.deepEqual(ten, ['tong_quan', 'xem_du_lieu', 'them_dong', 'sua_dong', 'cap_nhat_cong_viec', 'chot_y_tuong', 'xoa_dong', 'xem_thung_rac', 'khoi_phuc_dong', 'danh_dau_viec']);
  assert.equal((await goi(k, rpc('khong_co'))).body.error.code, -32601);
});

test('tong_quan: trễ hạn, hôm nay, thu chi tháng này', async () => {
  const kq = (await cc(mau(), 'tong_quan', {})).structuredContent;
  assert.deepEqual(kq.treHan.map((d) => d.Ten), ['Nộp báo cáo']);
  assert.deepEqual(kq.homNayPhaiLam.map((d) => d.Ten), ['Hôm nay']);
  assert.deepEqual(kq.taiChinhThangNay, { thang: homNay.slice(0, 7), thu: 1000, chi: 300, conLai: 700 });
});

test('xem_du_lieu có _id và lọc theo chữ', async () => {
  const kq = (await cc(mau(), 'xem_du_lieu', { trang: 'CongViec', tim: 'báo cáo' })).structuredContent;
  assert.equal(kq.tong, 1); assert.equal(kq.dong[0]._id, 'a');
});

test('them_dong đủ cột, UserId trống; cột lạ bị từ chối', async () => {
  const k = mau();
  const r = await cc(k, 'them_dong', { trang: 'TaiChinh', dong: { Thang: '2026-12', Loai: 'Chi', Nhom: 'Khác', SoTien: 50000, ChiTiet: 'Xăng' } });
  assert.equal(r.isError, false);
  const moi = k.kho.TaiChinh.get(r.structuredContent.daThem._id);
  assert.equal(moi.SoTien, 50000); assert.equal(moi.GhiChu, ''); assert.equal(moi.UserId, '');
  assert.match((await cc(k, 'them_dong', { trang: 'TaiChinh', dong: { Thang: '2026-12', CotLa: 1 } })).content[0].text, /không có cột: CotLa/);
  assert.equal((await cc(k, 'them_dong', { trang: 'NhatKy', dong: { ThoiGian: 'x' } })).isError, true);
  assert.equal((await cc(k, 'them_dong', { trang: 'TaiChinh', dong: { Loai: 'Chi' } })).isError, true, 'thiếu cột đầu');
});

test('cap_nhat_cong_viec: xong và hoãn ghi NhatKy; tên lệch thì không ghi', async () => {
  const k = mau();
  const x = await cc(k, 'cap_nhat_cong_viec', { id: 'a', ten: 'Nộp báo cáo', hanhDong: 'hoan', hanMoi: '2026-12-31', gio: '08:00' });
  assert.equal(x.isError, false);
  const a = k.kho.CongViec.get('a');
  assert.equal(a.HanChot, '2026-12-31'); assert.equal(a.SoLanHoan, 2); assert.equal(a.Gio, '08:00'); assert.equal(a.Nhom, 'Công việc');
  await cc(k, 'cap_nhat_cong_viec', { id: 'a', ten: 'Nộp báo cáo', hanhDong: 'xong' });
  assert.equal(k.kho.CongViec.get('a').TrangThai, 'Xong');
  assert.equal(k.kho.CongViec.get('a').NgayXong, homNay);
  const nk = [...k.kho.NhatKy.values()];
  assert.deepEqual(nk.map((d) => d.HanhDong).sort(), ['Hoãn', 'Xong']);
  assert.ok(nk.every((d) => d.GhiChu.startsWith('Claude') && d.UserId === ''));
  const sai = await cc(k, 'cap_nhat_cong_viec', { id: 'a', ten: 'Tên khác', hanhDong: 'huy' });
  assert.equal(sai.isError, true); assert.match(sai.content[0].text, /Chưa ghi gì/);
  assert.equal(k.kho.CongViec.get('a').TrangThai, 'Xong');
  assert.equal((await cc(k, 'cap_nhat_cong_viec', { id: 'a', ten: 'Nộp báo cáo', hanhDong: 'hoan' })).isError, true, 'hoãn thiếu hạn mới');
  assert.equal((await cc(k, 'cap_nhat_cong_viec', { id: 'zz', ten: 'x', hanhDong: 'xong' })).isError, true);
});

test('sua_dong giữ cột khác, không cho đặt UserId; chốt ý tưởng', async () => {
  const k = mau();
  await cc(k, 'sua_dong', { trang: 'CongViec', id: 'a', ten: 'Nộp báo cáo', thayDoi: { GhiChu: 'gọi anh Hùng' } });
  assert.equal(k.kho.CongViec.get('a').GhiChu, 'gọi anh Hùng'); assert.equal(k.kho.CongViec.get('a').HanChot, '2020-01-01');
  assert.equal((await cc(k, 'sua_dong', { trang: 'CongViec', id: 'a', ten: 'Nộp báo cáo', thayDoi: { UserId: 'u_x' } })).isError, true);
  await cc(k, 'chot_y_tuong', { id: 'y', ten: 'Ý tưởng A', trangThai: 'Gạt bỏ' });
  assert.equal(k.kho.YTuong.get('y').TrangThai, 'Gạt bỏ'); assert.equal(k.kho.YTuong.get('y').NgayChot, homNay);
});

test('xoa_dong chuyển vào thùng rác, tên lệch thì không xóa, khôi phục về đúng chỗ', async () => {
  const k = mau();
  const sai = await cc(k, 'xoa_dong', { trang: 'CongViec', id: 'a', ten: 'Tên khác' });
  assert.equal(sai.isError, true); assert.ok(k.kho.CongViec.has('a'));
  assert.equal((await cc(k, 'xoa_dong', { trang: 'NhatKy', id: 'a', ten: 'x' })).isError, true);
  const x = await cc(k, 'xoa_dong', { trang: 'CongViec', id: 'a', ten: 'Nộp báo cáo' });
  assert.equal(x.isError, false);
  assert.ok(!k.kho.CongViec.has('a'));
  const rac = (await cc(k, 'xem_thung_rac', {})).structuredContent;
  assert.equal(rac.tong, 1); assert.equal(rac.dong[0]._trang, 'CongViec'); assert.equal(rac.dong[0].Ten, 'Nộp báo cáo');
  await cc(k, 'khoi_phuc_dong', { id: 'a' });
  assert.equal(k.kho.CongViec.get('a').Ten, 'Nộp báo cáo');
  assert.equal(k.kho.CongViec.get('a')._trang, undefined);
  assert.equal(k.kho.ThungRac.size, 0);
  assert.equal((await cc(k, 'khoi_phuc_dong', { id: 'a' })).isError, true);
});
