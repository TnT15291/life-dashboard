// Chạy: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import * as x from '../public/js/xuly.js';
import { CACH_AP_DUNG, cotDaDoi, apDungLenh, khopDong, dongNhatKy } from '../public/js/lenh.js';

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
test('so khớp cột đầu trước khi ghi', () => {
  const l = { loai: 'sua', trang: 'CongViec', ten: 'cũ', dong: { Ten: 'mới' } };
  assert.ok(khopDong(l, { Ten: 'cũ' })); assert.ok(khopDong(l, { Ten: 'mới' })); assert.ok(!khopDong(l, { Ten: 'khác' }));
  assert.equal(dongNhatKy(l, {}), null);
});
test('form Sửa chỉ gửi ô đã đổi, không đè cột vừa đổi ở nơi khác', () => {
  const luc = { Ten: 'a', HanChot: '2026-12-20', SoLanHoan: 1 }; // Gio chưa có trong dòng, form trả về ''
  assert.deepEqual(cotDaDoi(luc, { Ten: 'a', HanChot: '2026-12-20', Gio: '' }), {});
  const dong = cotDaDoi(luc, { Ten: 'a', HanChot: '2026-12-20', Gio: '09:00' });
  assert.deepEqual(dong, { Gio: '09:00' });
  const l = { loai: 'sua', trang: 'CongViec', ten: 'a', dong }, moi = { ...luc, HanChot: '2026-12-25' };
  assert.ok(khopDong(l, moi)); assert.ok(!khopDong(l, { Ten: 'khác' }));
  assert.deepEqual({ ...moi, ...CACH_AP_DUNG.sua(moi, l) }, { ...moi, Gio: '09:00' });
  assert.deepEqual(cotDaDoi({ GhiChu: 'x', Km: 2 }, { GhiChu: '', Km: 2 }), { GhiChu: '' });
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
