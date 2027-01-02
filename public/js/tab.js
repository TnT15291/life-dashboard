// Nội dung các màn hình. Mỗi hàm nhận dữ liệu và trả về phần tử; khung và điều hướng ở app.js.
import * as x from './xuly.js';
import { COT, lanSau } from './lenh.js';
import { ghi, coDong, aiDangDung, layHaiNam, docHaiNam } from './api.js';
import { icon } from './icon.js';
import { h, homNay, tenThu, thuNgan, ngayNgan, tien, soVN, hanDoc, thongBao, moHop, hoiLai, bieuMau, hopHoan, BIEU_MAU } from './ui.js';

// thangXem trống là theo tháng hiện tại. Không ghi tháng này vào đó, vì app nằm nền qua đầu tháng sẽ kẹt ở tháng cũ.
let locNgay = null, thangXem = null, veLai = () => {};
export const datVeLai = (f) => { veLai = f; };

/* ---------- Lệnh từ nút bấm ---------- */

const lenh = (loai, trang, d, them = {}) => ghi({ loai, trang, idDong: d._id, ten: d[COT[trang][0]], ...them });
const moLai = (v, trangThaiCu) => lenh('molai', 'CongViec', v, { trangThaiCu });
/** Xong hoặc hủy. Việc lặp lại thì thêm lần sau bằng một lệnh riêng; lần sau có sẵn (việc từng mở lại) thì thôi. */
function dongViecLai(loai, v, coLanSau = true) {
  const sau = coLanSau ? lanSau(v, v._id, homNay()) : null, them = sau && !coDong('CongViec', sau.id);
  lenh(loai, 'CongViec', v);
  if (them) ghi({ loai: 'them', trang: 'CongViec', idDong: sau.id, ten: v.Ten, dong: sau.dong });
  thongBao((loai === 'xong' ? 'Đã xong “' : 'Đã hủy “') + v.Ten + '”' + (sau ? '. Lần sau: ' + hanDoc(x.ngayBatDau(sau.dong), homNay()) : ''), 'Hoàn tác', () => {
    if (them) lenh('xoa', 'CongViec', { _id: sau.id, Ten: v.Ten });
    moLai(v, v.TrangThai);
  });
}
const xong = (v) => dongViecLai('xong', v);
function huy(v) {
  if (!lanSau(v, v._id, homNay())) return dongViecLai('huy', v);
  const nut = (chu, coLanSau) => (dong) => h('button', { type: 'button', class: 'nut', onclick: () => { dong(); dongViecLai('huy', v, coLanSau); } }, chu);
  moHop('Hủy “' + v.Ten + '”', (dong) => [h('p', { class: 'mo' }, 'Việc này lặp lại ' + x.TEN_LAP[v.LapLai].toLowerCase() + '.'), h('div', { class: 'hang-nut' }, nut('Chỉ lần này', true)(dong), nut('Dừng lặp lại', false)(dong))]);
}
/** Thêm một dòng mới, kèm các cột người dùng không phải nhập. Trả về mã dòng. */
const themDong = (trang, d) => ghi({ loai: 'them', trang, ten: d[COT[trang][0]], dong: { ...d, ...{ YTuong: { NgayCham: homNay() }, CongViec: { SoLanHoan: 0 } }[trang] } });
const hoan = (v) => hopHoan(v, (n) => { lenh('hoan', 'CongViec', v, { hanMoi: n }); thongBao('Đã hoãn sang ' + hanDoc(n, homNay()).toLowerCase()); });

/** Các giá trị đã dùng ở từng cột, hay dùng nhất đứng trước. */
function goiY(dl, trang) {
  const tc = dl.trang.TaiChinh || [], m = {};
  if (trang === 'TaiChinh') return { Nhom: (o) => x.goiYNhomTien(tc, o('Loai')), ChiTiet: (o) => x.goiYChiTiet(tc, o('Loai'), o('Nhom')) };
  (dl.trang[trang] || []).forEach((d) => Object.entries(d).forEach(([k, v]) => { if (typeof v === 'string' && v) { const c = (m[k] ||= new Map()); c.set(v, (c.get(v) || 0) + 1); } }));
  const kq = Object.fromEntries(Object.entries(m).map(([k, c]) => [k, [...c].sort((a, b) => b[1] - a[1]).map(([v]) => v)]));
  if (trang === 'NhatKyNgay') kq.CamXuc = x.goiYCamXuc(dl.trang.NhatKyNgay); // có sẵn vài cảm xúc ngay từ lần đầu
  return kq;
}

