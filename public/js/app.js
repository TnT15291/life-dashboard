// Khung app: điều hướng, đăng nhập, báo tình trạng. Nội dung từng màn hình ở tab.js.
import { khoiDong, dangNhap, dangXuat, ngheDangNhap, ngheDuLieuMoi, ngheTrangThaiGhi, lamMoi, lamMoiNeuCu } from './api.js';
import { docCaiDat } from './xuly.js';
import { MUC, datVeLai, hopThem } from './tab.js';
import { icon } from './icon.js';
import { h, homNay, tenThu, ngayNgan, thongBao } from './ui.js';

const $ = (id) => document.getElementById(id);
let dl = null, vao = 'dangMo', tinhGhi = { conCho: 0, loi: null }, loiDoc = '', ngayVe = homNay();
const MAN = MUC.flatMap((m) => m.man.map((t) => ({ ...t, muc: m })));
const manNay = () => MAN.find((t) => '#' + t.ma === location.hash) || MAN[0];
const manCuoi = Object.fromEntries(MUC.map((m) => [m.ma, m.man[0].ma])); // mỗi mục nhớ phần xem gần nhất
const viTri = {}; // và chỗ đang cuộn
let manDangVe = null;
const mayTinh = matchMedia('(min-width: 900px)'); // cùng mốc với app.css

/* ---------- Khi chưa có dữ liệu để hiện ---------- */

const nutChinh = (chu, lam) => h('button', { type: 'button', class: 'nut-chinh', onclick: () => lam() }, chu);
const nutDangNhap = () => nutChinh('Đăng nhập bằng Google', () => dangNhap().catch((e) => {
  if (/popup-closed|cancelled-popup/.test(e.code)) return;
  console.error(e);
  thongBao(e.code === 'auth/popup-blocked' ? 'Trình duyệt chặn cửa sổ đăng nhập. Cho phép cửa sổ bật lên rồi thử lại.' : 'Chưa đăng nhập được, thử lại sau.');
}));
const LOI_DOC = 'Chưa lấy được dữ liệu mới';
const MAN_HINH = {
  dangMo: () => [h('p', { class: 'mo' }, 'Đang mở')],
  chuaCauHinh: () => [h('h1', {}, 'Chưa nối Firebase'), h('p', {}, 'Điền cấu hình dự án vào public/js/config.js rồi đưa lên lại.')],
  canDangNhap: () => [h('h1', {}, 'Dashboard cá nhân'), h('p', {}, 'Đăng nhập để xem việc của bạn.'), nutDangNhap()],
  khongQuyen: () => [h('h1', {}, 'Tài khoản này chưa dùng được'), h('p', {}, 'Đăng xuất rồi đăng nhập lại, hoặc chọn tài khoản Google khác.'), nutChinh('Đăng xuất', dangXuat)],
  biChan: () => [h('h1', {}, 'Tài khoản này đang bị khóa'), h('p', {}, 'Liên hệ chủ app để mở lại, hoặc đăng nhập bằng tài khoản Google khác.'), h('div', { class: 'hang-nut' }, nutChinh('Thử lại', khoiDong), h('button', { type: 'button', class: 'nut', onclick: () => dangXuat() }, 'Đăng xuất'))],
  loiMang: () => [h('h1', {}, 'Chưa kết nối được'), h('p', {}, 'Kiểm tra mạng rồi thử lại.'), nutChinh('Thử lại', khoiDong)],
  daVao: () => loiDoc ? [h('h1', {}, 'Chưa tải được dữ liệu'), h('p', {}, loiDoc === LOI_DOC ? 'Kiểm tra mạng rồi thử lại.' : loiDoc + '.'), nutChinh('Thử lại', taiLai)] : [h('p', { class: 'mo' }, 'Đang lấy dữ liệu')]
};

/* ---------- Vẽ ---------- */

const danhDau = (a, dung) => { if (dung) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); };

