// Đồ dùng chung cho giao diện: tạo phần tử, định dạng, hộp thoại, biểu mẫu.
import { tuNgay, cachNgay, congNgay, thuHai, raNgay, MUC_CAM_XUC, NHOM_VIEC, ngayBatDau } from './xuly.js';
import { chuanViec } from './lenh.js';
import { icon } from './icon.js';

/** Tạo phần tử. Chữ luôn đi qua text node nên dữ liệu không thể chèn mã HTML. */
export function h(the, thuocTinh = {}, ...con) {
  const e = document.createElement(the);
  Object.entries(thuocTinh).forEach(([k, v]) => {
    if (v === null || v === undefined || v === false) return;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else e.setAttribute(k, v === true ? '' : v);
  });
  e.append(...con.flat(3).filter((c) => c !== null && c !== undefined && c !== false));
  return e;
}

const THU = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
export const homNay = () => raNgay(new Date());
export const tenThu = (s) => THU[tuNgay(s).getDay()];
export const thuNgan = (s) => ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][tuNgay(s).getDay()];
export const ngayNgan = (s) => /^\d{4}-\d{2}-\d{2}/.test(s || '') ? Number(s.slice(8, 10)) + '/' + Number(s.slice(5, 7)) : '';
export const tien = (n) => (Number(n) || 0).toLocaleString('vi-VN') + ' đ';
export const soVN = (n) => (Number(n) || 0).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
export function hanDoc(s, nay) {
  if (!s) return '';
  const c = cachNgay(nay, s);
  return c < 0 ? 'Trễ ' + -c + ' ngày' : c === 0 ? 'Hôm nay' : c === 1 ? 'Ngày mai' : tenThu(s) + ' ' + ngayNgan(s) + (c > 180 && s.slice(0, 4) !== nay.slice(0, 4) ? '/' + s.slice(0, 4) : '');
}

/* ---------- Thông báo và hộp thoại ---------- */

let henTat;
export function thongBao(chu, nut, lam) {
  const o = document.getElementById('thongBao');
  clearTimeout(henTat);
  o.replaceChildren(h('span', {}, chu), nut ? h('button', { type: 'button', onclick: () => { o.replaceChildren(); lam(); } }, nut) : '');
  henTat = setTimeout(() => o.replaceChildren(), 5000);
}

export function moHop(tieuDe, dungNoiDung) {
  const d = h('dialog', { 'aria-label': tieuDe });
  const dong = () => d.close();
  d.append(h('div', { class: 'hop' },
    h('div', { class: 'hop-dau' }, h('h2', {}, tieuDe), h('button', { type: 'button', class: 'nut-tron', 'aria-label': 'Đóng', onclick: dong }, icon('x'))),
    dungNoiDung(dong)));
  d.addEventListener('input', () => { d.dataset.daNhap = '1'; });
  d.addEventListener('close', () => d.remove());
  // Đang nhập dở thì chạm ra ngoài không làm mất.
  d.addEventListener('click', (e) => { if (e.target === d && !d.dataset.daNhap) dong(); });
  document.body.append(d);
  d.showModal();
}
export function hoiLai(cauHoi, nut, lam) {
  moHop(cauHoi, (dong) => h('div', { class: 'hang-nut' },
    h('button', { type: 'button', class: 'nut-do', onclick: () => { dong(); lam(); } }, nut),
    h('button', { type: 'button', class: 'nut', onclick: dong }, 'Giữ lại')));
}

/* ---------- Biểu mẫu thêm và sửa ---------- */