/** Hộp thêm nhanh: mở sẵn biểu mẫu hợp với màn hình đang xem, đổi loại bằng dãy nút trên cùng. */
export function hopThem(dl, trangDau) {
  const nay = homNay();
  const san = {
    CongViec: { HanChot: locNgay && locNgay !== 'tre' ? locNgay : nay, TrangThai: 'Chưa làm' },
    TaiChinh: { Thang: (trangDau === 'TaiChinh' && thangXem) || nay.slice(0, 7), Loai: 'Chi' }, SucKhoe: { Ngay: nay }, ThanhQua: { Tuan: x.thuHai(nay) },
    NhatKyNgay: { Ngay: nay, Gio: x.raNgayGio(new Date()).slice(11) }
  };
  moHop('Thêm mới', (dong) => {
    const o = h('div', { class: 'them-nhanh' });
    const cau = oGhiCau(dong, (chu) => import('./ghinhanh.js').then((m) => m.ghiNhanh(o, chu, dl, { goiY: (t) => goiY(dl, t), luu: themDong, dong, quayLai: () => chon(trangDau) })));
    const chon = (trang) => o.replaceChildren(
      cau,
      h('div', { class: 'loai', role: 'group', 'aria-label': 'Loại' }, Object.entries(BIEU_MAU).map(([t, b]) => h('button', { type: 'button', 'aria-pressed': String(t === trang), onclick: () => chon(t) }, b.ten))),
      bieuMau(trang, san[trang] || {}, goiY(dl, trang), (d) => { dong(); themDong(trang, d); thongBao('Đã thêm'); }));
    chon(trangDau);
    return o;
  });
}
/** Ô ghi bằng một câu, AI tách thành các mục (ghinhanh.js). Chưa có khóa thì chỉ đường tới Cài đặt. */
function oGhiCau(dong, tach) {
  if (!aiDangDung()) return h('button', { type: 'button', class: 'moi-ai', onclick: () => { dong(); document.getElementById('nutCaiDat').click(); } }, icon('sparkle'), h('span', {}, 'Muốn ghi bằng một câu? Nhập khóa AI trong Cài đặt.'), icon('caret-right'));
  const o = h('textarea', { id: 'cauAI', rows: 2, maxlength: 2000, required: true, enterkeyhint: 'send', placeholder: 'mai 9h họp giao ban, cà phê 45k' });
  const nut = h('button', { class: 'nut-chinh' }, icon('sparkle'), 'Tách ra'), loi = h('p', { class: 'loi', role: 'alert' });
  const f = h('form', { class: 'ghi-cau', onsubmit: async (e) => {
    e.preventDefault();
    if (nut.disabled || !o.value.trim()) return;
    loi.textContent = ''; nut.disabled = true; nut.lastChild.textContent = 'Đang tách';
    try { await tach(o.value.trim()); } catch (x) { loi.textContent = x instanceof TypeError ? 'Chưa tải được phần này. Kiểm tra mạng rồi thử lại.' : x.message; }
    nut.disabled = false; nut.lastChild.textContent = 'Tách ra';
  } }, h('label', { for: 'cauAI' }, 'Ghi bằng một câu'), o, loi, nut);
  // Enter để gửi. Đang gõ dấu tiếng Việt thì Enter thuộc về bộ gõ.
  o.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit(); } });
  return f;
}
function hopSua(dl, trang, d, nutThem = () => []) {
  const ten = d.Ten || d.Viec || d.HoatDong || d.ChiTiet || d.Loai || d.GhiChu || 'dòng này';
  moHop('Sửa ' + BIEU_MAU[trang].ten.toLowerCase(), (dong) => bieuMau(trang, d, goiY(dl, trang), (moi) => { dong(); lenh('sua', trang, d, { dong: moi }); thongBao('Đã lưu'); }, [
    nutThem(dong),
    h('button', { type: 'button', class: 'nut-xoa', onclick: () => { dong(); hoiLai('Xóa hẳn “' + ten + '”?', 'Xóa', () => { lenh('xoa', trang, d); thongBao('Đã xóa'); }); } }, icon('trash'), 'Xóa')
  ]));
}

/* ---------- Mảnh dùng chung ---------- */

const nutBam = (chu, lam, them = {}) => h('button', { type: 'button', class: 'nut', onclick: lam, ...them }, chu);
const nutNho = (ten, hinh, v, lam) => h('button', { type: 'button', class: 'nut-nho', 'data-k': hinh + v._id, 'aria-label': ten + ': ' + v.Ten, onclick: lam }, icon(hinh), ten);
const trong = (chu) => h('p', { class: 'trong' }, chu);
const ds = (...muc) => h('ul', { class: 'ds' }, muc);
const gap = (ma, chu, noiDung) => h('details', { class: 'gap', 'data-d': ma }, h('summary', {}, icon('check-circle'), h('span', {}, chu), icon('caret-right')), noiDung);
const nhan = (...chu) => { const c = chu.filter(Boolean); return c.length ? h('span', { class: 'nhan' }, c.map((t) => t instanceof Node ? t : h('span', {}, t))) : ''; };
const than = (d, lam, ...con) => h('button', { type: 'button', class: 'than', 'data-k': 't' + d._id, onclick: lam }, con);
const oXong = (v, lam) => h('button', { type: 'button', class: 'o-xong', 'data-k': 'x' + v._id, 'aria-label': 'Xong: ' + v.Ten, onclick: lam }, h('span', {}, icon('check')));
const nhom = (ten, ...con) => h('section', {}, h('h2', {}, ten), con);

/** Cột dọc có nhãn. gt: [{ so, nhan, ghi }], i nổi bật là hôm nay. */
function bieuDoCot(gt, noi, moTa, tran = 1) {
  const cao = Math.max(tran, ...gt.map((g) => g.so));
  return h('div', { class: 'cot-dung', role: 'img', 'aria-label': moTa }, gt.map((g, i) => h('div', { class: i === noi ? 'noi' : '', title: g.nhan + ': ' + g.ghi },
    h('span', { class: 'ghi' }, g.so ? g.ghi : ''), h('i', g.so ? { style: 'height:' + Math.max(8, g.so / cao * 100) + '%' } : { class: 'khong' }), h('span', {}, g.nhan))));
}
const thanhNgang = (phan, lop = '') => h('span', { class: 'thanh ' + lop, 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.min(100, Math.max(phan ? 2 : 0, phan * 100)) + '%' }));

