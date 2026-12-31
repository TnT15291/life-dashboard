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

test('gọi lại cùng một lệnh không ghi hai lần', async () => {
  const k = mau(), chi = { trang: 'TaiChinh', dong: { Thang: '2026-12', Loai: 'Chi', SoTien: 30000, ChiTiet: 'Cà phê' } };
  const truoc = k.kho.TaiChinh.size;
  await cc(k, 'them_dong', chi);
  assert.equal((await cc(k, 'them_dong', { ...chi, dong: { ChiTiet: 'Cà phê', SoTien: 30000, Loai: 'Chi', Thang: '2026-12' } })).structuredContent.daThem.daCoSan, true, 'đổi thứ tự cột vẫn là một');
  assert.equal(k.kho.TaiChinh.size, truoc + 1);
  await cc(k, 'them_dong', { ...chi, banThu: 2 }); await cc(k, 'them_dong', { ...chi, banThu: 2 });
  assert.equal(k.kho.TaiChinh.size, truoc + 2, 'cố ý thêm bản thứ hai');
  const viec = (them) => cc(k, 'cap_nhat_cong_viec', { id: 'a', ten: 'Nộp báo cáo', ...them });
  for (const them of [{ hanhDong: 'hoan', hanMoi: '2026-12-31' }, { hanhDong: 'xong' }, { hanhDong: 'molai' }, { hanhDong: 'huy' }]) { await viec(them); assert.equal((await viec(them)).structuredContent.daCapNhat.daCoSan, true); }
  assert.equal(k.kho.NhatKy.size, 4); assert.equal(k.kho.CongViec.get('a').SoLanHoan, 2);
  const xoa = { trang: 'CongViec', id: 'a', ten: 'Nộp báo cáo' };
  await cc(k, 'xoa_dong', xoa); assert.equal((await cc(k, 'xoa_dong', xoa)).isError, false);
  assert.equal((await cc(k, 'xoa_dong', { ...xoa, ten: 'Tên khác' })).isError, true);
});

test('giá trị sai khuôn bị từ chối, không ghi gì', async () => {
  const k = mau(), truoc = JSON.stringify(Object.entries(k.kho).map(([t, m]) => [t, [...m]]));
  const sua = (thayDoi) => ['sua_dong', { trang: 'CongViec', id: 'a', ten: 'Nộp báo cáo', thayDoi }], them = (trang, dong) => ['them_dong', { trang, dong }];
  const hoan = (x) => ['cap_nhat_cong_viec', { id: 'a', ten: 'Nộp báo cáo', hanhDong: 'hoan', ...x }];
  for (const [ten, a] of [
    sua({ HanChot: '30/12/2026' }), sua({ HanChot: '2026-02-30' }), sua({ Gio: '25:00' }), sua({ Ten: ' ' }), sua({ Ten: null }), sua({ TrangThai: 'Xong' }), sua({ TrangThai: 'huỷ' }), sua({ NgayXong: '2026-12-01' }),
    hoan({ hanMoi: '2026-13-45' }), hoan({ hanMoi: '2026-12-30', gio: '8h' }),
    ['sua_dong', { trang: 'CongViec', id: 'b', ten: 'Việc xong rồi', thayDoi: { TrangThai: 'Chưa làm' } }],
    ['sua_dong', { trang: 'YTuong', id: 'y', ten: 'Ý tưởng A', thayDoi: { TrangThai: 'Gạt bỏ' } }],
    them('CongViec', { Ten: 'x', TrangThai: 'Xong' }), them('CongViec', { Ten: 'x', Nhom: 'Nhóm lạ' }), them('TaiChinh', { Thang: '12/2026', Loai: 'Chi', SoTien: 1 }),
    them('TaiChinh', { Thang: '2026-12', Loai: 'Chi', SoTien: '50.000' }), them('TaiChinh', { Thang: '2026-12', Loai: 'chi', SoTien: 1 }), them('TaiChinh', { Thang: '2026-12', SoTien: -1 }),
    them('NhatKyNgay', { Ngay: homNay, MucCamXuc: 6 }), them('ThanhQua', { Tuan: '2026-12-22' }), them('Viec', { Ten: 'x', Xong: 'true' })
  ]) assert.equal((await cc(k, ten, a)).isError, true, JSON.stringify(a));
  assert.equal(JSON.stringify(Object.entries(k.kho).map(([t, m]) => [t, [...m]])), truoc);
  for (const [ten, a] of [sua({ HanChot: '', Gio: '', TrangThai: 'Đang làm' }), them('ThanhQua', { Tuan: '2026-12-21', GioTapTrungSau: 2.5 }), them('SucKhoe', { Ngay: '2026-12-27', Loai: 'Chạy', Km: 5.2 })]) assert.equal((await cc(k, ten, a)).isError, false, JSON.stringify(a));
});

