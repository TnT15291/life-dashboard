// Bảng quản lý người dùng, chỉ chủ app thấy. Chỉ tải khi bấm Quản lý người dùng trong Cài đặt.
// Chỉ hiện hồ sơ và số lượt, không hiện dữ liệu của họ.
import { docNguoiDung, datHanMuc, datChan, xoaNguoi } from './api.js';
import { h, homNay, ngayNgan, moHop } from './ui.js';
import { icon } from './icon.js';

const so = (n) => n.toLocaleString('vi-VN');
const luc = (s) => s.slice(0, 10) === homNay() ? s.slice(11, 16) + ' hôm nay' : ngayNgan(s) + '/' + s.slice(0, 4);
const nut = (chu, lam, lop = 'nut') => h('button', { type: 'button', class: lop, onclick: lam }, chu);

export function hopNguoiDung() {
  // Báo kết quả ngay trong hộp: thông báo nổi của app nằm dưới hộp thoại nên không thấy được.
  const than = h('div', { class: 'nguoi-dung' }), tin = h('p', { role: 'status', class: 'mo' }), dangMo = new Set();

  async function tai() {
    let ds;
    try { ds = await docNguoiDung(); } catch (e) {
      console.error(e);
      than.replaceChildren(h('p', { class: 'loi', role: 'alert' }, 'Chưa lấy được danh sách. Kiểm tra mạng rồi thử lại.'), h('div', {}, nut('Thử lại', tai)));
      return;
    }
    if (!ds.length) return than.replaceChildren(h('p', { class: 'trong' }, 'Chưa có ai khác dùng app. Người đã dùng từ trước sẽ hiện ở đây khi họ mở app lần tới.'));
    const o = (nhan, n) => h('div', {}, h('span', {}, nhan), h('b', { class: 'so-vua' }, so(n)));
    than.replaceChildren(
      h('div', { class: 'ba-so' }, o('Người dùng', ds.length), o('Lượt hôm nay', ds.reduce((t, n) => t + n.homNay, 0)), o('Đang khóa', ds.filter((n) => n.chan).length)),
      h('div', { class: 'ds' }, ds.map(motNguoi)),
      h('p', { class: 'mo' }, 'Mỗi lần app tải dữ liệu hoặc lưu một thay đổi là một lượt. Số đếm về 0 lúc nửa đêm.'));
  }

  /** Làm một việc trên máy chủ rồi tải lại danh sách. Lỗi thì báo, không đổi gì trên màn hình. */
  async function lam(n, viec, xong) {
    than.inert = true; tin.className = 'mo'; tin.textContent = 'Đang làm';
    try { await viec(); tin.textContent = xong; } catch (e) { console.error(e); tin.className = 'loi'; tin.textContent = 'Chưa làm xong với ' + n.email + '. Kiểm tra mạng rồi thử lại.'; }
    await tai();
    than.inert = false;
    than.querySelector('[data-uid="' + CSS.escape(n.uid) + '"] summary')?.focus();
  }

  function motNguoi(n) {
    const oSo = h('input', { type: 'number', id: 'hm-' + n.uid, min: 0, step: 1, required: true, inputmode: 'numeric', value: n.hanMuc });
    const tinh = n.chan ? 'Đang khóa' : n.homNay >= n.hanMuc ? 'Hết lượt hôm nay' : 'Vào lần cuối ' + luc(n.lanCuoi);
    const d = h('details', { class: 'khoan', 'data-uid': n.uid, open: dangMo.has(n.uid) },
      h('summary', {},
        h('span', { class: 'dong-dau' }, h('span', { class: 'ten' }, n.email), h('span', { class: 'mo' }, so(n.homNay) + '/' + so(n.hanMuc))),
        h('span', { class: 'nhan' }, n.chan ? h('span', { class: 'vi-tri' }, icon('prohibit'), tinh) : tinh)),
      h('div', { class: 'chinh-nguoi' },
        h('span', { class: 'thanh' }, h('i', { style: 'width:' + Math.min(100, n.hanMuc ? n.homNay / n.hanMuc * 100 : 100) + '%' })),
        h('p', { class: 'mo' }, (n.ten ? n.ten + '. ' : '') + 'Dùng từ ' + luc(n.taoLuc) + ', tổng ' + so(n.tong) + ' lượt' + (tinh.startsWith('Vào') ? '' : ', lần cuối ' + luc(n.lanCuoi)) + '.'),
        h('form', { class: 'han-muc', onsubmit: (e) => { e.preventDefault(); const v = Number(oSo.value); lam(n, () => datHanMuc(n.uid, v), 'Đã đặt ' + so(v) + ' lượt mỗi ngày cho ' + n.email); } },
          h('label', { for: 'hm-' + n.uid }, 'Số lượt tối đa mỗi ngày'), oSo, h('button', { class: 'nut' }, 'Lưu')),
        h('div', { class: 'hang-nut' },
          n.chan ? nut('Mở khóa', () => lam(n, () => datChan(n.uid, false), 'Đã mở khóa ' + n.email))
            : nut('Khóa', () => lam(n, () => datChan(n.uid, true), 'Đã khóa ' + n.email)),
          nut([icon('trash'), 'Xóa'], () => hoiXoa(n), 'nut-xoa'))));
    d.addEventListener('toggle', () => { if (d.open) dangMo.add(n.uid); else dangMo.delete(n.uid); });
    return d;
  }

  const hoiXoa = (n) => moHop('Xóa ' + n.email + '?', (dong) => {
    const xoa = (giuKhoa) => { dong(); lam(n, () => xoaNguoi(n.uid, giuKhoa), 'Đã xóa dữ liệu của ' + n.email); };
    return h('div', { class: 'nguoi-dung' },
      h('p', {}, 'Mọi việc, thu chi, nhật ký của người này bị xóa hẳn, không lấy lại được.'),
      h('p', { class: 'mo' }, 'Xóa và khóa: họ không vào lại được. Chỉ xóa: họ đăng nhập lại thì bắt đầu với kho trống.'),
      h('div', { class: 'hang-nut' }, nut('Xóa và khóa', () => xoa(true), 'nut-do'), nut('Chỉ xóa', () => xoa(false), 'nut-do'), nut('Giữ lại', dong)));
  });

  than.append(h('p', { class: 'mo' }, 'Đang lấy danh sách'));
  moHop('Người dùng', () => h('div', { class: 'nguoi-dung' }, tin, than));
  tai();
}
