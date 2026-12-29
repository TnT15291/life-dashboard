// Ghi nhanh: một câu nói thường thành việc, thu chi, buổi tập, ý tưởng. AI chỉ đề xuất, bạn xem rồi mới lưu.
// Chỉ gửi đi: câu bạn gõ, ngày hôm nay, tên các nhóm. Không gửi việc hay số tiền đã ghi.
import { hoiAI } from './api.js';
import { congNgay, CHI_TIET_SAN, TEN_LAP } from './xuly.js';
import { icon } from './icon.js';
import { h, homNay, tenThu, hanDoc, ngayNgan, tien, soVN, moHop, bieuMau, thongBao, BIEU_MAU } from './ui.js';

const CHU = { type: 'string' }, SO = { type: 'number' };
const O = { loai: { type: 'string', enum: ['viec', 'chi', 'thu', 'tap', 'ytuong'] }, ten: CHU, ngay: CHU, gio: CHU, nhom: CHU, chiTiet: CHU, soTien: SO, km: SO, phut: SO, ghiChu: CHU };
const KHUON = { type: 'object', additionalProperties: false, required: ['muc'], properties: { muc: { type: 'array', items: { type: 'object', additionalProperties: false, required: Object.keys(O), properties: O } } } };

export function loiDan(nhom, nay) {
  const lich = [];
  for (let i = -7; i <= 14; i++) { const n = congNgay(nay, i); lich.push(tenThu(n) + ' ' + n + (i === 0 ? ' (hôm nay)' : i === 1 ? ' (mai)' : i === -1 ? ' (hôm qua)' : '')); }
  const ke = (ds) => ds.slice(0, 20).join('; ') || 'chưa có';
  return `Bạn tách một câu ghi nhanh tiếng Việt thành các mục để lưu vào sổ cá nhân. Chỉ trả về JSON dạng {"muc": [...]}, không viết gì thêm.
Mỗi mục có đủ các khóa: loai, ten, ngay, gio, nhom, chiTiet, soTien, km, phut, ghiChu. Không có thông tin thì để "" với chữ và 0 với số.

loai là một trong:
- "viec": việc cần làm, cuộc hẹn, cuộc họp. ten là tên việc, bỏ phần ngày giờ. ngay là hạn.
- "chi": tiền đã tiêu. "thu": tiền nhận được. soTien là số đồng. nhom chọn từ danh sách, chiTiet là khoản cụ thể.
- "tap": buổi tập thể thao. ten là môn tập. phut và km là số.
- "ytuong": ý tưởng để cân nhắc sau, khi người dùng nói là ý tưởng.

Quy tắc:
- Một câu có thể có nhiều mục. Không tự thêm mục, ngày, giờ hay số tiền mà câu không nói. Việc không nói ngày thì ngay là "".
- ngay dạng yyyy-MM-dd, tra theo lịch bên dưới. gio dạng HH:mm, 24 giờ ("3h chiều" là 15:00, "9h rưỡi" là 09:30).
- Tiền: k hoặc nghìn là 1.000; trăm là 100.000; tr, triệu, củ là 1.000.000; "1tr2" là 1200000; "45" đi với món ăn uống nhỏ là 45000.
- nhom: dùng đúng tên trong danh sách nếu hợp, không hợp thì để "" với việc và "Khác" với tiền.
- Viết hoa chữ đầu của ten và chiTiet, giữ nguyên tên riêng.
- Câu không có gì để ghi thì trả {"muc": []}.

Lịch: ${lich.join(', ')}.
Nhóm việc: ${ke(nhom.viec)}.
Nhóm chi: ${ke(nhom.chi.map((n) => n + (CHI_TIET_SAN[n] ? ' (' + CHI_TIET_SAN[n].join(', ') + ')' : '')))}.
Nhóm thu: ${ke(nhom.thu)}.
Môn tập: ${ke(nhom.tap)}.`;
}

