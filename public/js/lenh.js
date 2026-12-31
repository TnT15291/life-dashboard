// Định nghĩa dữ liệu và các lệnh ghi. Không đụng mạng hay màn hình, nên kiểm tra được bằng npm test.

import { hanLanSau, ngayBatDau, cachNgay, congNgay } from './xuly.js';

// Tên cột giống dòng 1 của Sheet. Cột đầu dùng để so khớp trước khi ghi.
// CongViec: LapLai là '' (một lần), Tuần, Tháng hoặc Năm. NgayGoc là hạn gốc của việc lặp, chỉ có khi hạn đang lệch gốc (đã hoãn, hoặc tháng thiếu ngày).
// NgayBatDau: ngày việc bắt đầu hiện và nhắc, chỉ có khi khác HanChot. Gio là giờ nhắc của ngày bắt đầu. HanChot chỉ để tính trễ.
// TruocHan: việc lặp đã hoãn thì nhớ số ngày bắt đầu trước hạn lúc đầu, để lần sau không bị lệch theo.
export const COT = {
  CongViec: ['Ten', 'Nhom', 'DiaBan', 'HanChot', 'TrangThai', 'GhiChu', 'UserId', 'SoLanHoan', 'Gio', 'NgayXong', 'LapLai', 'NgayGoc', 'NgayBatDau', 'TruocHan'],
  Viec: ['Ten', 'Nhom', 'AnhHuong', 'KhanCap', 'PhuHop', 'CongSuc', 'Xong', 'UserId'],
  YTuong: ['Ten', 'AnhHuong', 'KhanCap', 'PhuHop', 'CongSuc', 'NgayCham', 'UserId', 'TrangThai', 'NgayChot'],
  TaiChinh: ['Thang', 'Loai', 'Nhom', 'SoTien', 'GhiChu', 'UserId', 'ChiTiet'],
  SucKhoe: ['Ngay', 'Loai', 'Km', 'Phut', 'GhiChu', 'UserId'],
  GioTietKiem: ['Viec', 'PhutTruocKhiCoAI', 'PhutCoAI', 'SoLanMoiTuan', 'UserId'],
  ThanhQua: ['Tuan', 'VanDeDaGiaiQuyet', 'GioTapTrungSau', 'YTuongGatBo', 'GhiChu', 'UserId'],
  NhatKyNgay: ['Ngay', 'Gio', 'HoatDong', 'CamXuc', 'MucCamXuc', 'ViTri', 'GhiChu', 'UserId'],
  NhatKy: ['ThoiGian', 'HanhDong', 'Ten', 'Nhom', 'DiaBan', 'HanCu', 'HanMoi', 'GhiChu', 'UserId'],
  CaiDat: ['Ten', 'GiaTri']
};

const co = (v) => v !== undefined && v !== null && v !== '';
/** Số ngày việc bắt đầu trước hạn. */
const truocHan = (d) => co(d.TruocHan) ? Number(d.TruocHan) : co(d.NgayBatDau) && co(d.HanChot) ? cachNgay(d.NgayBatDau, d.HanChot) : 0;
/** Việc chỉ ghi ngày bắt đầu là việc làm trong ngày, hạn trùng ngày đó. Gọi trước khi thêm hoặc sửa hai cột này. */
export function chuanViec(d) {
  const HanChot = d.HanChot || d.NgayBatDau || '';
  return { ...d, HanChot, NgayBatDau: d.NgayBatDau && d.NgayBatDau !== HanChot ? d.NgayBatDau : '' };
}
/** Hoãn là dời ngày bắt đầu. Hạn đứng yên, trừ khi ngày mới đã tới hoặc vượt hạn. */
function hoanViec(d, l) {
  const conHan = co(d.NgayBatDau) && l.hanMoi < d.HanChot;
  return {
    HanChot: conHan ? d.HanChot : l.hanMoi, SoLanHoan: l.soLanHoan, ...(co(d.NgayBatDau) && { NgayBatDau: conHan ? l.hanMoi : '' }),
    ...(d.LapLai && { NgayGoc: d.NgayGoc || d.HanChot || '', ...(co(d.NgayBatDau) && { TruocHan: truocHan(d) }) })
  };
}
/** Sửa ngày hoặc kiểu lặp là dời cả chuỗi, nên bỏ các mốc gốc đã nhớ. Hoãn thì chỉ dời lần này. */
function suaDong(d, l) {
  const doi = (...cot) => cot.some((c) => c in l.dong && l.dong[c] !== (d[c] ?? ''));
  return { ...l.dong, ...(d.NgayGoc && doi('HanChot', 'LapLai') && { NgayGoc: '' }), ...(co(d.TruocHan) && doi('HanChot', 'LapLai', 'NgayBatDau') && { TruocHan: '' }) };
}

