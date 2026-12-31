// Nạp dữ liệu GIẢ vào bộ giả lập Firebase trên máy. Chạy qua npm run dev, không chạy tay.
import { readFileSync } from 'node:fs';
import { dongDayDu } from '../public/js/lenh.js';
import { raNgay, congNgay, thuHai } from '../public/js/xuly.js';

const may = process.env.FIRESTORE_EMULATOR_HOST;
if (!may) { console.error('Chỉ chạy trong bộ giả lập: npm run dev'); process.exit(1); }
const DU_AN = 'demo-dashboard', EMAIL_THU = 'chu@example.com';
const goi = async (duong, method, body) => {
  const r = await fetch('http://' + may + duong, { method, headers: { authorization: 'Bearer owner', 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(duong + ' ' + r.status + ' ' + await r.text());
};

// Dùng đúng firestore.rules thật, chỉ đổi Gmail chủ app thành email giả.
const luat = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8').replace(/(email\.lower\(\) == )'[^']*'/, "$1'" + EMAIL_THU + "'");
if (!luat.includes(EMAIL_THU)) throw new Error('Không tìm thấy dòng Gmail trong firestore.rules');
await goi('/emulator/v1/projects/' + DU_AN + ':securityRules', 'PUT', { rules: { files: [{ name: 'firestore.rules', content: luat }] } });

const nay = raNgay(new Date()), n = (k) => congNgay(nay, k), thang = nay.slice(0, 7), t2 = thuHai(nay);
const thangTruoc = n(-Number(nay.slice(8))).slice(0, 7);
const cv = (Ten, Nhom, DiaBan, han, them = {}) => ({ Ten, Nhom, DiaBan, HanChot: han === null ? '' : n(han), TrangThai: 'Chưa làm', SoLanHoan: 0, ...them });
const MAU = {
  CongViec: [
    cv('Gửi số liệu tháng cho văn phòng', 'Công việc', '', -2, { SoLanHoan: 3 }),
    cv('Gọi lại cho thôn Đông', 'Công việc', 'Xã A', -1, { SoLanHoan: 1 }),
    cv('Viết báo cáo tuần', 'Công việc', '', 0, { Gio: '09:00' }),
    cv('Họp giao ban', 'Công việc', '', 0, { Gio: '14:00' }),
    cv('Sửa vòi nước bếp', 'Đời sống hằng ngày', '', 0),
    cv('Kiểm tra hồ sơ xã B', 'Công việc', 'Xã B', 1, { Gio: '08:30' }),
    cv('Đặt lịch khám răng', 'Đời sống hằng ngày', '', 1, { SoLanHoan: 2 }),
    cv('Thu thập yêu cầu app đặt hàng', 'Dự án', '', 3, { TrangThai: 'Thu thập yêu cầu', GhiChu: 'Hỏi khách về cách tính công nợ' }),
    cv('Đi xã C lấy mẫu phiếu', 'Công việc', 'Xã C', 3),
    cv('Gặp tổ dân phố', 'Công việc', 'Xã A', 4),
    cv('Tổng hợp phiếu khảo sát', 'Khảo sát', 'Xã A', 6),
    cv('Soạn kế hoạch quý', 'Công việc', '', 8),
    cv('Dựng bản thử app đặt hàng', 'Dự án', '', 12, { TrangThai: 'Đang làm' }),
    cv('Đóng tiền nhà', 'Đời sống hằng ngày', '', 2, { LapLai: 'Tháng' }),
    cv('Lập hồ sơ thiết bị', 'Công việc', '', 9, { NgayBatDau: n(-1), Gio: '10:00' }),
    cv('Dọn ổ đĩa ảnh cũ', 'Đời sống hằng ngày', '', null),
    cv('Nộp phiếu xã C', 'Công việc', 'Xã C', -3, { TrangThai: 'Xong', NgayXong: n(-3) }),
    cv('Báo cáo tuần trước', 'Công việc', '', -7, { TrangThai: 'Xong', NgayXong: n(-6) }),
    cv('Đóng tiền điện', 'Đời sống hằng ngày', '', -5, { TrangThai: 'Xong', NgayXong: n(-5) })
  ],
  Viec: [['Tự động hóa báo cáo tuần', 'Báo cáo', 5, 4, 4, 3], ['Học Firestore cơ bản', 'Dự án', 4, 2, 4, 2], ['Sắp xếp lại hồ sơ khảo sát', 'Khảo sát', 4, 3, 3, 4], ['Viết blog kỹ thuật', 'Cá nhân', 3, 1, 4, 4], ['Đổi gói internet', 'Cá nhân', '', '', '', '']]
    .map(([Ten, Nhom, AnhHuong, KhanCap, PhuHop, CongSuc]) => ({ Ten, Nhom, AnhHuong, KhanCap, PhuHop, CongSuc, Xong: false }))
    .concat({ Ten: 'Lập danh bạ chung', Nhom: 'Khảo sát', AnhHuong: 4, KhanCap: 3, PhuHop: 4, CongSuc: 1, Xong: true }),
  YTuong: [['App nhắc lịch tưới cây', 3, 2, 4, 3], ['Bán mẫu bảng tính quản lý xưởng', 4, 3, 5, 3], ['Kênh hướng dẫn bảng tính', 3, 1, 3, 5]]
    .map(([Ten, AnhHuong, KhanCap, PhuHop, CongSuc], i) => ({ Ten, AnhHuong, KhanCap, PhuHop, CongSuc, NgayCham: n(-i * 3) }))
    .concat({ Ten: 'Làm podcast', AnhHuong: 2, KhanCap: 1, PhuHop: 2, CongSuc: 5, NgayCham: n(-12), TrangThai: 'Gạt bỏ', NgayChot: n(-10) }),
  TaiChinh: [[thang, 'Thu', 'Lương', 12000000, 'Lương tháng'], [thang, 'Thu', 'Tech', 3500000, 'App cho khách'], [thang, 'Chi', 'Chi phí sinh hoạt', 4200000, 'Nhà, điện, nước'], [thang, 'Chi', 'Ăn uống', 1850000, 'Đi chợ'], [thang, 'Chi', 'Giải trí', 320000, 'Cà phê'], [thang, 'Chi', 'Khác', 600000, 'Sửa xe'],
    [thangTruoc, 'Thu', 'Lương', 12000000, 'Lương tháng'], [thangTruoc, 'Chi', 'Chi phí sinh hoạt', 4600000, 'Nhà, điện, nước'], [thangTruoc, 'Chi', 'Ăn uống', 2400000, 'Đi chợ']]
    .map(([Thang, Loai, Nhom, SoTien, ChiTiet]) => ({ Thang, Loai, Nhom, SoTien, ChiTiet })),
  SucKhoe: [[0, 'Đi bộ', 3.2, 40], [-1, 'Chạy bộ', 4, 28], [-3, 'Đi bộ', 2.5, 30], [-5, 'Đạp xe', 12, 50], [-9, 'Đi bộ', 3, 36]].map(([k, Loai, Km, Phut]) => ({ Ngay: n(k), Loai, Km, Phut })),
  GioTietKiem: [['Viết báo cáo tuần', 90, 25, 1], ['Soạn tin nhắn cho khách', 15, 5, 6]].map(([Viec, PhutTruocKhiCoAI, PhutCoAI, SoLanMoiTuan]) => ({ Viec, PhutTruocKhiCoAI, PhutCoAI, SoLanMoiTuan })),
  ThanhQua: [[0, 'Bỏ được bước chép tay số liệu tháng', 5, 1], [-7, 'Chốt xong cách tính giá với khách', 8, 2], [-14, 'Dọn hết việc tồn của tháng trước', 3, 0]].map(([k, GhiChu, GioTapTrungSau, YTuongGatBo]) => ({ Tuan: congNgay(t2, k), GhiChu, VanDeDaGiaiQuyet: 1, GioTapTrungSau, YTuongGatBo })),
  NhatKyNgay: [[0, '07:30', 'Chạy bộ quanh hồ', 'Hào hứng', 4, 'Công viên'], [-1, '21:00', 'Họp muộn, về nhà mệt', 'Mệt', 2, ''], [-1, '12:15', 'Ăn trưa với đồng nghiệp', 'Vui', 4, 'Quán cơm gần cơ quan'],
    [-2, '20:30', 'Đọc sách', 'Bình yên', 5, 'Nhà'], [-4, '18:00', 'Sửa xong bản thử app', 'Vui', 4, '']]
    .map(([k, Gio, HoatDong, CamXuc, MucCamXuc, ViTri]) => ({ Ngay: n(k), Gio, HoatDong, CamXuc, MucCamXuc, ViTri })),
  NhatKy: [{ ThoiGian: n(-3) + ' 16:20', HanhDong: 'Xong', Ten: 'Nộp phiếu xã C', Nhom: 'Khảo sát', DiaBan: 'Xã C', HanCu: n(-3) }],
  CaiDat: [['NguongLamGap', 15], ['NguongLenLich', 6], ['SoNgayBaoDo', 3], ['PhutLamMoi', 5]].map(([Ten, GiaTri]) => ({ Ten, GiaTri }))
};
// Năm trước, để thử báo cáo năm.
const namTruoc = Number(nay.slice(0, 4)) - 1, luiNam = (thg, ng) => namTruoc + '-' + String(thg).padStart(2, '0') + '-' + String(ng).padStart(2, '0');
for (let m = 1; m <= 12; m++) {
  MAU.TaiChinh.push(...[['Thu', 'Lương', 11000000], ['Chi', 'Chi phí sinh hoạt', 4500000], ['Chi', 'Ăn uống', 2100000], ['Chi', 'Giải trí', 500000]].map(([Loai, Nhom, SoTien]) => ({ Thang: luiNam(m, 1).slice(0, 7), Loai, Nhom, SoTien })));
  MAU.CongViec.push({ Ten: 'Báo cáo tháng ' + m + '/' + namTruoc, Nhom: 'Báo cáo', HanChot: luiNam(m, 20), TrangThai: 'Xong', NgayXong: luiNam(m, m % 3 ? 19 : 22), SoLanHoan: 0 });
  MAU.SucKhoe.push({ Ngay: luiNam(m, 10), Loai: 'Chạy bộ', Km: 3, Phut: 25 });
  MAU.NhatKyNgay.push({ Ngay: luiNam(m, 15), Gio: '20:00', HoatDong: 'Đọc sách', CamXuc: 'Bình yên', MucCamXuc: 3 });
}
const giaTri = (v) => typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { doubleValue: v } : { stringValue: String(v) };
// Người dùng khác, để thử bảng quản lý trong Cài đặt.
const KHACH = [['an', 'an@example.com', 'An', 34, 412, 200, false, 0], ['binh', 'binh@example.com', 'Bình', 50, 903, 50, false, 0], ['cuong', 'cuong@example.com', '', 7, 7, 200, true, -4]];
const goc = 'projects/' + DU_AN + '/databases/(default)/documents';
const writes = Object.entries(MAU).flatMap(([t, ds]) => ds.map((d, i) => ({
  update: { name: goc + '/' + t + '/mau' + String(i).padStart(3, '0'), fields: Object.fromEntries(Object.entries(dongDayDu(t, d)).map(([k, v]) => [k, giaTri(v)])) }
})));
KHACH.forEach(([uid, Email, Ten, SoLuot, TongLuot, HanMuc, Chan, k]) => {
  const luc = (n) => ({ timestampValue: new Date(Date.now() + n * 864e5).toISOString() }), nguyen = (v) => ({ integerValue: String(v) }), ten = goc + '/NguoiDung/' + uid;
  writes.push({ update: { name: ten, fields: { Email: giaTri(Email), Ten: giaTri(Ten), TaoLuc: luc(-30), LanCuoi: luc(k), SoLuot: nguyen(SoLuot), TongLuot: nguyen(TongLuot), HanMuc: nguyen(HanMuc), Chan: giaTri(Chan) } } },
    { update: { name: ten + '/CongViec/mau000', fields: { Ten: giaTri('Việc của ' + Email) } } });
});
await goi('/v1/' + goc + ':commit', 'POST', { writes });
console.log('Đã nạp ' + writes.length + ' dòng dữ liệu giả.');
if (process.argv.includes('--giu')) { console.log('\n  Mở app: http://localhost:5050   (Ctrl+C để tắt)\n'); setInterval(() => {}, 1 << 30); }
