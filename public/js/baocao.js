// Báo cáo năm: số liệu một năm đặt cạnh năm trước. Tải khi mở. Không gọi mạng: tab.js đưa dữ liệu hai năm vào.
import { cachNgay, tenMucCamXuc } from './xuly.js';
import { h, tien, soVN, ngayNgan } from './ui.js';
import { icon } from './icon.js';

const so = (v) => Number(v) || 0;
const tong = (ds, cot) => ds.reduce((t, r) => t + so(r[cot]), 0);
const tron = (n) => Math.round(n * 10) / 10;

/** Số liệu từ đầu năm đến moc (yyyy-MM-dd HH:mm). Mỗi phần có tu: ngày ghi đầu tiên, '' là cả kỳ chưa ghi gì.
 *  Cách đếm việc, buổi tập, vấn đề giống taoBoNho_ trong apps-script/XuatBoNho.gs, để hai nơi ra cùng một số. */
function motKy(trang, nam, moc) {
  const dau = nam + '-01-01', cuoi = moc.slice(0, 10);
  const trong = (s) => { const n = String(s || '').slice(0, 10); return n >= dau && n <= cuoi; };
  const loc = (t, cot) => (trang[t] || []).filter((r) => trong(r[cot]));
  const som = (...ngay) => ngay.filter(trong).sort()[0]?.slice(0, 10) || '';

  const viec = (trang.CongViec || []).filter((v) => v.TrangThai !== 'Hủy');
  const daXong = (v) => v.TrangThai === 'Xong' && (!v.NgayXong || v.NgayXong <= cuoi);
  const xong = viec.filter((v) => daXong(v) && trong(v.NgayXong)), coHan = viec.filter((v) => trong(v.HanChot));
  const dung = coHan.filter((v) => daXong(v) && v.NgayXong <= v.HanChot).length;
  const tre = coHan.filter((v) => daXong(v) ? v.NgayXong > v.HanChot : v.HanChot + ' ' + (!v.NgayBatDau && v.Gio || '23:59') < moc).length;
  const nk = loc('NhatKy', 'ThoiGian');

  const tc = (trang.TaiChinh || []).filter((r) => r.Thang >= dau.slice(0, 7) && r.Thang <= moc.slice(0, 7));
  const thu = tc.filter((r) => r.Loai === 'Thu'), chi = tc.filter((r) => r.Loai === 'Chi'), nhomChi = {};
  chi.forEach((r) => { const k = r.Nhom || 'Khác'; nhomChi[k] = (nhomChi[k] || 0) + so(r.SoTien); });

  const tap = loc('SucKhoe', 'Ngay').filter((r) => !/ngủ/i.test(r.Loai)), tq = loc('ThanhQua', 'Tuan');
  // Dữ liệu cũ có thể ghi vấn đề bằng chữ, mỗi dòng chữ là một vấn đề.
  const vanDe = (v) => isNaN(v) ? String(v ?? '').split('\n').filter((d) => d.trim()).length : so(v);
  const ytMoi = loc('YTuong', 'NgayCham'), chot = loc('YTuong', 'NgayChot').filter((r) => r.TrangThai), bo = chot.filter((r) => /bỏ/i.test(r.TrangThai)).length;

  // Cảm xúc: trung bình của từng ngày, như màn hình Nhật ký, để ngày ghi nhiều dòng không lấn át.
  const nky = loc('NhatKyNgay', 'Ngay'), theoNgay = new Map();
  nky.filter((r) => so(r.MucCamXuc) > 0).forEach((r) => theoNgay.set(r.Ngay, [...(theoNgay.get(r.Ngay) || []), so(r.MucCamXuc)]));
  const mucNgay = [...theoNgay.values()].map((ds) => ds.reduce((t, n) => t + n, 0) / ds.length);

  return {
    viec: { tu: som(...xong.map((v) => v.NgayXong), ...coHan.map((v) => v.HanChot)), xong: xong.length, dungHan: dung + tre ? Math.round(dung / (dung + tre) * 100) : null },
    hoan: { tu: som(...nk.map((r) => r.ThoiGian)), lan: nk.filter((r) => r.HanhDong === 'Hoãn').length },
    tien: { tu: tc.length ? tc.map((r) => r.Thang).sort()[0] + '-01' : '', thu: tong(thu, 'SoTien'), ngoaiLuong: tong(thu.filter((r) => r.Nhom !== 'Lương'), 'SoTien'), chi: tong(chi, 'SoTien'), conLai: tong(thu, 'SoTien') - tong(chi, 'SoTien'), nhomChi },
    tap: { tu: som(...tap.map((r) => r.Ngay)), buoi: tap.length, phut: tong(tap, 'Phut'), km: tron(tong(tap, 'Km')) },
    ketQua: { tu: som(...tq.map((r) => r.Tuan)), vanDe: tq.reduce((t, r) => t + vanDe(r.VanDeDaGiaiQuyet), 0), gio: tron(tong(tq, 'GioTapTrungSau')) },
    yTuong: { tu: som(...ytMoi.map((r) => r.NgayCham), ...chot.map((r) => r.NgayChot)), moi: ytMoi.length, lam: chot.length - bo, bo },
    nhatKy: { tu: som(...nky.map((r) => r.Ngay)), ngay: new Set(nky.map((r) => r.Ngay)).size, muc: mucNgay.length ? tron(mucNgay.reduce((t, n) => t + n, 0) / mucNgay.length) : null }
  };
}