/** Mỗi lệnh trả về các cột cần đổi của đúng một dòng. Dùng chung cho màn hình và Firestore.
 *  soLanHoan là số đã tính sẵn, nên áp dụng lại lệnh nhiều lần vẫn ra một kết quả. */
export const CACH_AP_DUNG = {
  xong: (d, l) => ({ TrangThai: 'Xong', NgayXong: l.ngay }),
  hoan: hoanViec,
  huy: () => ({ TrangThai: 'Hủy', NgayXong: '' }),
  molai: (d, l) => ({ TrangThai: l.trangThaiCu || 'Chưa làm', NgayXong: '' }),
  danhDau: (d, l) => ({ Xong: l.xong }),
  chotYTuong: (d, l) => ({ TrangThai: l.trangThai, NgayChot: l.trangThai ? l.ngay : '' }),
  sua: suaDong
};
const TEN_NHAT_KY = { xong: 'Xong', hoan: 'Hoãn', huy: 'Hủy', molai: 'Mở lại' };

/** Dòng NhatKy kèm theo Xong, Hoãn, Hủy, Mở lại. Lệnh khác trả về null. */
export function dongNhatKy(l, d) {
  if (!TEN_NHAT_KY[l.loai]) return null;
  return {
    ThoiGian: l.thoiGian, HanhDong: TEN_NHAT_KY[l.loai], Ten: d.Ten, Nhom: d.Nhom || '', DiaBan: d.DiaBan || '',
    HanCu: l.loai === 'hoan' ? ngayBatDau(d) : d.HanChot || '', HanMoi: l.loai === 'hoan' ? l.hanMoi : '', GhiChu: l.ghiChu || '', UserId: ''
  };
}

/** Dòng mới đủ mọi cột (thiếu thì để trống), để bản sao ra Sheet không lệch. */
export function dongDayDu(trang, dong) {
  const kq = {};
  COT[trang].forEach((c) => { kq[c] = dong[c] ?? ''; });
  return kq;
}

/** Lần sau của một việc lặp lại, thêm bằng lệnh 'them' riêng khi lần này xong hoặc bỏ. Không lặp thì trả về null.
 *  Mã dòng suy từ mã lần này, nên mỗi lần chỉ có đúng một lần sau dù bấm lại hay bấm ở hai máy. */
export function lanSau(d, id, homNay) {
  const sau = hanLanSau(d, homNay);
  if (!sau) return null;
  const truoc = truocHan(d), [, goc, so] = id.match(/^(.*?)(?:_(\d+))?$/);
  return { id: goc + '_' + ((Number(so) || 1) + 1), dong: { Ten: d.Ten, Nhom: d.Nhom, DiaBan: d.DiaBan, HanChot: sau.han, Gio: d.Gio, TrangThai: 'Chưa làm', GhiChu: d.GhiChu, SoLanHoan: 0, LapLai: d.LapLai, NgayGoc: sau.goc, NgayBatDau: truoc > 0 ? congNgay(sau.han, -truoc) : '' } };
}

/** So cột đầu với lúc người dùng bấm. Khi sửa, dòng đã mang tên mới cũng là khớp (gửi lại sau khi mất mạng). */
export function khopDong(l, d) {
  const khoa = COT[l.trang][0];
  return d[khoa] === l.ten || (l.loai === 'sua' && d[khoa] === l.dong[khoa]);
}

/** Đổi dữ liệu trên màn hình. */
export function apDungLenh(duLieu, l) {
  const ds = duLieu.trang[l.trang] || (duLieu.trang[l.trang] = []);
  const i = ds.findIndex((d) => d._id === l.idDong);
  if (l.loai === 'them') { if (i < 0) ds.push({ ...dongDayDu(l.trang, l.dong), _id: l.idDong }); return; }
  if (i < 0) return;
  if (l.loai === 'xoa') { ds.splice(i, 1); return; }
  const nk = dongNhatKy(l, ds[i]), nhatKy = duLieu.trang.NhatKy || (duLieu.trang.NhatKy = []);
  if (nk && !nhatKy.some((d) => d._id === l.id)) nhatKy.unshift({ ...nk, _id: l.id });
  ds[i] = { ...ds[i], ...CACH_AP_DUNG[l.loai](ds[i], l) };
}