test('việc lặp lại: xong thì thêm lần sau đúng một lần, dungLap thì thôi', async () => {
  const k = mau(), them = await cc(k, 'them_dong', { trang: 'CongViec', dong: { Ten: 'Đóng tiền', HanChot: homNay, LapLai: 'Tuần' } }), id = them.structuredContent.daThem._id;
  const viec = (i, x) => cc(k, 'cap_nhat_cong_viec', { id: i, ten: 'Đóng tiền', ...x });
  const x1 = (await viec(id, { hanhDong: 'xong' })).structuredContent;
  assert.equal(x1.lanSau._id, id + '_2');
  assert.equal((new Date(k.kho.CongViec.get(id + '_2').HanChot) - new Date(homNay)) / 864e5, 7);
  const so = k.kho.CongViec.size;
  await viec(id, { hanhDong: 'xong' }); await viec(id, { hanhDong: 'molai' }); await viec(id, { hanhDong: 'xong' });
  assert.equal(k.kho.CongViec.size, so);
  await viec(id + '_2', { hanhDong: 'huy', dungLap: true });
  assert.equal(k.kho.CongViec.size, so);
  await viec(id + '_2', { hanhDong: 'molai' }); await viec(id + '_2', { hanhDong: 'huy' });
  assert.ok(k.kho.CongViec.has(id + '_3'));
  for (const [ten, a] of [['them_dong', { trang: 'CongViec', dong: { Ten: 'x', LapLai: 'Tháng' } }], ['them_dong', { trang: 'CongViec', dong: { Ten: 'x', HanChot: homNay, LapLai: 'Ngày' } }],
    ['sua_dong', { trang: 'CongViec', id: id + '_3', ten: 'Đóng tiền', thayDoi: { HanChot: '' } }], ['sua_dong', { trang: 'CongViec', id: id + '_3', ten: 'Đóng tiền', thayDoi: { NgayGoc: homNay } }]]) assert.equal((await cc(k, ten, a)).isError, true, JSON.stringify(a));
});

test('ngày bắt đầu: tổng quan xếp theo lúc bắt đầu, sai thứ tự thì từ chối, hoãn giữ hạn', async () => {
  const k = mau(), cong = (n) => new Date(Date.parse(homNay) + n * 864e5).toISOString().slice(0, 10), v = (i) => k.kho.CongViec.get(i);
  const them = async (dong) => (await cc(k, 'them_dong', { trang: 'CongViec', dong })).structuredContent.daThem._id;
  const dangLam = await them({ Ten: 'Hồ sơ', NgayBatDau: cong(-2), HanChot: cong(20) }), sap = await them({ Ten: 'Sắp', NgayBatDau: cong(3), HanChot: cong(20), Gio: '10:00' }), don = await them({ Ten: 'Đơn', NgayBatDau: cong(2) });
  assert.deepEqual([v(don).NgayBatDau, v(don).HanChot], ['', cong(2)]);
  const tq = (await cc(k, 'tong_quan', {})).structuredContent, ma = (ds) => ds.map((d) => d._id);
  assert.ok(ma(tq.homNayPhaiLam).includes(dangLam)); assert.deepEqual(ma(tq.bayNgayToi), [don, sap]); assert.ok(!ma(tq.treHan).includes(dangLam));
  const sua = (id, ten, thayDoi) => cc(k, 'sua_dong', { trang: 'CongViec', id, ten, thayDoi });
  for (const x of [{ NgayBatDau: cong(21) }, { HanChot: cong(1) }, { TruocHan: 2 }, { NgayBatDau: '2/1' }]) assert.equal((await sua(sap, 'Sắp', x)).isError, true, JSON.stringify(x));
  await sua(don, 'Đơn', { HanChot: cong(9), NgayBatDau: cong(2) }); assert.deepEqual([v(don).NgayBatDau, v(don).HanChot], [cong(2), cong(9)]);
  const hoan = () => cc(k, 'cap_nhat_cong_viec', { id: sap, ten: 'Sắp', hanhDong: 'hoan', hanMoi: cong(5), gio: '09:00' });
  await hoan(); await hoan();
  assert.deepEqual([v(sap).NgayBatDau, v(sap).HanChot, v(sap).Gio, v(sap).SoLanHoan], [cong(5), cong(20), '09:00', 1]);
});

test('xem_du_lieu: quá giới hạn thì giữ dòng mới nhất', async () => {
  const k = khoGia({ GioTietKiem: Array.from({ length: 105 }, (_, i) => ({ _id: 'g' + i, Viec: 'g' + i })) });
  const kq = (await cc(k, 'xem_du_lieu', { trang: 'GioTietKiem' })).structuredContent;
  assert.equal(kq.tong, 105); assert.equal(kq.dong.length, 100); assert.equal(kq.dong[0].Viec, 'g104');
});

test('SoLanHoan đếm theo dòng đọc trong giao dịch', async () => {
  const k = mau(), gd = k.giaoDich;
  k.giaoDich = (fn) => { k.kho.CongViec.get('a').SoLanHoan = 5; return gd(fn); }; // app vừa hoãn ngay trước giao dịch
  await cc(k, 'cap_nhat_cong_viec', { id: 'a', ten: 'Nộp báo cáo', hanhDong: 'hoan', hanMoi: '2026-12-31' });
  assert.equal(k.kho.CongViec.get('a').SoLanHoan, 6);
});

test('nội dung null trả lỗi JSON-RPC, không văng', async () => {
  assert.equal((await goi(mau(), null)).body.error.code, -32600);
  assert.equal((await goi(mau(), [null])).body[0].error.code, -32600);
});