// Mỗi ô: [cột, nhãn, kiểu, tùy chọn]. Kiểu: text, textarea, goiy, chon, diem, tien, number, date, time, month.
// diem lưu số 1 đến 5; tùy chọn chon đặt tên cho từng mức. canKhi: ô này bắt buộc khi cột kia có giá trị. haiCot: nhãn dài thì xếp hai cột.
// tuO: ngày không được trước ngày ở cột kia. caHang: chiếm cả hàng.
const BON_DIEM = [['AnhHuong', 'Ảnh hưởng', 'diem'], ['KhanCap', 'Khẩn cấp', 'diem'], ['PhuHop', 'Phù hợp', 'diem'], ['CongSuc', 'Công sức', 'diem']];
const GHI_CHU = ['GhiChu', 'Ghi chú', 'textarea'];
const CAN = { required: true }, SO_NGUYEN = { min: 0, step: 1 }, SO_LE = { min: 0, step: 'any' };
export const BIEU_MAU = {
  CongViec: { ten: 'Việc', o: [['Ten', 'Tên việc', 'text', CAN], ['NgayBatDau', 'Bắt đầu', 'date', { canKhi: 'LapLai' }], ['Gio', 'Giờ nhắc', 'time'], ['HanChot', 'Hạn (để trống nếu xong trong ngày)', 'date', { tuO: 'NgayBatDau', caHang: true }], ['LapLai', 'Lặp lại', 'chon', { chon: [['', 'Một lần'], 'Tuần', 'Tháng', 'Năm'] }], ['Nhom', 'Nhóm', 'chon', { chon: NHOM_VIEC, haiCot: true }], ['TrangThai', 'Tình trạng', 'goiy'], GHI_CHU] },
  TaiChinh: { ten: 'Thu chi', o: [['Loai', 'Loại', 'chon', { chon: ['Chi', 'Thu'] }], ['SoTien', 'Số tiền (đồng)', 'tien', CAN], ['Nhom', 'Nhóm', 'goiy', CAN], ['ChiTiet', 'Chi tiết', 'goiy'], ['Thang', 'Tháng', 'month', CAN], GHI_CHU] },
  YTuong: { ten: 'Ý tưởng', o: [['Ten', 'Ý tưởng', 'text', CAN], ...BON_DIEM] },
  SucKhoe: { ten: 'Buổi tập', o: [['Loai', 'Môn', 'goiy', CAN], ['Phut', 'Số phút', 'number', SO_NGUYEN], ['Km', 'Số km', 'number', SO_LE], ['Ngay', 'Ngày', 'date', CAN], GHI_CHU] },
  ThanhQua: { ten: 'Kết quả tuần', o: [['GhiChu', 'Đã giải quyết được gì', 'textarea', CAN], ['VanDeDaGiaiQuyet', 'Số vấn đề', 'number', SO_NGUYEN], ['GioTapTrungSau', 'Giờ tập trung sâu', 'number', SO_LE], ['YTuongGatBo', 'Ý tưởng gạt bỏ', 'number', SO_NGUYEN], ['Tuan', 'Ngày đầu tuần', 'date', CAN]] },
  NhatKyNgay: { ten: 'Nhật ký', o: [['HoatDong', 'Đã làm gì', 'textarea', CAN], ['MucCamXuc', 'Thấy thế nào', 'diem', { chon: MUC_CAM_XUC }], ['CamXuc', 'Cảm xúc', 'goiy'], ['ViTri', 'Vị trí', 'goiy'], ['Ngay', 'Ngày', 'date', CAN], ['Gio', 'Giờ', 'time'], GHI_CHU] },
  GioTietKiem: { ten: 'Việc có AI', o: [['Viec', 'Tên việc', 'text', CAN], ['PhutTruocKhiCoAI', 'Phút khi tự làm', 'number', SO_NGUYEN], ['PhutCoAI', 'Phút khi có AI', 'number', SO_NGUYEN], ['SoLanMoiTuan', 'Số lần mỗi tuần', 'number', SO_LE]] }
};
const NUA_HANG = ['date', 'time', 'number'];
let soO = 0;
const nghin = (s) => { const c = String(s).replace(/\D/g, ''); return c ? Number(c).toLocaleString('vi-VN') : ''; };

/** Dãy nút chọn một: loại thu chi, điểm 1 đến 5, cài đặt. Mỗi lựa chọn là giá trị hoặc [giá trị, nhãn]. */
export function chonMot(nhan, ten, cac, v, haiCot) {
  return h('fieldset', { class: 'chon-mot' + (haiCot ? ' hai-cot-chon' : '') }, h('legend', {}, nhan),
    h('div', {}, cac.map((c) => [c].flat()).map(([c, chu = c]) => h('label', {}, h('input', { type: 'radio', name: ten, value: c, checked: String(c) === String(v) }), h('span', {}, String(chu))))));
}