/** Điện thoại: 5 mục, Tổng quan ở giữa, nút Thêm nổi ở góc. Máy tính: nút Thêm rồi mọi phần, cách đều nhau. */
function veDieuHuong() {
  const muc = (ma, hinh, ten, them = {}) => h('a', { href: '#' + ma, ...them }, icon(hinh), icon(hinh + '-fill'), h('span', {}, ten));
  const nutThem = h('button', { type: 'button', id: 'nutThem', 'aria-label': 'Thêm mới', onclick: () => hopThem(dl, manNay().them) }, icon('plus'), h('span', {}, 'Thêm'));
  if (mayTinh.matches) {
    $('dieuHuong').replaceChildren(nutThem, ...MAN.map((t) => muc(t.ma, t.icon, t.tenMay || t.ten, { 'data-man': t.ma })));
  } else {
    const [giua, ...ben] = MUC.map((m) => muc(m.ma, m.icon, m.ten, { 'data-muc': m.ma }));
    giua.className = 'giua';
    $('dieuHuong').replaceChildren(...ben.slice(0, 2), giua, ...ben.slice(2), nutThem);
  }
}

const cuonNgang = {}; // chỗ đang vuốt của từng dải thẻ
function ve() {
  const o = $('noiDung'), t = manNay(), co = !!dl && !['khongQuyen', 'biChan'].includes(vao), nay = homNay();
  const tieuDiem = document.activeElement?.dataset?.k, dangMo = [...o.querySelectorAll('details[open]')].map((d) => d.dataset.d);
  ngayVe = nay;
  manCuoi[t.muc.ma] = t.ma;
  document.title = co ? t.ten + ' | Dashboard' : 'Dashboard cá nhân';
  $('tieuDe').hidden = $('dieuHuong').hidden = !co;
  $('tieuDe').textContent = t.ma === 'homnay' ? tenThu(nay) + ' ' + ngayNgan(nay) : mayTinh.matches ? t.tenMay || t.ten : t.muc.ten;
  $('nutCaiDat').hidden = !co;
  $('phu').hidden = !co || mayTinh.matches || t.muc.man.length < 2;
  $('phu').replaceChildren(...t.muc.man.map((m) => { const a = h('a', { href: '#' + m.ma, 'data-k': 'p' + m.ma }, m.ten); danhDau(a, m.ma === t.ma); return a; }));
  $('dieuHuong').querySelectorAll('a').forEach((a) => {
    const m = a.dataset.muc;
    if (m) a.href = '#' + manCuoi[m];
    danhDau(a, m ? m === t.muc.ma : a.dataset.man === t.ma);
  });
  $('bao').replaceChildren(...(co && vao === 'canDangNhap' ? [h('span', {}, 'Đang xem dữ liệu lần trước.'), nutDangNhap()] : []));
  o.querySelectorAll('[data-cuon]').forEach((d) => { cuonNgang[d.dataset.cuon] = d.scrollLeft; });
  o.className = co ? '' : 'man-hinh';
  o.replaceChildren(...(co ? t.ve(dl, docCaiDat(dl.trang.CaiDat)) : MAN_HINH[vao]()).flat(3).filter(Boolean));
  manDangVe = t.ma;
  o.querySelectorAll('[data-cuon]').forEach((d) => { d.scrollLeft = cuonNgang[d.dataset.cuon] || 0; });
  // Vẽ lại không làm mất phần đang mở và nút đang chọn.
  o.querySelectorAll('details').forEach((d) => { if (dangMo.includes(d.dataset.d)) d.open = true; });
  if (tieuDiem) document.querySelector('[data-k="' + CSS.escape(tieuDiem) + '"]')?.focus({ preventScroll: true });
  veTinhTrang();
}
function veTinhTrang() {
  const gio = dl && new Date(dl.docLuc).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }), cho = tinhGhi.conCho;
  const loi = tinhGhi.loi || (dl && loiDoc);
  $('tinhTrang').className = loi && navigator.onLine ? 'cam' : '';
  $('tinhTrang').textContent = !dl ? ''
    : !navigator.onLine ? 'Mất mạng' + (cho ? ', chờ lưu ' + cho + ' thay đổi' : ', đang xem bản lúc ' + gio)
    : loi || (cho ? 'Đang lưu ' + cho + ' thay đổi' : 'Đã lưu, cập nhật lúc ' + gio);
}
async function taiLai() {
  loiDoc = ''; ve();
  try { await lamMoi(); } catch (e) { loiDoc = e.hetLuot ? e.message : LOI_DOC; ve(); }
}

