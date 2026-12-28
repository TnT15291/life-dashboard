// Hộp Cài đặt: giao diện sáng tối, khóa API của AI, xuất ra Drive, tài khoản. Chỉ tải khi bấm Cài đặt.
// Màu và khóa AI chỉ áp dụng cho máy đang dùng.
import { DICH_VU_AI, docAI, luuAI, thuKhoaAI, docNen, luuNen, coXuatDrive, xuatDrive, laChuApp, dangXuat } from './api.js';
import { h, homNay, ngayNgan, moHop, hoiLai, chonMot, thongBao } from './ui.js';

const nut = (chu, lam, lop = 'nut') => h('button', { type: 'button', class: lop, onclick: lam }, chu);

function phanNen() {
  const o = chonMot('Giao diện', 'nen', [['', 'Theo máy'], ['sang', 'Sáng'], ['toi', 'Tối']], docNen());
  o.addEventListener('change', (e) => luuNen(e.target.value));
  return o;
}

function phanAI() {
  const than = h('div', { class: 'ai-than' });
  const ve = () => {
    const ai = docAI(), dv = DICH_VU_AI[ai.dichVu], da = ai.khoa[ai.dichVu];
    if (da) {
      const chon = h('select', { id: 'modelAI' }, da.model ? '' : h('option', { value: '' }, 'Chọn model'),
        da.ds.map((m) => h('option', { value: m.id, selected: m.id === da.model }, m.ten)));
      chon.addEventListener('change', () => { da.model = chon.value; luuAI(ai); });
      than.replaceChildren(
        h('p', {}, 'Đã nối ' + dv.ten + ', khóa kết thúc bằng ', h('b', {}, da.khoa.slice(-4)), '.'),
        h('div', { class: 'o-nhap' }, h('label', { for: 'modelAI' }, 'Model'), chon),
        h('div', {}, nut('Xóa khóa', () => { delete ai.khoa[ai.dichVu]; luuAI(ai); ve(); than.querySelector('input').focus(); }, 'nut-xoa')));
      return;
    }
    const o = h('input', { id: 'khoaAI', type: 'password', autocomplete: 'off', spellcheck: 'false', required: true, 'aria-describedby': 'loiAI' });
    const loi = h('p', { id: 'loiAI', class: 'loi', role: 'alert' }), luu = h('button', { class: 'nut-chinh' }, 'Kiểm tra và lưu');
    than.replaceChildren(h('form', { onsubmit: async (e) => {
      e.preventDefault();
      const dichVu = ai.dichVu, khoa = o.value.trim();
      loi.textContent = ''; luu.disabled = true; luu.textContent = 'Đang kiểm tra';
      try {
        const kq = await thuKhoaAI(dichVu, khoa), moi = docAI();
        moi.khoa[dichVu] = { khoa, ...kq }; luuAI(moi);
        if (moi.dichVu === dichVu) { ve(); than.querySelector('select')?.focus(); }
      } catch (x) { loi.textContent = x.message; luu.disabled = false; luu.textContent = 'Kiểm tra và lưu'; o.focus(); }
    } },
    h('div', { class: 'o-nhap' }, h('label', { for: 'khoaAI' }, 'Khóa API của ' + dv.ten), o, loi),
    h('div', { class: 'hang-nut' }, luu, h('a', { class: 'nut-chu', href: dv.layKhoa, target: '_blank', rel: 'noopener' }, 'Lấy khóa'))));
  };
  const chonDV = chonMot('Trợ lý AI', 'dichVuAI', Object.entries(DICH_VU_AI).map(([ma, d]) => [ma, d.ten]), docAI().dichVu);
  chonDV.addEventListener('change', (e) => { luuAI({ ...docAI(), dichVu: e.target.value }); ve(); });
  chonDV.classList.add('hai-hang');
  ve();
  return h('div', { class: 'phan-cd' }, chonDV, than, h('p', { class: 'mo' }, 'Khóa chỉ lưu trên máy này, không đưa lên Firestore hay Sheet. Đăng xuất sẽ xóa khóa.'));
}

function phanXuat(lanCuoi) {
  const gio = (s) => s.slice(11) + (s.slice(0, 10) === homNay() ? ' hôm nay' : ' ngày ' + ngayNgan(s));
  const tin = h('p', { role: 'status' }, lanCuoi ? 'Lần cuối: ' + gio(lanCuoi) + '.' : 'Chưa xuất lần nào.');
  const n = nut('Xuất ngay', async () => {
    n.disabled = true; tin.className = ''; tin.textContent = 'Đang xuất, mất khoảng nửa phút.';
    try { tin.textContent = 'Đã xuất lúc ' + gio(await xuatDrive()) + '.'; } catch (e) { tin.className = 'loi'; tin.textContent = e.message; }
    n.disabled = false;
  });
  return h('div', { class: 'phan-cd' }, h('h3', {}, 'Xuất ra Drive cho Claude'),
    coXuatDrive ? [tin, h('div', { class: 'hang-nut' }, n)] : h('p', {}, 'Chưa bật. Làm theo mục Xuất ra Drive trong README.'),
    h('p', { class: 'mo' }, 'Tự xuất mỗi tối khoảng 21 giờ: số liệu tuần, tháng, quý, năm, vào thư mục Bo nho/AppsScript. File có cả thu chi và sức khỏe, đừng chia sẻ thư mục này.'));
}

const phanNguoiDung = (dong) => h('div', { class: 'phan-cd' }, h('h3', {}, 'Người dùng'),
  h('p', { class: 'mo' }, 'Ai đang dùng app, giới hạn số lượt mỗi ngày, khóa hoặc xóa.'),
  h('div', { class: 'hang-nut' }, nut('Quản lý người dùng', () => { dong(); import('./nguoidung.js').then((m) => m.hopNguoiDung(), () => thongBao('Chưa mở được. Kiểm tra mạng rồi thử lại.')); })));

/** tk: { daVao, lanXuat, conCho(), taiLai } lấy từ app.js. */
export function hopCaiDat(tk) {
  moHop('Cài đặt', (dong) => {
    const nen = phanNen();
    nen.addEventListener('input', (e) => e.stopPropagation()); // đổi màu không tính là đang nhập dở
    return h('div', { class: 'cai-dat' }, nen, phanAI(), tk.daVao && laChuApp() ? [phanNguoiDung(dong), phanXuat(tk.lanXuat)] : '', tk.daVao ? h('div', { class: 'phan-cd' }, h('h3', {}, 'Tài khoản'), h('div', { class: 'hang-nut' },
      nut('Lấy dữ liệu mới', () => { dong(); tk.taiLai(); }),
      nut('Đăng xuất', () => {
        dong();
        const cho = tk.conCho();
        if (cho) hoiLai('Còn ' + cho + ' thay đổi chưa lưu. Đăng xuất sẽ mất.', 'Đăng xuất', dangXuat); else dangXuat();
      }))) : '');
  });
}