/** goiY: { cột: [giá trị hay dùng] hoặc (lay) => [...] khi gợi ý tùy ô khác }. luu(dong) nhận giá trị mọi ô. them: nút phụ cạnh nút Lưu. */
export function bieuMau(trang, giaTri, goiY, luu, them = []) {
  if (trang === 'CongViec') { // trong form, Bắt đầu luôn có ngày; Hạn chỉ hiện khi khác ngày bắt đầu
    const luuGoc = luu;
    giaTri = { ...giaTri, NgayBatDau: ngayBatDau(giaTri), HanChot: giaTri.NgayBatDau ? giaTri.HanChot : '' };
    luu = (d) => luuGoc(chuanViec(d));
  }
  const lay = {}, veGoiY = [], xetCan = [];
  const hang = BIEU_MAU[trang].o.map(([cot, nhan, kieu, { canKhi, tuO, caHang, ...tc } = {}]) => {
    const id = 'o' + ++soO, v = giaTri[cot] ?? '';
    if (kieu === 'chon' || kieu === 'diem') {
      const cac = tc.chon || [1, 2, 3, 4, 5], la = kieu === 'chon' && v !== '' && !cac.some((c) => [c].flat()[0] === v); // giá trị cũ ngoài danh sách: thêm một nút để sửa ô khác không làm mất
      const o = chonMot(nhan, id, la ? [...cac, v] : cac, v, tc.haiCot);
      lay[cot] = () => { const c = o.querySelector(':checked'); return !c ? '' : kieu === 'diem' ? Number(c.value) : c.value; };
      return o;
    }
    const laSo = kieu === 'number', laTien = kieu === 'tien';
    const o = kieu === 'textarea' ? h('textarea', { id, rows: 2, ...tc })
      : h('input', { id, type: laTien || kieu === 'goiy' ? 'text' : kieu, inputmode: laTien ? 'numeric' : laSo ? 'decimal' : null, autocomplete: 'off', class: laTien ? 'o-tien' : '', ...tc });
    o.value = laTien ? nghin(v) : v;
    if (laTien) o.addEventListener('input', () => { o.value = nghin(o.value); });
    lay[cot] = () => { const c = o.value.trim(); return laSo ? (c === '' ? '' : Number(c)) : laTien ? Number(c.replace(/\D/g, '')) || 0 : c; };
    if (canKhi) xetCan.push(() => { o.required = !!lay[canKhi](); });
    if (tuO) xetCan.push(() => { o.min = lay[tuO](); });
    const oGoiY = kieu === 'goiy' ? h('div', { class: 'goi-y' }) : '';
    let cu = '';
    if (oGoiY) veGoiY.push(() => {
      const g = goiY[cot] || [], cac = (typeof g === 'function' ? g((c) => lay[c]()) : g).slice(0, 8);
      if (cu === (cu = cac.join('|'))) return; // không đổi thì giữ nguyên nút đang bấm
      oGoiY.replaceChildren(...cac.map((c) => h('button', { type: 'button', onclick: () => { o.value = c; o.dispatchEvent(new Event('input', { bubbles: true })); } }, c)));
    });
    return h('div', { class: 'o-nhap' + (NUA_HANG.includes(kieu) && !caHang ? ' nua' : '') }, h('label', { for: id }, nhan, tc.required ? h('span', { class: 'can', 'aria-hidden': 'true' }, ' *') : ''), o, oGoiY);
  });
  const gui = (e) => { e.preventDefault(); luu(Object.fromEntries(Object.entries(lay).map(([c, f]) => [c, f()]))); };
  const capNhat = () => [...veGoiY, ...xetCan].forEach((f) => f());
  capNhat();
  return h('form', { onsubmit: gui, oninput: capNhat }, h('div', { class: 'luoi-nhap' }, hang), h('div', { class: 'hang-nut cuoi' }, h('button', { class: 'nut-chinh' }, 'Lưu'), them));
}

/** Chọn ngày mới khi hoãn. */
export function hopHoan(v, chon) {
  const nay = homNay(), t2 = congNgay(thuHai(nay), 7);
  const ds = [['Ngày mai', congNgay(nay, 1)], ['3 ngày nữa', congNgay(nay, 3)], ['Thứ hai tới', t2], ['Một tuần nữa', congNgay(nay, 7)]]
    .filter(([, n], i, a) => a.findIndex((x) => x[1] === n) === i);
  moHop('Hoãn “' + v.Ten + '”', (dong) => {
    const o = h('input', { type: 'date', min: nay, id: 'ngayHoan', required: true });
    return h('div', { class: 'hop-hoan' },
      Number(v.SoLanHoan) ? h('p', { class: 'mo' }, 'Việc này đã hoãn ' + v.SoLanHoan + ' lần.') : '',
      v.NgayBatDau ? h('p', { class: 'mo' }, 'Dời ngày bắt đầu. Hạn ' + ngayNgan(v.HanChot) + ' chỉ đổi khi ngày mới vượt hạn.') : '',
      h('div', { class: 'chon-ngay' }, ds.map(([ten, n]) => h('button', { type: 'button', onclick: () => { dong(); chon(n); } }, h('b', {}, ten), h('span', {}, thuNgan(n) + ' ' + ngayNgan(n))))),
      h('form', { class: 'ngay-khac', onsubmit: (e) => { e.preventDefault(); dong(); chon(o.value); } }, h('label', { for: 'ngayHoan' }, 'Ngày khác'), o, h('button', { class: 'nut-chinh' }, 'Hoãn')));
  });
}