/** Dải thẻ vuốt ngang, thẻ kế tiếp hé ra ở mép. Máy tính có thêm nút mũi tên. ma để app.js giữ chỗ đang vuốt khi vẽ lại. */
function daiVuot(ma, ten, phu, the) {
  const d = h('ul', { class: 'dai' + (the.length < 2 ? ' mot' : ''), 'data-cuon': ma }, the.map((t) => h('li', {}, t)));
  const nut = (hinh, chieu, nhanNut) => h('button', { type: 'button', class: 'nut-tron', 'aria-label': nhanNut + ': ' + ten, onclick: () => d.scrollBy({ left: chieu * d.clientWidth * .8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, icon(hinh));
  const truoc = nut('caret-left', -1, 'Xem thẻ trước'), sau = nut('caret-right', 1, 'Xem thẻ sau'), mui = h('span', { class: 'mui-ten' }, truoc, sau);
  const xet = () => { const het = d.scrollWidth - d.clientWidth; mui.hidden = het < 4; truoc.disabled = d.scrollLeft < 4; sau.disabled = d.scrollLeft > het - 4; };
  d.addEventListener('scroll', xet, { passive: true });
  new ResizeObserver(xet).observe(d);
  return h('section', {}, h('div', { class: 'dau-nhom' }, h('h2', {}, ten), phu, mui), d);
}

/** Nhãn ngày giờ của việc. Hạn chỉ ghi riêng khi khác ngày bắt đầu. coNgay: chỗ đang hiện chưa cho biết là ngày nào. */
function nhanNgay(v, nay, coNgay) {
  const han = hanDoc(v.HanChot, nay) + (v.conLai > 1 ? ', còn ' + v.conLai + ' ngày' : ''), gio = v.Gio && h('b', {}, v.Gio);
  if (v.muc === 'tre') return [!v.NgayBatDau && gio, coNgay && h('span', { class: 'cam' }, han)];
  if (!v.NgayBatDau) return [gio, coNgay && han];
  return [v.daBatDau ? 'Từ ' + ngayNgan(v.NgayBatDau) : gio, !v.daBatDau && coNgay && 'Bắt đầu ' + hanDoc(v.NgayBatDau, nay).toLowerCase(), v.HanChot && 'Hạn ' + han.toLowerCase()];
}
function dongViec(dl, v, nay, coHan) {
  const soLan = Number(v.SoLanHoan) || 0, tinhTrang = ['Chưa làm', ''].includes(v.TrangThai || '') ? '' : v.TrangThai;
  return h('li', { class: 'viec ' + v.muc },
    oXong(v, () => xong(v)),
    than(v, () => moSuaViec(dl, v), h('span', { class: 'ten' }, v.Ten),
      nhan(...nhanNgay(v, nay, coHan), x.TEN_LAP[v.LapLai], v.Nhom, tinhTrang, soLan > 0 && 'Hoãn ' + soLan + ' lần')),
    nutNho('Hoãn', 'clock', v, () => hoan(v)), nutNho('Hủy', 'prohibit', v, () => huy(v)));
}
// VanDeDaGiaiQuyet là số vấn đề, lời kể nằm ở GhiChu.
const tenTuan = (t) => t.GhiChu || 'Giải quyết ' + (t.VanDeDaGiaiQuyet || 0) + ' vấn đề';
const moSuaViec = (dl, v) => hopSua(dl, 'CongViec', v, (dong) => nutBam('Hủy việc', () => { dong(); huy(v); }));

/* ---------- Tổng quan ---------- */

function manHomNay(dl, cd) {
  const nay = homNay(), t = dl.trang, kq = x.xuLyCongViec(t.CongViec, nay, cd), hn = x.xuLyHomNay(kq, nay);
  const tc = x.xuLyTaiChinh(t.TaiChinh, nay.slice(0, 7)), sk = x.xuLySucKhoe(t.SucKhoe, nay), yt = x.xuLyYTuong(t.YTuong, cd).cho;
  const tuan = x.xuLyThanhQua(t.ThanhQua, t.GioTietKiem).tuan.find((d) => d.Tuan >= x.thuHai(nay)), v = hn.tiep;
  const sap = x.xuLyDaiNgay(kq.mo, nay, 8).filter((c) => c.khoa !== nay && c.ds.length);
  const o = (href, lop, con, lam) => h('a', { href, class: 'o ' + lop, onclick: lam }, con);

  const viec = v ? [v, ...hn.con] : [], homNayCo = v?.toi === 0;
  const xa = x.xuLyHanXa(kq.mo, 7).filter((d) => d !== v); // dải Sắp tới dừng ở 7 ngày, việc xa hơn nằm ở đây
  // Thẻ đầu là việc nên làm ngay, các thẻ sau vuốt sang để xem.
  const theViec = (d, i) => h('section', { class: 'o the-viec' + (i ? '' : ' chinh'), 'aria-label': i ? d.Ten : 'Việc tiếp theo' },
    h('button', { type: 'button', class: 'viec-chinh', onclick: () => moSuaViec(dl, d) }, h('span', { class: 'to' }, d.Ten),
      nhan(...nhanNgay(d, nay, !homNayCo), d.toi === null && 'Chưa có hạn', x.TEN_LAP[d.LapLai], d.Nhom, Number(d.SoLanHoan) > 0 && 'Hoãn ' + d.SoLanHoan + ' lần'), d.GhiChu && h('span', { class: 'ghi-chu' }, d.GhiChu)),
    h('div', { class: 'hang-nut' }, [['Xong', 'check', xong, i ? 'nut-chinh' : 'nut-sang'], ['Hoãn', 'clock', hoan, i ? 'nut' : 'nut-vien'], ['Hủy', 'prohibit', huy, i ? 'nut' : 'nut-vien']].map(([ten, hinh, lam, lop]) =>
      h('button', { type: 'button', class: lop, 'data-k': ten + (i ? d._id : 'chinh'), 'aria-label': ten + ': ' + d.Ten, onclick: () => lam(d) }, icon(hinh), ten))));
  const theNgay = (c) => {
    const tre = c.khoa === 'tre';
    return o('#viec', 'the-ngay' + (tre ? ' tre' : ''), [h('span', { class: 'dau-the' }, h('b', {}, tre && icon('warning-circle'), tre ? 'Trễ hạn' : hanDoc(c.khoa, nay)), h('span', {}, c.ds.length + ' việc')),
      c.ds.slice(0, 3).map((d) => h('span', { class: 'dong-the' }, d.Gio && !tre ? h('b', {}, d.Gio + ' ') : '', d.Ten)), c.ds.length > 3 ? h('span', {}, 'và ' + (c.ds.length - 3) + ' việc nữa') : ''], () => { locNgay = c.khoa; });
  };
  return [
    viec.length ? daiVuot('nay', homNayCo ? 'Hôm nay' : 'Việc tiếp theo', hn.tong ? h('span', { class: 'mo' }, 'Đã xong ' + hn.xong + '/' + hn.tong) : '', viec.map(theViec))
      : h('section', { class: 'o chinh' }, h('p', { class: 'to' }, hn.xong ? 'Xong hết việc hôm nay rồi.' : 'Chưa có việc nào đang mở.')),
    sap.length ? daiVuot('sap', hn.tre ? 'Trễ hạn và sắp tới' : 'Sắp tới', '', sap.map(theNgay)) : '',
    xa.length ? h('section', {}, h('div', { class: 'dau-nhom' }, h('h2', {}, 'Chưa đến hạn'), xa.length > 5 && h('a', { href: '#viec', class: 'nut-chu', onclick: () => { locNgay = null; } }, 'Xem cả ' + xa.length + ' việc')),
      ds(xa.slice(0, 5).map((d) => dongViec(dl, d, nay, true)))) : '',
    nhom('Tiền tháng này', o('#tien', 'the-tien', [h('span', {}, tc.conLai < 0 ? 'Chi vượt thu' : 'Còn lại'), h('b', { class: 'so-vua' + (tc.conLai < 0 ? ' am' : '') }, tien(tc.conLai)),
      h('span', { class: 'thu-chi' }, [['Tổng thu', tc.tongThu], ['Tổng chi', tc.tongChi]].map(([ten, so]) => h('span', {}, h('span', { class: 'mo' }, ten), h('b', {}, tien(so)))))], () => { thangXem = null; })),
    h('div', { class: 'bento' },
      o('#suckhoe', 'sk', [bieuDoCot(sk.ngay.map((n) => ({ so: n.phut, nhan: thuNgan(n.ngay), ghi: '' })), 6, 'Số phút tập 7 ngày qua'), h('span', {}, soVN(sk.phut) + ' phút tập trong 7 ngày')]),
      o('#ytuong', 'yt', [icon('lightbulb'), h('b', { class: 'so' }, String(yt.length)), h('span', {}, 'ý tưởng chờ chốt')]),
      o('#ketqua', 'rong kq', [icon('trophy'), tuan ? h('span', {}, h('b', {}, tenTuan(tuan)), h('span', { class: 'mo' }, soVN(tuan.GioTapTrungSau) + ' giờ tập trung tuần này')) : h('span', {}, h('b', {}, 'Chưa ghi kết quả tuần này'), h('span', { class: 'mo' }, 'Bạn đã giải quyết được vấn đề nào?')), icon('caret-right')])
    )];
}

/* ---------- Việc: theo hạn ---------- */

function manViec(dl, cd) {
  const nay = homNay(), kq = x.xuLyCongViec(dl.trang.CongViec, nay, cd), dai = x.xuLyDaiNgay(kq.mo, nay, 7);
  if (!dai.some((c) => c.khoa === locNgay)) locNgay = null;
  const loc = dai.find((c) => c.khoa === locNgay);
  const chon = (k) => { locNgay = locNgay === k ? null : k; veLai(); };
  const ngay = (c, i) => {
    const tre = i === 0, ten = tre ? 'Trễ hạn' : hanDoc(c.khoa, nay), n = c.ds.length;
    return h('button', { type: 'button', class: (tre && n ? 'tre' : '') + (i === 1 ? ' nay' : ''), 'data-k': 'n' + i, 'aria-pressed': String(locNgay === c.khoa), 'aria-label': ten + ', ' + n + ' việc', onclick: () => chon(c.khoa) },
      h('span', {}, tre ? 'Trễ' : thuNgan(c.khoa)), h('b', {}, tre ? icon(n ? 'warning-circle' : 'check-circle') : String(Number(c.khoa.slice(8)))), h('span', { class: 'dem' }, n ? String(n) : ''));
  };
  const daDong = (v) => h('li', { class: 'viec' }, h('div', { class: 'than' }, h('span', { class: 'ten gach' }, v.Ten), nhan(v.TrangThai, ngayNgan(v.NgayXong), v.Nhom)),
    nutBam('Mở lại', () => { moLai(v); thongBao('Đã mở lại “' + v.Ten + '”'); }, { 'aria-label': 'Mở lại: ' + v.Ten }));
  return [
    h('div', { class: 'tuan', role: 'group', 'aria-label': 'Lọc việc theo ngày' }, dai.map(ngay)),
    loc ? h('section', {}, h('div', { class: 'dau-nhom' }, h('h2', {}, loc.khoa === 'tre' ? 'Trễ hạn' : hanDoc(loc.khoa, nay)), h('button', { type: 'button', class: 'nut-chu', onclick: () => chon(locNgay) }, 'Xem tất cả')),
      loc.ds.length ? ds(loc.ds.map((v) => dongViec(dl, v, nay, loc.khoa === 'tre'))) : trong('Không có việc nào vào ngày này.'))
      : kq.mo.length ? x.chiaNhom(kq.mo).map((n) => nhom(n.ten, ds(n.ds.map((v) => dongViec(dl, v, nay, !['Hôm nay', 'Ngày mai', 'Chưa có hạn'].includes(n.ten))))))
        : trong('Không còn việc nào đang mở. Bấm “Thêm” khi có việc mới.'),
    kq.dong.length ? gap('dong', 'Đã xong ' + kq.xongTuanNay + ' việc tuần này' + (kq.dungHan ? ', đúng hạn ' + kq.dungHan.dung + '/' + kq.dungHan.tong + ' trong 30 ngày' : ''), ds(kq.dong.slice(0, 30).map(daDong))) : ''
  ];
}

/* ---------- Việc: dàn trải ---------- */

function manDanTrai(dl, cd) {
  const nay = homNay(), mo = x.xuLyCongViec(dl.trang.CongViec, nay, cd).mo, kq = x.xuLyDanTrai(mo);
  if (!mo.length) return [trong('Chưa có việc nào đang mở.')];
  const tre = (g) => g.ds.filter((v) => v.muc === 'tre').length, lon = kq.nhom[0].ds.length;
  return [
    h('p', { class: 'cau-lon' }, mo.length + ' việc đang mở, trải trên ' + kq.nhom.length + ' nhóm' + '.'),
    // Độ rộng ô theo số việc: nhóm chiếm nhiều chỗ nhất là nhóm đang kéo bạn nhiều nhất.
    h('section', {}, h('h2', {}, 'Theo nhóm'), h('div', { class: 'manh' }, kq.nhom.map((g, i) => h('div', { class: i === 0 ? 'dam' : '', style: 'flex-grow:' + g.ds.length + ';flex-basis:' + Math.max(28, g.ds.length / lon * 52) + '%' },
      h('b', { class: 'so' }, String(g.ds.length)), h('span', {}, g.ten), tre(g) ? h('span', { class: 'the-tre' }, 'Trễ ' + tre(g)) : '')))),
    kq.hoanNhieu.length ? h('section', {}, h('h2', {}, 'Hoãn từ 2 lần trở lên'), h('p', { class: 'mo' }, 'Làm, chia nhỏ hoặc hủy hẳn.'), ds(kq.hoanNhieu.map((v) => dongViec(dl, v, nay, true)))) : ''
  ];
}

/* ---------- Việc: ý tưởng ---------- */

const LOP_UT = { 'Làm gấp': 'gap-ngay', 'Lên lịch': 'len-lich' };
const diemO = (v) => h('span', { class: 'diem ' + (LOP_UT[v.nhomUT] || '') }, v.diem === null ? '?' : soVN(v.diem));
/** Bốn mục chấm, mỗi mục một vạch 5 nấc. */
const bonDiem = (v) => v.diem === null ? h('span', { class: 'mo' }, 'Bấm để chấm điểm') : h('span', { class: 'bon-diem' }, [['Ảnh hưởng', v.AnhHuong], ['Khẩn cấp', v.KhanCap], ['Phù hợp', v.PhuHop], ['Công sức', v.CongSuc]]
  .map(([ten, n]) => h('span', {}, ten, h('b', {}, String(n)))));

function manYTuong(dl, cd) {
  const kq = x.xuLyYTuong(dl.trang.YTuong, cd);
  const dat = (v, trangThai) => lenh('chotYTuong', 'YTuong', v, { trangThai });
  const gatBo = (v) => { dat(v, 'Gạt bỏ'); thongBao('Đã gạt bỏ “' + v.Ten + '”', 'Hoàn tác', () => dat(v, '')); };
  // Chọn làm thì ý tưởng thành một việc có hạn. Hai lệnh riêng, mỗi lệnh một dòng. Đã có việc trùng tên đang mở thì chỉ chốt.
  const chonLam = (v) => {
    if ((dl.trang.CongViec || []).some((d) => d.Ten === v.Ten && !['Xong', 'Hủy'].includes(d.TrangThai))) {
      dat(v, 'Chọn làm');
      return thongBao('Đã chọn làm, việc này có sẵn ở Theo hạn', 'Hoàn tác', () => dat(v, ''));
    }
    moHop('Chọn làm “' + v.Ten + '”', (dong) => [h('p', { class: 'mo' }, 'Ý tưởng sẽ thành một việc ở Theo hạn. Nên đổi tên thành bước đầu tiên cần làm.'),
      bieuMau('CongViec', { Ten: v.Ten, HanChot: x.congNgay(homNay(), 7), TrangThai: 'Chưa làm' }, goiY(dl, 'CongViec'), (d) => {
        dong();
        const id = themDong('CongViec', d);
        dat(v, 'Chọn làm');
        thongBao('Đã thêm việc “' + d.Ten + '” vào Theo hạn', 'Hoàn tác', () => { lenh('xoa', 'CongViec', { _id: id, Ten: d.Ten }); dat(v, ''); });
      })]);
  };
  const the = (v) => h('li', { class: 'the-y' }, than(v, () => hopSua(dl, 'YTuong', v), h('span', { class: 'ten' }, v.Ten), bonDiem(v)), diemO(v),
    h('div', { class: 'hang-nut' }, h('button', { type: 'button', class: 'nut dam', onclick: () => chonLam(v) }, icon('check'), 'Chọn làm'), h('button', { type: 'button', class: 'nut', onclick: () => gatBo(v) }, icon('prohibit'), 'Gạt bỏ')));
  const daChot = (v) => h('li', { class: 'viec' }, h('div', { class: 'than' }, h('span', { class: 'ten' }, v.Ten), nhan(v.TrangThai, ngayNgan(v.NgayChot))), nutBam('Xét lại', () => dat(v, '')));
  return [
    kq.cho.length ? nhom(kq.cho.length + ' ý tưởng chờ chốt', h('ul', { class: 'cac-y' }, kq.cho.map(the))) : trong('Không có ý tưởng nào chờ chốt. Ghi lại ngay khi vừa nghĩ ra.'),
    kq.daChot.length ? gap('yt', 'Đã chốt ' + kq.daChot.length + ' ý tưởng', ds(kq.daChot.map(daChot))) : ''
  ];
}

/* ---------- Tiền ---------- */

function manTien(dl) {
  const thangNay = homNay().slice(0, 7);
  const thang = thangXem || thangNay, kq = x.xuLyTaiChinh(dl.trang.TaiChinh, thang), [y, m] = thang.split('-').map(Number);
  const doi = (k) => { const t = x.raNgay(new Date(y, m - 1 + k, 1)).slice(0, 7); thangXem = t === thangNay ? null : t; veLai(); };
  const muc = (g, ten, tong) => h('details', { class: 'khoan', 'data-d': ten + g.ten },
    h('summary', {}, h('span', { class: 'dong-dau' }, h('span', {}, g.ten), h('b', {}, tien(g.tong))), thanhNgang(g.tong / tong), h('span', { class: 'mo' }, Math.round(g.tong / tong * 100) + '%')),
    h('ul', {}, g.ds.map((d) => h('li', {}, than(d, () => hopSua(dl, 'TaiChinh', d), h('span', {}, d.ChiTiet || d.GhiChu || g.ten), h('span', {}, tien(d.SoTien)))))));
  const phan = (ten, cac, tong) => cac.length ? h('section', {}, h('div', { class: 'dau-nhom' }, h('h2', {}, ten), h('b', {}, tien(tong))), h('div', { class: 'ds' }, cac.map((g) => muc(g, ten, tong)))) : '';
  const am = kq.conLai < 0;
  return [
    h('div', { class: 'o chinh tien-thang' },
      h('div', { class: 'chon-thang' }, h('button', { type: 'button', 'aria-label': 'Tháng trước', 'data-k': 'tt', onclick: () => doi(-1) }, icon('caret-left')), h('b', {}, 'Tháng ' + m + '/' + y), h('button', { type: 'button', 'aria-label': 'Tháng sau', 'data-k': 'ts', disabled: thang >= thangNay, onclick: () => doi(1) }, icon('caret-right'))),
      h('p', {}, am ? 'Chi vượt thu' : 'Còn lại'), h('p', { class: 'so-lon' + (am ? ' am' : '') }, tien(kq.conLai)),
      kq.tongThu ? [thanhNgang(kq.tongChi / kq.tongThu), h('p', {}, 'Đã chi ' + Math.round(kq.tongChi / kq.tongThu * 100) + '% của ' + tien(kq.tongThu))] : ''),
    kq.thu.length || kq.chi.length ? h('div', { class: 'hai-cot' }, phan('Chi', kq.chi, kq.tongChi), phan('Thu', kq.thu, kq.tongThu)) : trong('Tháng này chưa ghi khoản nào. Bấm “Thêm” để ghi.')
  ];
}

/* ---------- Bản thân: sức khỏe ---------- */

function manSucKhoe(dl) {
  const kq = x.xuLySucKhoe(dl.trang.SucKhoe, homNay());
  const so = (n, chu) => h('div', {}, h('b', { class: 'so' }, n), h('span', {}, chu));
  return [
    h('section', { class: 'o bieu-do', 'aria-label': '7 ngày qua' },
      h('div', { class: 'ba-so' }, so(kq.soNgayTap + '/7', 'ngày có tập'), so(soVN(kq.phut), 'phút'), so(soVN(kq.km), 'km')),
      bieuDoCot(kq.ngay.map((n) => ({ so: n.phut, nhan: thuNgan(n.ngay), ghi: n.phut + '′' })), 6, 'Số phút tập 7 ngày: ' + kq.ngay.map((n) => thuNgan(n.ngay) + ' ' + n.phut).join(', '))),
    kq.ds.length ? nhom('Các buổi gần đây', ds(kq.ds.slice(0, 20).map((d) => h('li', { class: 'viec' }, than(d, () => hopSua(dl, 'SucKhoe', d), h('span', { class: 'ten' }, d.Loai), nhan(tenThu(d.Ngay) + ' ' + ngayNgan(d.Ngay), d.Km !== '' && soVN(d.Km) + ' km')), h('b', { class: 'cuoi-dong' }, d.Phut !== '' ? soVN(d.Phut) + '′' : ''))))) : trong('Chưa có buổi tập nào. Đi bộ 10 phút cũng tính.')
  ];
}

/* ---------- Bản thân: kết quả ---------- */

function manKetQua(dl) {
  const kq = x.xuLyThanhQua(dl.trang.ThanhQua, dl.trang.GioTietKiem), p = kq.phutMoiTuan;
  const tuan = (t) => h('li', {}, than(t, () => hopSua(dl, 'ThanhQua', t), h('span', { class: 'mo' }, 'Tuần ' + ngayNgan(t.Tuan)), h('span', { class: 'ten' }, tenTuan(t)),
    nhan(Number(t.VanDeDaGiaiQuyet) > 0 && t.GhiChu && t.VanDeDaGiaiQuyet + ' vấn đề', t.GioTapTrungSau !== '' && soVN(t.GioTapTrungSau) + ' giờ tập trung', Number(t.YTuongGatBo) > 0 && 'Gạt bỏ ' + t.YTuongGatBo + ' ý tưởng')));
  const viecAI = (r) => h('li', { class: 'viec' }, than(r, () => hopSua(dl, 'GioTietKiem', r), h('span', { class: 'ten' }, r.Viec), nhan('Từ ' + r.PhutTruocKhiCoAI + ' còn ' + r.PhutCoAI + ' phút', r.SoLanMoiTuan + ' lần mỗi tuần')), h('b', { class: 'cuoi-dong' }, r.phut + '′'));
  return [
    p ? h('section', { class: 'o chinh ai' }, icon('sparkle'), h('p', { class: 'to' }, 'AI tiết kiệm cho bạn ' + (p >= 60 ? soVN(p / 60) + ' giờ' : p + ' phút') + ' mỗi tuần')) : '',
    h('div', { class: 'hai-cot' },
      kq.tuan.length ? nhom('Vấn đề đã giải quyết', h('ol', { class: 'dong-tg' }, kq.tuan.map(tuan))) : trong('Cuối tuần ghi lại một vấn đề đã giải quyết được.'),
      kq.tietKiem.length ? nhom('Việc có AI giúp', ds(kq.tietKiem.map(viecAI))) : '')
  ];
}

/* ---------- Bản thân: nhật ký ---------- */

function manNhatKy(dl) {
  const nay = homNay(), kq = x.xuLyNhatKyNgay(dl.trang.NhatKyNgay, nay), muc = x.tenMucCamXuc;
  const so = (n, chu) => h('div', {}, h('b', { class: 'so' }, n), h('span', {}, chu));
  const tenNgay = (n) => n === nay ? 'Hôm nay' : n === x.congNgay(nay, -1) ? 'Hôm qua' : tenThu(n) + ' ' + ngayNgan(n);
  const dong = (d) => h('li', { class: 'viec' }, than(d, () => hopSua(dl, 'NhatKyNgay', d),
    h('span', { class: 'ten' }, d.HoatDong || d.CamXuc || 'Không ghi hoạt động'),
    nhan(d.Gio && h('b', {}, d.Gio), muc(d.MucCamXuc) && 'Thấy ' + muc(d.MucCamXuc).toLowerCase(), d.HoatDong && d.CamXuc, d.ViTri && h('span', { class: 'vi-tri' }, icon('map-pin'), d.ViTri)),
    d.GhiChu && h('span', { class: 'ghi-chu' }, d.GhiChu)));
  return [
    kq.homNayCo ? '' : h('section', { class: 'o chinh hoi-nay' }, h('p', { class: 'to' }, 'Hôm nay bạn thấy thế nào?'),
      h('button', { type: 'button', class: 'nut-sang', onclick: () => hopThem(dl, 'NhatKyNgay') }, icon('notebook'), 'Ghi nhật ký')),
    h('section', { class: 'o bieu-do', 'aria-label': 'Cảm xúc 7 ngày qua' },
      h('div', { class: 'ba-so' }, so(muc(kq.trungBinh) || 'Chưa có', 'trung bình 7 ngày'), so(kq.soNgayGhi + '/7', 'ngày có ghi'), so(kq.hayGap[0]?.ten || 'Chưa có', 'hay gặp nhất')),
      bieuDoCot(kq.ngay.map((n) => ({ so: n.muc || 0, nhan: thuNgan(n.ngay), ghi: n.muc ? soVN(n.muc) : '' })), 6,
        'Mức cảm xúc 7 ngày, 1 là rất tệ, 5 là rất tốt: ' + kq.ngay.map((n) => thuNgan(n.ngay) + ' ' + (muc(n.muc) || 'chưa ghi').toLowerCase()).join(', '), 5)),
    kq.theoNgay.length ? kq.theoNgay.slice(0, 30).map((g) => nhom(tenNgay(g.ngay), ds(g.ds.map(dong))))
      : trong('Chưa có dòng nhật ký nào. Ghi vài chữ về hôm nay: đã làm gì, thấy thế nào.')
  ];
}

/* ---------- Bản thân: báo cáo năm ---------- */

let namXem = 0, baoCao = null, dangTaiNam = false, loiNam = ''; // baoCao: module baocao.js, tải khi dùng
function taiNam(nam) {
  dangTaiNam = true;
  Promise.all([import('./baocao.js'), docHaiNam(nam)]).then(([m]) => { baoCao = m; return true; }, (e) => {
    if (e.chuaVao && navigator.onLine) return false; // đang đăng nhập: vào xong app tự vẽ lại rồi tải
    console.warn(e);
    loiNam = e.hetLuot ? e.message + '.' : 'Chưa lấy được số liệu cả năm. Kiểm tra mạng rồi thử lại.';
    return true;
  }).then((ve) => { dangTaiNam = false; if (ve) veLai(); });
}
function manBaoCao(dl) {
  const nay = homNay(), namNay = Number(nay.slice(0, 4));
  namXem ||= nay.slice(5, 7) === '01' ? namNay - 1 : namNay; // tháng 1 là lúc nhìn lại năm vừa qua
  const co = layHaiNam(namXem);
  if ((!co || Date.now() - co.luc > 18e5) && !dangTaiNam && !loiNam) taiNam(namXem);
  if (co && baoCao) return baoCao.veBaoCao(baoCao.xuLyNam({ ...co.trang, TaiChinh: dl.trang.TaiChinh, YTuong: dl.trang.YTuong, ThanhQua: dl.trang.ThanhQua }, namXem, x.raNgayGio(new Date())), namNay, (n) => { namXem += n; loiNam = ''; veLai(); });
  return loiNam ? [h('p', { class: 'trong', role: 'alert' }, loiNam), h('div', {}, h('button', { type: 'button', class: 'nut-chinh', onclick: () => { loiNam = ''; veLai(); } }, 'Thử lại'))]
    : [h('p', { class: 'mo', role: 'status' }, 'Đang lấy số liệu năm ' + namXem + ' và ' + (namXem - 1))];
}

/** Mã màn hình là phần sau dấu # của địa chỉ. them: biểu mẫu mở sẵn khi bấm Thêm.
 *  Điện thoại hiện 5 mục, mục đầu (Tổng quan) nằm giữa thanh, mỗi mục có thể có phần con; máy tính hiện thẳng mọi phần (tenMay, icon của từng phần). */
export const MUC = [
  { ma: 'homnay', ten: 'Tổng quan', icon: 'house', man: [{ ma: 'homnay', ten: 'Tổng quan', icon: 'house', ve: manHomNay, them: 'CongViec' }] },
  { ma: 'viec', ten: 'Việc', icon: 'list-checks', man: [
    { ma: 'viec', ten: 'Theo hạn', tenMay: 'Việc theo hạn', icon: 'calendar-dots', ve: manViec, them: 'CongViec' },
    { ma: 'dantrai', ten: 'Dàn trải', icon: 'squares-four', ve: manDanTrai, them: 'CongViec' }] },
  { ma: 'ytuong', ten: 'Ý tưởng', icon: 'lightbulb', man: [{ ma: 'ytuong', ten: 'Ý tưởng', icon: 'lightbulb', ve: manYTuong, them: 'YTuong' }] },
  { ma: 'tien', ten: 'Tiền', icon: 'wallet', man: [{ ma: 'tien', ten: 'Tiền', icon: 'wallet', ve: manTien, them: 'TaiChinh' }] },
  { ma: 'banthan', ten: 'Bản thân', icon: 'user-circle', man: [{ ma: 'suckhoe', ten: 'Sức khỏe', icon: 'heartbeat', ve: manSucKhoe, them: 'SucKhoe' }, { ma: 'ketqua', ten: 'Kết quả', icon: 'trophy', ve: manKetQua, them: 'ThanhQua' },
    { ma: 'nhatky', ten: 'Nhật ký', icon: 'notebook', ve: manNhatKy, them: 'NhatKyNgay' },
    { ma: 'baocao', ten: 'Báo cáo', tenMay: 'Báo cáo năm', icon: 'chart-bar', ve: manBaoCao, them: 'CongViec' }] }
];