veDieuHuong();
mayTinh.addEventListener('change', () => { veDieuHuong(); ve(); });
$('boQua').onclick = (e) => { e.preventDefault(); $('noiDung').focus(); };
$('nutCaiDat').append(icon('gear'), 'Cài đặt');
$('nutCaiDat').onclick = () => import('./caidat.js').then((m) => m.hopCaiDat({
  daVao: vao === 'daVao', lanXuat: dl?.trang.CaiDat?.find((d) => d.Ten === 'XuatDriveCuoi')?.GiaTri, conCho: () => tinhGhi.conCho, taiLai
}), () => thongBao('Chưa mở được Cài đặt. Kiểm tra mạng rồi thử lại.'));

datVeLai(ve);
ngheDuLieuMoi((d) => { dl = d; loiDoc = ''; ve(); });
ngheTrangThaiGhi((s) => {
  if (s.loi && s.loi !== tinhGhi.loi && s.loi.startsWith('“')) thongBao(s.loi);
  tinhGhi = s; veTinhTrang();
});
ngheDangNhap((s) => { vao = s; if (s === 'daVao') taiLai(); else ve(); });
// Cuộn dừng thì nhớ chỗ, để quay lại đúng nơi đang xem.
// Cuộn xuống để đọc thì nút Thêm nổi lánh đi cho khỏi che nút Hoãn, Hủy; cuộn lên là hiện lại.
let cuonTruoc = 0;
window.addEventListener('scroll', () => {
  const y = viTri[manDangVe] = scrollY;
  if (Math.abs(y - cuonTruoc) < 8) return;
  $('nutThem').classList.toggle('lanh', y > cuonTruoc && y > 40);
  cuonTruoc = y;
}, { passive: true });
window.addEventListener('hashchange', () => {
  const cho = viTri[manNay().ma] || 0;
  ve();
  $('nutThem').classList.remove('lanh');
  cuonTruoc = cho;
  scrollTo(0, cho);
  if (!document.activeElement?.closest('nav')) $('noiDung').focus({ preventScroll: true });
  $('noiDung').classList.add('vao');
});
window.addEventListener('online', veTinhTrang);
window.addEventListener('offline', veTinhTrang);
const tuLamMoi = () => {
  if (document.visibilityState !== 'visible') return;
  xetBanMoi();
  if (ngayVe !== homNay()) ve(); // qua nửa đêm
  lamMoiNeuCu(docCaiDat(dl?.trang.CaiDat).PhutLamMoi);
};
/* ---------- Bản mới của app ---------- */

// sw.js đổi (tăng KHO) thì trình duyệt tải trọn bản mới rồi mới thay bản cũ. Trang đang mở vẫn là bản cũ, nên báo để tải lại.
let dangKy = null, lucXet = Date.now();
/** App nằm nền rồi bật lại thì trang không tải lại, nên tự hỏi bản mới, cách nhau ít nhất 10 phút. */
function xetBanMoi() {
  if (!dangKy || Date.now() - lucXet < 6e5) return;
  lucXet = Date.now();
  dangKy.update().catch(() => {}); // mất mạng thì lần sau hỏi lại
}
const oBanMoi = h('div', { id: 'banMoi', role: 'status' });
$('dau').after(oBanMoi);
// Trên máy mình không bật, để sửa code là thấy ngay. Thử bằng ?sw=1.
if ('serviceWorker' in navigator && (!['localhost', '127.0.0.1'].includes(location.hostname) || location.search === '?sw=1')) {
  // Lần đầu cài thì chưa có bản cũ nào, không báo.
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => {
    oBanMoi.replaceChildren(h('span', {}, 'Có bản mới'), h('button', { type: 'button', onclick: () => location.reload() }, 'Tải lại'));
  });
  navigator.serviceWorker.register('/sw.js').then((r) => { dangKy = r; }, (e) => console.warn(e));
}

document.addEventListener('visibilitychange', tuLamMoi);
setInterval(tuLamMoi, 6e4);
khoiDong();
