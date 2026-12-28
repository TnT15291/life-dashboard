// Định nghĩa dữ liệu và các lệnh ghi. Không đụng mạng hay màn hình, nên kiểm tra được bằng npm test.

// Tên cột giống dòng 1 của Sheet. Cột đầu dùng để so khớp trước khi ghi.
export const COT = {
  CongViec: ['Ten', 'Nhom', 'DiaBan', 'HanChot', 'TrangThai', 'GhiChu', 'UserId', 'SoLanHoan', 'Gio', 'NgayXong'],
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

/** Mỗi lệnh trả về các cột cần đổi của đúng một dòng. Dùng chung cho màn hình và Firestore.
 *  soLanHoan là số đã tính sẵn, nên áp dụng lại lệnh nhiều lần vẫn ra một kết quả. */
export const CACH_AP_DUNG = {
  xong: (d, l) => ({ TrangThai: 'Xong', NgayXong: l.ngay }),
  hoan: (d, l) => ({ HanChot: l.hanMoi, SoLanHoan: l.soLanHoan }),
  huy: () => ({ TrangThai: 'Hủy', NgayXong: '' }),
  molai: (d, l) => ({ TrangThai: l.trangThaiCu || 'Chưa làm', NgayXong: '' }),
  danhDau: (d, l) => ({ Xong: l.xong }),
  chotYTuong: (d, l) => ({ TrangThai: l.trangThai, NgayChot: l.trangThai ? l.ngay : '' }),
  sua: (d, l) => l.dong
};
const TEN_NHAT_KY = { xong: 'Xong', hoan: 'Hoãn', huy: 'Hủy', molai: 'Mở lại' };

/** Dòng NhatKy kèm theo Xong, Hoãn, Hủy, Mở lại. Lệnh khác trả về null. */
export function dongNhatKy(l, d) {
  if (!TEN_NHAT_KY[l.loai]) return null;
  return {
    ThoiGian: l.thoiGian, HanhDong: TEN_NHAT_KY[l.loai], Ten: d.Ten, Nhom: d.Nhom || '', DiaBan: d.DiaBan || '',
    HanCu: d.HanChot || '', HanMoi: l.loai === 'hoan' ? l.hanMoi : '', GhiChu: l.ghiChu || '', UserId: ''
  };
}

/** Dòng mới đủ mọi cột (thiếu thì để trống), để bản sao ra Sheet không lệch. */
export function dongDayDu(trang, dong) {
  const kq = {};
  COT[trang].forEach((c) => { kq[c] = dong[c] ?? ''; });
  return kq;
}

/** Các ô người dùng đã đổi trong form Sửa. Chỉ gửi những ô này, để không đè lên cột vừa đổi ở nơi khác. */
export const cotDaDoi = (cu, moi) => Object.fromEntries(Object.entries(moi).filter(([c, v]) => v !== (cu[c] ?? '')));

export const THUNG_RAC = 'ThungRac'; // app chỉ ghi vào, không đọc được; Claude xem và khôi phục
/** Dòng bị xóa, chép vào thùng rác kèm trang gốc và lúc xóa. */
export const dongThungRac = (l, d) => ({ ...d, _trang: l.trang, _xoaLuc: l.thoiGian });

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