/** Trả lời của AI thành các dòng đúng kiểu cột. Giá trị lạ bị bỏ, không tin nguyên văn. */
export function raDong(tra, nhom, nay) {
  const chu = (v) => typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, 500) : '', so = (v) => Number(v) > 0 && Number.isFinite(Number(v)) ? Number(v) : '';
  const ngay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && congNgay(v, 0) === v ? v : '', gio = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '';
  const trung = (v, ds) => ds.find((n) => n.toLowerCase() === chu(v).toLowerCase()) || chu(v);
  return (Array.isArray(tra?.muc) ? tra.muc : []).slice(0, 20).map((m) => {
    const n = ngay(m?.ngay), ten = chu(m?.ten), GhiChu = chu(m?.ghiChu);
    if (m?.loai === 'viec' && ten) return { trang: 'CongViec', dong: { Ten: ten, HanChot: n, Gio: n ? gio(m.gio) : '', Nhom: trung(m.nhom, nhom.viec), TrangThai: 'Chưa làm', GhiChu } };
    if (m?.loai === 'chi' || m?.loai === 'thu') return { trang: 'TaiChinh', dong: { Loai: m.loai === 'chi' ? 'Chi' : 'Thu', SoTien: Math.round(so(m.soTien) || 0), Nhom: trung(m.nhom, nhom[m.loai]) || 'Khác', ChiTiet: chu(m.chiTiet) || ten, Thang: (n || nay).slice(0, 7), GhiChu } };
    if (m?.loai === 'tap' && ten) return { trang: 'SucKhoe', dong: { Loai: trung(ten, nhom.tap), Phut: so(m.phut), Km: so(m.km), Ngay: n || nay, GhiChu } };
    if (m?.loai === 'ytuong' && ten) return { trang: 'YTuong', dong: { Ten: ten, AnhHuong: '', KhanCap: '', PhuHop: '', CongSuc: '' } };
    return null;
  }).filter(Boolean);
}

const thieuTien = (m) => m.trang === 'TaiChinh' && !m.dong.SoTien;
function tomTat({ trang, dong: d }, nay) {
  if (trang === 'CongViec') return [d.Ten, ['Việc', hanDoc(d.HanChot, nay) || 'Chưa có hạn', d.Gio, TEN_LAP[d.LapLai], d.Nhom]];
  if (trang === 'TaiChinh') return [d.ChiTiet || d.Nhom, [d.Loai, d.SoTien ? tien(d.SoTien) : h('span', { class: 'cam' }, 'Thiếu số tiền'), d.Nhom, 'Tháng ' + Number(d.Thang.slice(5))]];
  if (trang === 'SucKhoe') return [d.Loai, ['Buổi tập', d.Phut && soVN(d.Phut) + ' phút', d.Km && soVN(d.Km) + ' km', d.Ngay === nay ? 'Hôm nay' : ngayNgan(d.Ngay)]];
  return [d.Ten, ['Ý tưởng']];
}

/** Hỏi AI rồi thay nội dung hộp Thêm (o) bằng danh sách xem trước. cc: { goiY(trang), luu(trang, dòng), dong(), quayLai() } lấy từ tab.js. */
export async function ghiNhanh(o, cau, dl, cc) {
  const nay = homNay(), tc = cc.goiY('TaiChinh');
  const nhom = { viec: cc.goiY('CongViec').Nhom || [], chi: tc.Nhom(() => 'Chi'), thu: tc.Nhom(() => 'Thu'), tap: cc.goiY('SucKhoe').Loai || [] };
  const muc = raDong(await hoiAI(loiDan(nhom, nay), cau, KHUON), nhom, nay);
  if (!muc.length) throw new Error('Không thấy việc, tiền hay buổi tập nào trong câu này. Thử viết rõ hơn.');
  const sua = (m) => moHop('Sửa ' + BIEU_MAU[m.trang].ten.toLowerCase(), (dong) => bieuMau(m.trang, m.dong, cc.goiY(m.trang), (moi) => { dong(); m.dong = moi; ve(); }));
  const ve = () => {
    if (!muc.length) return cc.quayLai();
    const luu = h('button', { type: 'button', class: 'nut-chinh', onclick: () => {
      const thieu = muc.find(thieuTien);
      if (thieu) return sua(thieu);
      cc.dong();
      muc.forEach((m) => cc.luu(m.trang, m.dong));
      thongBao('Đã thêm ' + muc.length + ' mục');
    } }, 'Lưu ' + muc.length + ' mục');
    o.replaceChildren(h('div', { class: 'xem-truoc' },
      h('p', { role: 'status' }, 'Xem lại trước khi lưu. Chạm vào mục để sửa.'),
      h('ul', { class: 'ds' }, muc.map((m, i) => {
        const [ten, phu] = tomTat(m, nay);
        return h('li', { class: 'viec' }, h('button', { type: 'button', class: 'than', onclick: () => sua(m) }, h('span', { class: 'ten' }, ten), h('span', { class: 'nhan' }, phu.filter(Boolean).map((c) => c instanceof Node ? c : h('span', {}, c)))),
          h('button', { type: 'button', class: 'nut-nho', 'aria-label': 'Bỏ: ' + ten, onclick: () => { muc.splice(i, 1); ve(); } }, icon('x'), 'Bỏ'));
      })),
      h('div', { class: 'hang-nut' }, luu, h('button', { type: 'button', class: 'nut', onclick: cc.quayLai }, 'Viết lại'))));
    luu.focus();
  };
  ve();
}