/** Cộng dồn thu chi đến hết tháng den (yyyy-MM). nam: từng tháng của năm đó; tatCa: từng năm, từ dòng đầu tiên đã ghi.
 *  Mỗi dòng có khoa, thu, chi, conLai của riêng kỳ đó và don là cộng dồn tới hết kỳ đó. */
export function congDonTien(rows = [], nam, den) {
  const ds = rows.filter((r) => r.Thang && r.Thang <= den), dau = ds.map((r) => r.Thang).sort()[0] || '';
  const gom = (ds, dai) => {
    const m = new Map();
    ds.forEach((r) => { const k = r.Thang.slice(0, dai), g = m.get(k) || { khoa: k, thu: 0, chi: 0 }; if (r.Loai === 'Thu') g.thu += so(r.SoTien); if (r.Loai === 'Chi') g.chi += so(r.SoTien); m.set(k, g); });
    let don = 0;
    return [...m.values()].sort((a, b) => a.khoa.localeCompare(b.khoa)).map((g) => ({ ...g, conLai: g.thu - g.chi, don: don += g.thu - g.chi }));
  };
  return { dau, nam: gom(ds.filter((r) => r.Thang.startsWith(nam + '-')), 7), tatCa: gom(ds, 4) };
}

// [phần, [[nguồn, khóa, tên, kiểu, tốt]]]. tốt: 1 là tăng thì tốt, -1 là giảm thì tốt, 0 là không khen chê.
const MAT = [
  ['Công việc', [['viec', 'xong', 'Việc đã xong', 'so', 1], ['viec', 'dungHan', 'Đúng hạn', 'phanTram', 1], ['hoan', 'lan', 'Lần hoãn', 'so', -1]]],
  ['Tiền', [['tien', 'thu', 'Tổng thu', 'tien', 1], ['tien', 'ngoaiLuong', 'Thu ngoài lương', 'tien', 1], ['tien', 'chi', 'Tổng chi', 'tien', 0], ['tien', 'conLai', 'Còn lại', 'tien', 1]]],
  ['Sức khỏe', [['tap', 'buoi', 'Buổi tập', 'so', 1], ['tap', 'phut', 'Phút tập', 'so', 1], ['tap', 'km', 'Số km', 'so', 1]]],
  ['Kết quả', [['ketQua', 'vanDe', 'Vấn đề đã giải quyết', 'so', 1], ['ketQua', 'gio', 'Giờ tập trung sâu', 'so', 1]]],
  ['Ý tưởng', [['yTuong', 'moi', 'Ý tưởng mới', 'so', 0], ['yTuong', 'lam', 'Chọn làm', 'so', 0], ['yTuong', 'bo', 'Gạt bỏ', 'so', 0]]],
  ['Nhật ký', [['nhatKy', 'ngay', 'Ngày có ghi', 'so', 0], ['nhatKy', 'muc', 'Cảm xúc trung bình', 'camXuc', 1]]]
];

/** So một năm với năm trước. Năm đang chạy thì chỉ so đến cùng ngày này năm trước. luc: yyyy-MM-dd HH:mm lúc xem.
 *  Kỳ nào mất hơn một phần tư đầu chưa ghi thì số đếm không đem ra khen chê, tỉ lệ và trung bình thì vẫn so được. */
