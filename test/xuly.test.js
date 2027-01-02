// Chạy: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import * as x from '../public/js/xuly.js';
import { CACH_AP_DUNG, apDungLenh, khopDong, dongNhatKy, lanSau, chuanViec } from '../public/js/lenh.js';

import { xuLyNam, congDonTien } from '../public/js/baocao.js';

const cd = x.docCaiDat([{ Ten: 'SoNgayBaoDo', GiaTri: 3 }]);

test('điểm và nhóm ưu tiên khớp Sheet', () => {
  assert.equal(x.tinhDiem({ AnhHuong: 3, KhanCap: 2, PhuHop: 4, CongSuc: 3 }), 8);
  assert.equal(x.tinhDiem({ AnhHuong: 3, KhanCap: 2, PhuHop: 4, CongSuc: 2 }), 12);
  assert.equal(x.tinhDiem({ AnhHuong: 3 }), null);
  assert.deepEqual([15, 6, 5.9, null].map((d) => x.nhomUuTien(d, cd)), ['Làm gấp', 'Lên lịch', 'Để sau', 'Chưa chấm']);
});
test('việc xếp theo hạn, giờ; tình trạng dự án vẫn là việc mở', () => {
  const kq = x.xuLyCongViec([
    { Ten: 'a', HanChot: '2026-12-25', TrangThai: 'Thu thập yêu cầu' }, { Ten: 'b', HanChot: '2026-12-20', Gio: '14:00', TrangThai: 'Chưa làm' },
    { Ten: 'c', HanChot: '2026-12-20', Gio: '09:00', TrangThai: '' }, { Ten: 'd', HanChot: '2026-12-18', TrangThai: 'Chưa làm' }, { Ten: 'e', HanChot: '', TrangThai: 'Chưa làm' },
    { Ten: 'f', HanChot: '2026-12-18', NgayXong: '2026-12-19', TrangThai: 'Xong' }, { Ten: 'g', HanChot: '2026-12-18', NgayXong: '2026-12-18', TrangThai: 'Xong' }, { Ten: 'h', TrangThai: 'Hủy' }
  ], '2026-12-20', cd);
  assert.deepEqual(kq.mo.map((v) => v.Ten + ':' + v.muc), ['d:tre', 'c:gap', 'b:gap', 'a:thuong', 'e:khongHan']);
  assert.deepEqual(kq.dungHan, { dung: 1, tong: 2 });
  assert.equal(x.xuLyDaiNgay(kq.mo, '2026-12-20', 10).reduce((t, c) => t + c.ds.length, 0), 4);
});
test('việc hạn xa hiện tiếp sau dải 7 ngày, không sót không trùng', () => {
  const nay = '2026-12-28', { mo } = x.xuLyCongViec([['tre', -1], ['nay', 0], ['bay', 7], ['muoi', 10], ['tam', 8]].map(([Ten, k]) => ({ Ten, HanChot: x.congNgay(nay, k) }))
    .concat({ Ten: 'khongHan', HanChot: '' }, { Ten: 'xong', HanChot: '2027-01-20', TrangThai: 'Xong' }), nay, cd);
  const dai = x.xuLyDaiNgay(mo, nay, 8).flatMap((c) => c.ds.map((v) => v.Ten)), xa = x.xuLyHanXa(mo, 7).map((v) => v.Ten);
  assert.deepEqual(xa, ['tam', 'muoi']);
  assert.deepEqual([...dai, ...xa], ['tre', 'nay', 'bay', 'tam', 'muoi']);
});
test('màn hình hôm nay chọn đúng việc tiếp theo', () => {
  const lam = (rows) => x.xuLyHomNay(x.xuLyCongViec(rows, '2026-12-20', cd), '2026-12-20');
  const tre = { Ten: 'trễ', HanChot: '2026-12-18' }, sang = { Ten: 'sáng', HanChot: '2026-12-20', Gio: '09:00' }, chieu = { Ten: 'chiều', HanChot: '2026-12-20', Gio: '14:00' };
  const kq = lam([tre, chieu, sang, { Ten: 'x', HanChot: '2026-12-22', NgayXong: '2026-12-20', TrangThai: 'Xong' }]);
  assert.deepEqual([kq.tiep.Ten, kq.con.map((v) => v.Ten), kq.tre, kq.xong, kq.tong], ['sáng', ['chiều'], 1, 1, 3]);
  assert.equal(lam([tre]).tiep.Ten, 'trễ');
  assert.equal(lam([]).tiep, null);
});
test('tiền, thứ hai, qua năm', () => {
  const t = x.xuLyTaiChinh([{ Thang: '2026-12', Loai: 'Thu', Nhom: 'Lương', SoTien: 10 }, { Thang: '2026-12', Loai: 'Chi', Nhom: 'A', SoTien: 3 }, { Thang: '2026-11', Loai: 'Chi', Nhom: 'A', SoTien: 9 }], '2026-12');
  assert.equal(t.conLai, 7);
  const k = x.xuLyTaiChinh([['Khác', 900], ['A', 1], ['B', 5]].map(([Nhom, SoTien]) => ({ Thang: '2026-12', Loai: 'Chi', Nhom, SoTien })), '2026-12');
  assert.deepEqual(k.chi.map((g) => g.ten), ['B', 'A', 'Khác']);
  assert.equal(x.thuHai('2026-12-20'), '2026-12-14');
  assert.equal(x.congNgay('2026-12-31', 1), '2027-01-01');
});
test('tiền: mỗi tháng tính riêng, báo cáo cộng dồn theo năm và tất cả đã ghi', () => {
  const d = (Thang, Loai, SoTien) => ({ Thang, Loai, Nhom: 'A', SoTien });
  const rows = [d('2027-01', 'Chi', 20), d('2026-11', 'Thu', 100), d('2026-12', 'Thu', 50), d('2026-12', 'Chi', 180), d('2027-03', 'Chi', 999)];
  assert.equal(x.xuLyTaiChinh(rows, '2027-01').conLai, -20, 'không lấy tiền tháng trước');
  const gon = (ds) => ds.map((g) => [g.khoa, g.conLai, g.don]), c = congDonTien(rows, 2026, '2027-01');
  assert.deepEqual(gon(c.nam), [['2026-11', 100, 100], ['2026-12', -130, -30]]);
  assert.deepEqual(gon(c.tatCa), [['2026', -30, -30], ['2027', -20, -50]], 'chưa tới tháng 3 thì chưa tính');
  assert.equal(c.dau, '2026-11');
  assert.deepEqual(gon(congDonTien(rows, 2027, '2027-01').nam), [['2027-01', -20, -20]], 'sang năm đếm lại từ 0');
  assert.deepEqual(congDonTien(undefined, 2027, '2027-01'), { dau: '', nam: [], tatCa: [] });
});
test('gợi ý nhóm thu chi luôn có Giải trí, chi tiết theo nhóm', () => {
  const rows = [{ Loai: 'Chi', Nhom: 'Khác' }, { Loai: 'Thu', Nhom: 'Lương' }, { Loai: 'Chi', Nhom: 'Giải trí', ChiTiet: 'Karaoke' }, { Loai: 'Chi', Nhom: 'Khác' }];
  assert.deepEqual(x.goiYNhomTien(rows, 'Chi'), ['Giải trí', 'Ăn uống', 'Giáo dục', 'Chi phí sinh hoạt', 'Khác']);
  assert.deepEqual(x.goiYNhomTien(rows, 'Thu'), ['Lương']);
  assert.deepEqual(x.goiYChiTiet(rows, 'Chi', 'Giải trí'), ['Karaoke', 'Cà phê', 'Bida', 'Nhậu']);
  assert.deepEqual(x.goiYChiTiet(rows, 'Chi', 'Giáo dục'), ['Học phí', 'Sách vở', 'Khóa học']);
  assert.deepEqual(x.goiYChiTiet(rows, 'Chi', ''), []);
});
test('áp dụng một lệnh hai lần vẫn ra một kết quả', () => {
  const d = { trang: { CongViec: [{ _id: '1', Ten: 'a', HanChot: '2026-12-20', SoLanHoan: 1, TrangThai: 'Chưa làm' }] } };
  const l = { id: 'l1', loai: 'hoan', trang: 'CongViec', idDong: '1', ten: 'a', hanMoi: '2026-12-21', soLanHoan: 2, thoiGian: 't' };
  apDungLenh(d, l); apDungLenh(d, l);
  assert.equal(d.trang.CongViec[0].SoLanHoan, 2);
  assert.equal(d.trang.NhatKy.length, 1);
  assert.equal(d.trang.NhatKy[0].HanCu, '2026-12-20');
  const them = { id: 'l2', loai: 'them', trang: 'CongViec', idDong: 'l2', dong: { Ten: 'b' } };
  apDungLenh(d, them); apDungLenh(d, them);
  assert.equal(d.trang.CongViec.length, 2);
});
test('việc lặp lại: hạn lần sau', () => {
  const han = (LapLai, HanChot, nay, NgayGoc) => x.hanLanSau({ LapLai, HanChot, NgayGoc }, nay)?.han;
  assert.deepEqual([han('Tuần', '2026-12-28', '2026-12-28'), han('Tháng', '2026-12-05', '2026-12-05'), han('Năm', '2026-12-05', '2026-12-05')], ['2027-01-04', '2027-01-05', '2027-12-05']);
  assert.deepEqual([han('', '2026-12-05', '2026-12-05'), han(undefined, '2026-12-05', '2026-12-05'), han('Tháng', '', '2026-12-05'), han('lạ', '2026-12-05', '2026-12-05')], [undefined, undefined, undefined, undefined]);
  assert.equal(han('Tháng', '2026-12-20', '2026-12-03'), '2027-01-20', 'xong sớm vẫn sang kỳ sau');
  assert.equal(han('Tuần', '2026-12-01', '2026-12-29'), '2026-12-29', 'trễ nhiều kỳ: nhảy tới kỳ đầu tiên từ hôm nay');
  assert.equal(han('Tháng', '2026-12-08', '2026-12-08', '2026-12-05'), '2027-01-05', 'hoãn không làm lệch lần sau');
  // Ngày 31 và 29/2: tháng thiếu ngày thì lấy ngày cuối, tháng sau trở lại đúng ngày.
  const chuoi = (LapLai, HanChot, n) => { let v = { Ten: 'a', LapLai, HanChot }, id = 'x'; const kq = []; while (n--) { const s = lanSau(v, id, v.HanChot); v = s.dong; id = s.id; kq.push(id + ' ' + v.HanChot); } return kq; };
  assert.deepEqual(chuoi('Tháng', '2026-12-31', 4), ['x_2 2027-01-31', 'x_3 2027-02-28', 'x_4 2027-03-31', 'x_5 2027-04-30']);
  assert.deepEqual(chuoi('Năm', '2028-02-29', 4).map((s) => s.slice(4)), ['2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']);
});
test('việc lặp lại: hoãn nhớ hạn gốc, sửa hạn thì bỏ, lần sau sạch', () => {
  const dl = { trang: { CongViec: [{ _id: '1', Ten: 'a', HanChot: '2026-12-05', LapLai: 'Tháng', Gio: '08:00', TrangThai: 'Đang làm', SoLanHoan: 0 }] } }, d = () => dl.trang.CongViec[0];
  const lam = (l) => apDungLenh(dl, { trang: 'CongViec', idDong: '1', ten: 'a', id: l.hanMoi, ...l });
  lam({ loai: 'hoan', hanMoi: '2026-12-07', soLanHoan: 1 }); lam({ loai: 'hoan', hanMoi: '2026-12-09', soLanHoan: 2 });
  assert.equal(d().NgayGoc, '2026-12-05');
  const s = lanSau(d(), '1', '2026-12-09');
  assert.deepEqual([s.id, s.dong.HanChot, s.dong.TrangThai, s.dong.SoLanHoan, s.dong.Gio, s.dong.LapLai, s.dong.NgayGoc], ['1_2', '2027-01-05', 'Chưa làm', 0, '08:00', 'Tháng', '']);
  lam({ loai: 'sua', dong: { Ten: 'a', HanChot: '2026-12-09', LapLai: 'Tháng' } });
  assert.equal(d().NgayGoc, '2026-12-05', 'sửa ô khác không đụng gốc');
  lam({ loai: 'sua', dong: { Ten: 'a', HanChot: '2026-12-10', LapLai: 'Tháng' } });
  assert.equal(d().NgayGoc, '');
});
test('ngày bắt đầu: hiện từ lúc bắt đầu, trễ tính theo hạn', () => {
  const v = (Ten, NgayBatDau, HanChot, Gio = '') => ({ Ten, NgayBatDau, HanChot, Gio }), nay = '2026-12-31';
  const kq = x.xuLyCongViec([v('đang làm', '2026-12-28', '2027-01-10', '08:00'), v('trễ', '2026-12-20', '2026-12-30'), v('họp', '', nay, '14:00'), v('không giờ', '', nay), v('sắp', '2027-01-02', '2027-01-20', '10:00'), v('xa', '2027-01-15', '2027-01-16'), v('hạn chót', '2026-12-29', nay), v('trống', '', '')], nay, cd);
  assert.deepEqual(kq.mo.map((d) => d.Ten + ':' + d.toi), ['trễ:-1', 'họp:0', 'không giờ:0', 'đang làm:0', 'hạn chót:0', 'sắp:2', 'xa:15', 'trống:null']);
  assert.deepEqual(x.chiaNhom(kq.mo).map((n) => n.ten + ' ' + n.ds.length), ['Trễ hạn 1', 'Hôm nay 4', '7 ngày tới 1', 'Sau đó 1', 'Chưa có hạn 1']);
  assert.deepEqual(x.xuLyDaiNgay(kq.mo, nay, 8).map((c) => c.ds.length), [1, 4, 0, 1, 0, 0, 0, 0, 0]);
  assert.deepEqual(x.xuLyHanXa(kq.mo, 7).map((d) => d.Ten), ['xa']);
  assert.equal(x.xuLyHomNay(kq, nay).tong, 3, 'việc đang làm dở nhiều ngày không tính vào tiến độ hôm nay');
});
test('việc làm nhanh, để trống hạn: chưa tick thì hôm sau là trễ; việc có hạn riêng thì chưa', () => {
  const nhanh = chuanViec({ Ten: 'nhanh', NgayBatDau: '2026-12-31', HanChot: '', Gio: '09:00' }), dai = chuanViec({ Ten: 'dài', NgayBatDau: '2026-12-31', HanChot: '2027-01-10' });
  const xem = (nay) => x.xuLyCongViec([nhanh, dai], nay, cd).mo.map((v) => v.Ten + ':' + (v.muc === 'tre' ? 'trễ' : 'toi ' + v.toi));
  assert.deepEqual(xem('2026-12-31'), ['nhanh:toi 0', 'dài:toi 0']);
  assert.deepEqual(xem('2027-01-01'), ['nhanh:trễ', 'dài:toi 0']);
  assert.deepEqual(xem('2027-01-11'), ['nhanh:trễ', 'dài:trễ']);
});
test('ngày bắt đầu: hoãn dời ngày bắt đầu, hạn chỉ đổi khi bị vượt; áp dụng lại vẫn một kết quả', () => {
  const hoan = (d, hanMoi) => { const l = { hanMoi, soLanHoan: 1 }, a = { ...d, ...CACH_AP_DUNG.hoan(d, l) }; assert.deepEqual({ ...a, ...CACH_AP_DUNG.hoan(a, l) }, a); return [a.NgayBatDau, a.HanChot]; };
  const d = { NgayBatDau: '2027-01-02', HanChot: '2027-01-10' };
  assert.deepEqual(hoan(d, '2027-01-05'), ['2027-01-05', '2027-01-10']);
  assert.deepEqual(hoan(d, '2027-01-10'), ['', '2027-01-10']);
  assert.deepEqual(hoan(d, '2027-01-12'), ['', '2027-01-12']);
  assert.deepEqual(hoan({ HanChot: '2027-01-02' }, '2027-01-05'), [undefined, '2027-01-05'], 'việc trong ngày như cũ');
  assert.equal(dongNhatKy({ loai: 'hoan', hanMoi: '2027-01-05' }, d).HanCu, '2027-01-02');
  assert.deepEqual([['2027-01-02', ''], ['2027-01-02', '2027-01-02'], ['', '2027-01-02'], ['2027-01-02', '2027-01-03'], ['', '']].map(([NgayBatDau, HanChot]) => { const c = chuanViec({ NgayBatDau, HanChot }); return c.NgayBatDau + '|' + c.HanChot; }),
    ['|2027-01-02', '|2027-01-02', '|2027-01-02', '2027-01-02|2027-01-03', '|']);
});
test('ngày bắt đầu: việc lặp giữ đúng khoảng cách tới hạn, kể cả sau khi hoãn', () => {
  const dl = { trang: { CongViec: [{ _id: '1', Ten: 'a', NgayBatDau: '2027-01-07', HanChot: '2027-01-10', LapLai: 'Tháng', SoLanHoan: 0 }] } }, d = () => dl.trang.CongViec[0];
  const lam = (l) => apDungLenh(dl, { trang: 'CongViec', idDong: '1', ten: 'a', id: l.hanMoi, soLanHoan: 1, ...l }), sau = () => { const s = lanSau(d(), '1', '2027-01-10').dong; return [s.NgayBatDau, s.HanChot]; };
  assert.deepEqual(sau(), ['2027-02-07', '2027-02-10']);
  lam({ loai: 'hoan', hanMoi: '2027-01-09' }); assert.deepEqual(sau(), ['2027-02-07', '2027-02-10']);
  lam({ loai: 'hoan', hanMoi: '2027-01-12' }); assert.deepEqual(sau(), ['2027-02-07', '2027-02-10']);
  lam({ loai: 'sua', dong: { Ten: 'a', NgayBatDau: '2027-01-11', HanChot: '2027-01-12', LapLai: 'Tháng' } });
  assert.deepEqual([d().TruocHan, ...sau()], ['', '2027-02-09', '2027-02-10'], 'chỉ đổi ngày bắt đầu: hạn của chuỗi vẫn là ngày 10');
});
test('so khớp cột đầu trước khi ghi', () => {
  const l = { loai: 'sua', trang: 'CongViec', ten: 'cũ', dong: { Ten: 'mới' } };
  assert.ok(khopDong(l, { Ten: 'cũ' })); assert.ok(khopDong(l, { Ten: 'mới' })); assert.ok(!khopDong(l, { Ten: 'khác' }));
  assert.equal(dongNhatKy(l, {}), null);
});
test('nhật ký: mức trung bình mỗi ngày, cảm xúc hay gặp, gom theo ngày', () => {
  const kq = x.xuLyNhatKyNgay([
    { Ngay: '2026-12-21', Gio: '08:00', HoatDong: 'a', CamXuc: 'Vui', MucCamXuc: 4 }, { Ngay: '2026-12-21', Gio: '21:00', HoatDong: 'b', CamXuc: 'Mệt', MucCamXuc: 3 },
    { Ngay: '2026-12-19', HoatDong: 'c', CamXuc: 'Vui', MucCamXuc: '' }, { Ngay: '2026-12-01', HoatDong: 'd', CamXuc: 'Buồn', MucCamXuc: 1 }, { Ngay: '', HoatDong: 'e' }
  ], '2026-12-21');
  assert.deepEqual(kq.ngay.map((n) => n.muc), [null, null, null, null, null, null, 3.5]);
  assert.deepEqual([kq.soNgayGhi, kq.trungBinh, kq.homNayCo, kq.hayGap[0]], [2, 3.5, true, { ten: 'Vui', lan: 2 }]);
  assert.deepEqual(kq.theoNgay.map((g) => g.ngay + ':' + g.ds.map((d) => d.HoatDong).join('')), ['2026-12-21:ba', '2026-12-19:c', '2026-12-01:d']);
  assert.deepEqual([x.tenMucCamXuc(3.5), x.tenMucCamXuc(''), x.goiYCamXuc([{ CamXuc: 'Hồi hộp' }])[0]], ['Tốt', '', 'Hồi hộp']);
});
const lay = (kq, ten) => kq.mat.flatMap((m) => m.dong).find((d) => d.ten === ten);
test('báo cáo năm: năm đang chạy chỉ so đến cùng ngày năm trước', () => {
  const cv = (HanChot, NgayXong, them = {}) => ({ Ten: 'v', HanChot, NgayXong, TrangThai: NgayXong ? 'Xong' : 'Chưa làm', ...them });
  const trang = {
    CongViec: [cv('2026-01-10', '2026-01-10'), cv('2026-02-10', '2026-02-12'), cv('2026-06-30', '', { Gio: '08:00' }), cv('2026-06-30', '', { Gio: '20:00' }), cv('2026-05-01', '', { TrangThai: 'Hủy' }),
      cv('2025-01-10', '2025-01-09'), cv('2025-12-10', '2025-12-10')],
    NhatKy: [{ ThoiGian: '2026-01-05 08:00', HanhDong: 'Hoãn' }],
    TaiChinh: [['2026-01', 'Thu', 'Lương', 10], ['2026-06', 'Thu', 'Tech', 5], ['2026-06', 'Chi', 'Khác', 20], ['2025-01', 'Thu', 'Lương', 8], ['2025-07', 'Thu', 'Lương', 99], ['2025-06', 'Chi', 'Ăn uống', 3]].map(([Thang, Loai, Nhom, SoTien]) => ({ Thang, Loai, Nhom, SoTien })),
    SucKhoe: [{ Ngay: '2026-01-02', Loai: 'Đi bộ', Km: 1.1, Phut: 20 }, { Ngay: '2026-01-03', Loai: 'Ngủ', Phut: 480 }, { Ngay: '2025-06-01', Loai: 'Chạy', Km: 9, Phut: 90 }]
  };
  const kq = xuLyNam(trang, 2026, '2026-06-30 12:00'), so = (t) => { const d = lay(kq, t); return [d.nay, d.truoc, d.lech]; };
  assert.deepEqual(so('Việc đã xong'), [2, 1, 1]);
  assert.deepEqual(so('Đúng hạn'), [33, 100, -67]); // việc 20:00 chưa tới giờ nên chưa tính trễ
  assert.deepEqual(so('Lần hoãn'), [1, null, null]);
  assert.deepEqual(so('Tổng thu'), [15, 8, 7]);
  assert.deepEqual(so('Thu ngoài lương'), [5, 0, 5]);
  assert.deepEqual(so('Còn lại'), [-5, 5, -10]);
  assert.deepEqual(so('Buổi tập'), [1, 1, 0]);
  assert.equal(lay(kq, 'Phút tập').ghiTu, '2025 mới ghi từ 1/6');
  assert.deepEqual(kq.nhomChi.map((g) => g.ten), ['Ăn uống', 'Khác']);
  assert.deepEqual([kq.hon, kq.kem], [['Việc đã xong', 'Tổng thu', 'Thu ngoài lương'], ['Đúng hạn', 'Còn lại']]); // phút tập năm trước ghi thiếu, không chê
});
test('báo cáo năm: năm đã hết tính trọn năm, không có dữ liệu thì không so', () => {
  const trang = { CongViec: [{ HanChot: '2025-12-30', NgayXong: '2026-01-02', TrangThai: 'Xong' }], ThanhQua: [{ Tuan: '2025-12-29', VanDeDaGiaiQuyet: 'a\nb', GioTapTrungSau: 2 }],
    NhatKyNgay: [['2025-03-01', 1], ['2025-03-01', 3], ['2025-03-02', 5]].map(([Ngay, MucCamXuc]) => ({ Ngay, MucCamXuc })) };
  const kq = xuLyNam(trang, 2025, '2026-06-30 12:00');
  assert.deepEqual([lay(kq, 'Đúng hạn').nay, lay(kq, 'Việc đã xong').nay, lay(kq, 'Vấn đề đã giải quyết').nay, lay(kq, 'Cảm xúc trung bình').nay], [0, 0, 2, 3.5]);
  assert.deepEqual([kq.den, kq.coNay, kq.coTruoc, kq.hon, kq.kem], ['2025-12-31', true, false, [], []]);
  assert.equal(xuLyNam({}, 2025, '2026-06-30 12:00').coNay, false);
});
