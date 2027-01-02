// Tính toán từ mảng dòng. Không đụng mạng hay màn hình.
const pad = (n) => String(n).padStart(2, '0');
export const raNgay = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const raNgayGio = (d) => raNgay(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
export const tuNgay = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const congNgay = (s, n) => { const d = tuNgay(s); d.setDate(d.getDate() + n); return raNgay(d); };
export const cachNgay = (a, b) => Math.round((tuNgay(b) - tuNgay(a)) / 864e5);
export const thuHai = (s) => congNgay(s, -((tuNgay(s).getDay() + 6) % 7));
const so = (v) => Number(v) || 0;
const laNgay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

// Nhóm của việc. Giữ đúng tên "Dự án": XuatBoNho.gs đếm số dự án đang mở theo tên này.
export const NHOM_VIEC = ['Công việc', 'Đời sống hằng ngày', 'Dự án', 'Khác'];
/** Kiểu lặp lại của việc: giá trị ở cột LapLai và tên để đọc. Trống là một lần. */
export const TEN_LAP = { 'Tuần': 'Hằng tuần', 'Tháng': 'Hằng tháng', 'Năm': 'Hằng năm' };
/** Ngày goc cộng n tuần, tháng hoặc năm. Tháng không có ngày đó thì lấy ngày cuối tháng (31/1 thành 28/2). */
function congKy(goc, lap, n) {
  if (lap === 'Tuần') return congNgay(goc, 7 * n);
  const [y, m, d] = goc.split('-').map(Number), thang = m - 1 + n * (lap === 'Năm' ? 12 : 1);
  return raNgay(new Date(y, thang, Math.min(d, new Date(y, thang + 1, 0).getDate())));
}
/** Hạn của lần sau: kỳ đầu tiên sau hạn hiện tại và không nằm trước homNay. Tính từ NgayGoc nên hoãn một lần không làm lệch các lần sau.
 *  Không lặp hoặc chưa có hạn thì trả về null. */
export function hanLanSau(v, homNay) {
  if (!Object.hasOwn(TEN_LAP, v.LapLai || '') || !laNgay(v.HanChot)) return null;
  const goc = laNgay(v.NgayGoc) ? v.NgayGoc : v.HanChot;
  let n = 1, han;
  do han = congKy(goc, v.LapLai, n++); while (han <= v.HanChot || han < homNay);
  return { han, goc: han.slice(8) === goc.slice(8) || v.LapLai === 'Tuần' ? '' : goc }; // chỉ nhớ gốc khi ngày bị lùi về cuối tháng
}
/** Ngày việc bắt đầu hiện và nhắc. Không ghi riêng thì chính là ngày hạn. */
export const ngayBatDau = (v) => laNgay(v.NgayBatDau) ? v.NgayBatDau : v.HanChot || '';
const DONG = ['Xong', 'Hủy'];

const gioXep = (v) => v.daBatDau ? '99' : v.Gio || '98'; // việc bắt đầu từ hôm trước xếp sau việc của hôm nay

export function docCaiDat(rows = []) {
  const kq = { NguongLamGap: 15, NguongLenLich: 6, SoNgayBaoDo: 3, PhutLamMoi: 5 };
  rows.forEach((r) => { if (r.Ten in kq && so(r.GiaTri) > 0) kq[r.Ten] = so(r.GiaTri); });
  return kq;
}

/** Việc đang mở theo ngày hiện, việc đã đóng, và tỉ lệ đúng hạn 30 ngày.
 *  conLai: số ngày tới hạn, chỉ để biết trễ. toi: số ngày tới lúc hiện (âm là trễ hạn, 0 là hôm nay, kể cả việc đã bắt đầu mà chưa tới hạn). */
export function xuLyCongViec(rows = [], homNay, cd) {
  const mo = rows.filter((r) => !DONG.includes(r.TrangThai)).map((r) => {
    const conLai = laNgay(r.HanChot) ? cachNgay(homNay, r.HanChot) : null;
    const bd = ngayBatDau(r), denBD = laNgay(bd) ? cachNgay(homNay, bd) : null, tre = conLai !== null && conLai < 0;
    return { ...r, conLai, toi: tre ? conLai : denBD === null ? null : Math.max(0, denBD), daBatDau: !tre && denBD !== null && denBD < 0, muc: conLai === null ? 'khongHan' : conLai < 0 ? 'tre' : conLai <= cd.SoNgayBaoDo ? 'gap' : 'thuong' };
  }).sort((a, b) => (a.toi ?? 1e6) - (b.toi ?? 1e6) || gioXep(a).localeCompare(gioXep(b)));
  const dong = rows.filter((r) => DONG.includes(r.TrangThai)).sort((a, b) => (b.NgayXong || b.HanChot || '').localeCompare(a.NgayXong || a.HanChot || ''));
  const xong30 = dong.filter((r) => r.TrangThai === 'Xong' && laNgay(r.NgayXong) && laNgay(r.HanChot) && cachNgay(r.NgayXong, homNay) <= 30);
  const tuan = homNay && thuHai(homNay);
  return {
    mo, dong,
    xongTuanNay: dong.filter((r) => r.TrangThai === 'Xong' && laNgay(r.NgayXong) && r.NgayXong >= tuan).length,
    dungHan: xong30.length ? { dung: xong30.filter((r) => r.NgayXong <= r.HanChot).length, tong: xong30.length } : null
  };
}

/** Màn hình Hôm nay: tiến độ, số việc trễ, việc nên làm tiếp (hôm nay trước, rồi việc trễ, rồi việc gần nhất).
 *  Việc kéo dài nhiều ngày chỉ tính vào tiến độ ở ngày bắt đầu và ngày hạn. */
export function xuLyHomNay({ mo, dong }, homNay) {
  const nay = mo.filter((v) => v.toi === 0), tre = mo.filter((v) => v.muc === 'tre');
  const xong = dong.filter((v) => v.TrangThai === 'Xong' && v.NgayXong === homNay).length;
  const tiep = nay[0] || tre[0] || mo[0] || null;
  return { xong, tong: xong + nay.filter((v) => !v.daBatDau || v.conLai === 0).length, tre: tre.length, tiep, con: nay.filter((v) => v !== tiep) };
}

/** Nhóm việc để đọc từ trên xuống. */
export function chiaNhom(mo) {
  const nhom = [['Trễ hạn', (c) => c !== null && c < 0], ['Hôm nay', (c) => c === 0], ['Ngày mai', (c) => c === 1],
    ['7 ngày tới', (c) => c > 1 && c <= 7], ['Sau đó', (c) => c > 7], ['Chưa có hạn', (c) => c === null]];
  return nhom.map(([ten, f]) => ({ ten, ds: mo.filter((v) => f(v.toi)) })).filter((n) => n.ds.length);
}

/** Dải ngày: cột trễ, rồi soNgay ngày kể từ hôm nay. */
export function xuLyDaiNgay(mo, homNay, soNgay) {
  const cot = [{ khoa: 'tre', ds: mo.filter((v) => v.muc === 'tre') }];
  for (let i = 0; i < soNgay; i++) cot.push({ khoa: congNgay(homNay, i), ds: mo.filter((v) => v.toi === i) });
  return cot;
}

/** Việc hiện sau hơn soNgay ngày nữa, gần đứng trước (mo đã xếp sẵn). Không gồm việc chưa có hạn. */
export const xuLyHanXa = (mo, soNgay) => mo.filter((v) => v.toi !== null && v.toi > soNgay);

/** Điểm giống cột Diem trong Sheet: Ảnh hưởng x Khẩn cấp x Phù hợp / Công sức. Thiếu số nào thì chưa có điểm. */
export function tinhDiem(r) {
  const [a, k, p, c] = [so(r.AnhHuong), so(r.KhanCap), so(r.PhuHop), so(r.CongSuc)];
  return a && k && p && c ? Math.round(a * k * p / c * 10) / 10 : null;
}
export const nhomUuTien = (diem, cd) => diem === null ? 'Chưa chấm' : diem >= cd.NguongLamGap ? 'Làm gấp' : diem >= cd.NguongLenLich ? 'Lên lịch' : 'Để sau';

/** Việc đang mở trải ra bao nhiêu nhóm; việc nào bị hoãn nhiều. */
export function xuLyDanTrai(mo) {
  const dem = (cot) => {
    const m = new Map();
    mo.forEach((v) => { const k = v[cot] || ''; if (!m.has(k)) m.set(k, []); m.get(k).push(v); });
    return [...m].map(([ten, ds]) => ({ ten: ten || 'Chưa xếp nhóm', ds })).sort((a, b) => b.ds.length - a.ds.length);
  };
  return { nhom: dem('Nhom'), hoanNhieu: mo.filter((v) => so(v.SoLanHoan) >= 2).sort((a, b) => so(b.SoLanHoan) - so(a.SoLanHoan)) };
}

export function xuLyYTuong(rows = [], cd) {
  const ds = rows.map((r) => { const diem = tinhDiem(r); return { ...r, diem, nhomUT: nhomUuTien(diem, cd) }; }).sort((a, b) => (b.diem ?? -1) - (a.diem ?? -1));
  return { cho: ds.filter((r) => !r.TrangThai), daChot: ds.filter((r) => r.TrangThai).sort((a, b) => (b.NgayChot || '').localeCompare(a.NgayChot || '')) };
}

const khacCuoi = (a, b) => (a === 'Khác') - (b === 'Khác'); // nhóm Khác luôn đứng cuối, dù nhiều tiền hay hay dùng
/** Thu chi của riêng một tháng, không dính tiền thừa tháng trước. Cộng dồn nhiều tháng nằm ở báo cáo (baocao.js). */
export function xuLyTaiChinh(rows = [], thang) {
  const cua = rows.filter((r) => r.Thang === thang);
  const gom = (loai) => {
    const m = new Map();
    cua.filter((r) => r.Loai === loai).forEach((r) => { const k = r.Nhom || 'Khác'; if (!m.has(k)) m.set(k, { ten: k, tong: 0, ds: [] }); const g = m.get(k); g.tong += so(r.SoTien); g.ds.push(r); });
    return [...m.values()].sort((a, b) => khacCuoi(a.ten, b.ten) || b.tong - a.tong);
  };
  const thu = gom('Thu'), chi = gom('Chi'), cong = (g) => g.reduce((t, x) => t + x.tong, 0);
  return { thu, chi, tongThu: cong(thu), tongChi: cong(chi), conLai: cong(thu) - cong(chi) };
}

export function xuLySucKhoe(rows = [], homNay) {
  const ngay = [];
  for (let i = 6; i >= 0; i--) {
    const n = congNgay(homNay, -i), ds = rows.filter((r) => r.Ngay === n);
    ngay.push({ ngay: n, phut: ds.reduce((t, r) => t + so(r.Phut), 0), km: ds.reduce((t, r) => t + so(r.Km), 0) });
  }
  return {
    ngay, soNgayTap: ngay.filter((n) => n.phut || n.km).length,
    phut: ngay.reduce((t, n) => t + n.phut, 0), km: Math.round(ngay.reduce((t, n) => t + n.km, 0) * 10) / 10,
    ds: [...rows].sort((a, b) => (b.Ngay || '').localeCompare(a.Ngay || ''))
  };
}

// Nhóm và chi tiết luôn gợi ý khi ghi thu chi, kể cả khi chưa dùng lần nào. Muốn đổi tên nhóm thì sửa ở đây.
const NHOM_SAN = { Chi: ['Ăn uống', 'Giải trí', 'Giáo dục', 'Chi phí sinh hoạt', 'Khác'], Thu: ['Lương'] };
export const CHI_TIET_SAN = { 'Giải trí': ['Cà phê', 'Bida', 'Nhậu'], 'Giáo dục': ['Học phí', 'Sách vở', 'Khóa học'] };
/** Giá trị ở một cột, hay dùng nhất đứng trước, rồi thêm các giá trị có sẵn. */
function hayDung(rows, cot, san = []) {
  const m = new Map();
  rows.forEach((r) => { if (typeof r[cot] === 'string' && r[cot]) m.set(r[cot], (m.get(r[cot]) || 0) + 1); });
  return [...new Set([...[...m].sort((a, b) => b[1] - a[1]).map(([v]) => v), ...san])].sort(khacCuoi);
}
export const goiYNhomTien = (rows = [], loai) => hayDung(rows.filter((r) => r.Loai === loai), 'Nhom', NHOM_SAN[loai]);
export const goiYChiTiet = (rows = [], loai, nhom) => nhom ? hayDung(rows.filter((r) => r.Loai === loai && r.Nhom === nhom), 'ChiTiet', CHI_TIET_SAN[nhom]) : [];

export const phutTietKiem = (r) => Math.max(0, so(r.PhutTruocKhiCoAI) - so(r.PhutCoAI)) * so(r.SoLanMoiTuan);
export function xuLyThanhQua(rows = [], tietKiem = []) {
  return {
    tuan: [...rows].sort((a, b) => (b.Tuan || '').localeCompare(a.Tuan || '')),
    tietKiem: tietKiem.map((r) => ({ ...r, phut: phutTietKiem(r) })).sort((a, b) => b.phut - a.phut),
    phutMoiTuan: tietKiem.reduce((t, r) => t + phutTietKiem(r), 0)
  };
}

// Nhật ký: mức cảm xúc 1 đến 5, mỗi mức có tên để không chỉ dựa vào số hay màu.
export const MUC_CAM_XUC = [[1, 'Rất tệ'], [2, 'Tệ'], [3, 'Ổn'], [4, 'Tốt'], [5, 'Rất tốt']];
export const tenMucCamXuc = (n) => MUC_CAM_XUC[Math.round(so(n)) - 1]?.[1] || '';
const CAM_XUC_SAN = ['Vui', 'Bình yên', 'Biết ơn', 'Hào hứng', 'Mệt', 'Lo lắng', 'Buồn', 'Bực'];
export const goiYCamXuc = (rows = []) => hayDung(rows, 'CamXuc', CAM_XUC_SAN);
const tbc = (ds) => ds.length ? Math.round(ds.reduce((t, m) => t + m, 0) / ds.length * 10) / 10 : null;

/** 7 ngày qua (mức trung bình mỗi ngày), cảm xúc hay gặp, và các dòng gom theo ngày, mới nhất trước. */
export function xuLyNhatKyNgay(rows = [], homNay) {
  const ngay = [];
  for (let i = 6; i >= 0; i--) {
    const n = congNgay(homNay, -i), ds = rows.filter((r) => r.Ngay === n);
    ngay.push({ ngay: n, co: ds.length > 0, muc: tbc(ds.map((r) => so(r.MucCamXuc)).filter((m) => m > 0)) });
  }
  const tu = congNgay(homNay, -6), dem = new Map();
  rows.filter((r) => r.Ngay >= tu && r.Ngay <= homNay && r.CamXuc).forEach((r) => dem.set(r.CamXuc, (dem.get(r.CamXuc) || 0) + 1));
  const theoNgay = [];
  rows.filter((r) => laNgay(r.Ngay)).sort((a, b) => b.Ngay.localeCompare(a.Ngay) || (b.Gio || '').localeCompare(a.Gio || '')).forEach((r) => {
    const c = theoNgay[theoNgay.length - 1];
    if (c && c.ngay === r.Ngay) c.ds.push(r); else theoNgay.push({ ngay: r.Ngay, ds: [r] });
  });
  return {
    ngay, soNgayGhi: ngay.filter((n) => n.co).length, trungBinh: tbc(ngay.filter((n) => n.muc !== null).map((n) => n.muc)),
    hayGap: [...dem].sort((a, b) => b[1] - a[1]).map(([ten, lan]) => ({ ten, lan })), homNayCo: ngay[6].co, theoNgay
  };
}