export function xuLyNam(trang, nam, luc) {
  const dangChay = String(nam) === luc.slice(0, 4), moc = (y) => y + (dangChay ? luc.slice(4) : '-12-31 23:59');
  const nay = motKy(trang, nam, moc(nam)), truoc = motKy(trang, nam - 1, moc(nam - 1));
  const thieu = (y, tu) => !!tu && cachNgay(y + '-01-01', tu) > (cachNgay(y + '-01-01', moc(y).slice(0, 10)) + 1) / 4;
  const hon = [], kem = [];
  const mat = MAT.map(([ten, ds]) => ({
    ten,
    dong: ds.map(([nguon, khoa, tenSo, kieu, tot]) => {
      const a = nay[nguon].tu ? nay[nguon][khoa] : null, b = truoc[nguon].tu ? truoc[nguon][khoa] : null;
      // Năm nào ghi thiếu phần đầu thì nói rõ, để "giảm 75%" không bị hiểu là làm ít đi.
      const ghiTu = [[nam - 1, truoc], [nam, nay]].filter(([y, k]) => thieu(y, k[nguon].tu)).map(([y, k]) => y + ' mới ghi từ ' + ngayNgan(k[nguon].tu)).join(', ');
      const lech = a === null || b === null ? null : tron(a - b);
      const soDuoc = kieu === 'phanTram' || kieu === 'camXuc' || !ghiTu;
      if (lech && tot && soDuoc) (lech * tot > 0 ? hon : kem).push(tenSo);
      return { ten: tenSo, kieu, nay: a, truoc: b, lech, ghiTu };
    })
  }));
  const nhomChi = [...new Set([...Object.keys(nay.tien.nhomChi), ...Object.keys(truoc.tien.nhomChi)])]
    .map((ten) => ({ ten, nay: nay.tien.nhomChi[ten] || 0, truoc: truoc.tien.nhomChi[ten] || 0 }))
    .sort((a, b) => (a.ten === 'Khác') - (b.ten === 'Khác') || b.nay - a.nay || b.truoc - a.truoc);
  const co = (k) => Object.values(k).some((p) => p.tu);
  return { nam, dangChay, den: moc(nam).slice(0, 10), congDon: congDonTien(trang.TaiChinh, nam, luc.slice(0, 7)), mat, nhomChi, hon, kem, coNay: co(nay), coTruoc: co(truoc) };
}

/* ---------- Vẽ ---------- */

const HIEN = { so: soVN, tien, phanTram: (n) => n + '%', camXuc: (n) => tenMucCamXuc(n) + ' (' + soVN(n) + ')' };
/** Ví dụ "2025: 80, tăng 12 (15%)". */
function soSanh(d, namTruoc) {
  if (d.truoc === null) return namTruoc + ': chưa ghi';
  const cu = namTruoc + ': ' + HIEN[d.kieu](d.truoc);
  if (d.lech === null) return cu;
  if (!d.lech) return cu + ', không đổi';
  const lon = Math.abs(d.lech), chu = d.kieu === 'tien' ? tien(lon) : d.kieu === 'phanTram' ? lon + ' điểm phần trăm' : soVN(lon);
  const tyLe = ['so', 'tien'].includes(d.kieu) && d.truoc > 0 && d.nay >= 0 ? ' (' + Math.round(lon / d.truoc * 100) + '%)' : '';
  return cu + ', ' + (d.lech > 0 ? 'tăng ' : 'giảm ') + chu + tyLe;
}

/** doi(n): sang năm khác, n là -1 hoặc 1. */
export function veBaoCao(kq, namNay, doi) {
  const cu = kq.nam - 1, nut = (nhan, k, hinh, n, tat) => h('button', { type: 'button', 'aria-label': nhan, 'data-k': k, disabled: tat, onclick: () => doi(n) }, icon(hinh));
  const cau = (ten, ds) => ds.length ? h('p', {}, h('b', {}, ten + ': '), ds.join(', ').toLowerCase()) : '';
  const phan = (m) => {
    const chung = m.dong[0].ghiTu;
    return h('section', {}, h('h2', {}, m.ten), chung ? h('p', { class: 'mo' }, chung + '. So chỉ để tham khảo.') : '',
      h('ul', { class: 'ds' }, m.dong.map((d) => h('li', { class: 'viec' },
        h('div', { class: 'than' }, h('span', { class: 'ten' }, d.ten), h('span', { class: 'mo' }, soSanh(d, cu) + (d.ghiTu && d.ghiTu !== chung ? '. ' + d.ghiTu : ''))),
        h('b', { class: 'cuoi-dong' + (d.kieu === 'tien' && d.nay < 0 ? ' am' : '') }, d.nay === null ? 'Chưa ghi' : HIEN[d.kieu](d.nay))))));
  };
  // Bảng cộng dồn: mỗi kỳ một dòng, dòng cuối là tổng dư hay thiếu.
  const dongTien = (ten, phu, n) => h('li', { class: 'viec' }, h('div', { class: 'than' }, h('span', { class: 'ten' }, ten), h('span', { class: 'mo' }, phu)), h('b', { class: 'cuoi-dong' + (n < 0 ? ' am' : '') }, tien(n)));
  const bangTien = (ten, ds, tenKy, tenTong) => {
    if (!ds.length) return '';
    const t = ds.at(-1).don, thuChi = (g) => 'Thu ' + tien(g.thu) + ', chi ' + tien(g.chi);
    return h('section', {}, h('h2', {}, ten), h('ul', { class: 'ds' }, ds.map((g, i) => dongTien(tenKy(g.khoa), thuChi(g) + (i ? '. Cộng dồn ' + tien(g.don) : ''), g.conLai)),
      dongTien(tenTong + (t < 0 ? ': thiếu' : ': dư'), thuChi({ thu: tong(ds, 'thu'), chi: tong(ds, 'chi') }), t)));
  };
  const cd = kq.congDon, thang = (s) => 'Tháng ' + Number(s.slice(5)) + '/' + s.slice(0, 4);
  const lon = Math.max(1, ...kq.nhomChi.flatMap((g) => [g.nay, g.truoc]));
  const thanh = (n, lop) => h('span', { class: 'thanh' + lop, 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.max(n > 0 ? 2 : 0, n / lon * 100) + '%' }));
  return [
    h('section', { class: 'o chinh tien-thang', 'aria-label': 'Tổng kết năm ' + kq.nam },
      h('div', { class: 'chon-thang' }, nut('Năm trước', 'nt', 'caret-left', -1, !kq.coNay && !kq.coTruoc), h('b', {}, 'Năm ' + kq.nam), nut('Năm sau', 'ns', 'caret-right', 1, kq.nam >= namNay)),
      h('p', {}, kq.dangChay ? 'Tính đến ' + ngayNgan(kq.den) + ', so với cùng kỳ ' + cu + '. Tiền so trọn tháng.' : 'Cả năm, so với cả năm ' + cu + '.'),
      kq.hon.length || kq.kem.length ? [cau('Tốt hơn', kq.hon), cau('Kém hơn', kq.kem)]
        : h('p', { class: 'to' }, !kq.coNay ? 'Năm này chưa ghi gì.' : !kq.coTruoc ? 'Năm ' + cu + ' chưa ghi gì, nên chưa có gì để so.' : 'Chưa đủ dữ liệu để nói tốt hơn hay kém hơn.')),
    cd.tatCa.length ? h('div', { class: 'hai-cot' }, bangTien('Tiền từng tháng năm ' + kq.nam, cd.nam, thang, 'Cả năm ' + kq.nam), bangTien('Tiền tất cả đã ghi', cd.tatCa, (k) => 'Năm ' + k, 'Từ ' + thang(cd.dau).toLowerCase())) : '',
    kq.coNay || kq.coTruoc ? h('div', { class: 'hai-cot' }, kq.mat.map(phan),
      kq.nhomChi.length ? h('section', {}, h('h2', {}, 'Chi theo nhóm'), h('ul', { class: 'ds' }, kq.nhomChi.map((g) => h('li', { class: 'so-nhom' },
        h('span', { class: 'dong-dau' }, h('b', {}, g.ten), h('b', {}, tien(g.nay))), thanh(g.nay, ''), thanh(g.truoc, ' cu'), h('span', { class: 'mo' }, cu + ': ' + tien(g.truoc)))))) : '') : ''
  ];
}
