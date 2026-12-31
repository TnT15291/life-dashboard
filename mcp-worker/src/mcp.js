// Máy chủ MCP cho Claude đọc ghi dashboard. Không đụng mạng: nhận một "kho" (Firestore thật hoặc giả trong bộ nhớ),
// nên kiểm tra được bằng npm test. Cách mỗi lệnh đổi một dòng lấy từ lenh.js của app (wrangler gói kèm lúc deploy).
import { NHOM_VIEC, ngayBatDau } from '../../public/js/xuly.js';
import { COT, CACH_AP_DUNG, dongNhatKy, dongDayDu, khopDong, lanSau, chuanViec } from '../../public/js/lenh.js';

export const PHIEN_BAN_HO_TRO = ['2025-11-25', '2025-06-18', '2025-03-26'];
const TRANG_DOC = Object.keys(COT);
const TRANG_THEM = TRANG_DOC.filter((t) => t !== 'NhatKy' && t !== 'CaiDat');
const TRANG_SUA = TRANG_DOC.filter((t) => t !== 'NhatKy');
export const THUNG_RAC = 'ThungRac'; // ngoài firestore.rules: app không thấy, chỉ Claude xem và khôi phục

const ngayGioVN = (d = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return { ngay: `${p.year}-${p.month}-${p.day}`, thoiGian: `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}` };
};
const congNgay = (ngay, n) => { const d = new Date(ngay + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const laXong = (t) => ['xong', 'hoàn thành', 'đã xong', 'hủy', 'huỷ'].includes(String(t || '').trim().toLowerCase());

class LoiDung extends Error {} // lỗi do lệnh sai: trả cho Claude đọc, không phải lỗi máy chủ

const CONG_CU = [
  {
    name: 'tong_quan',
    description: 'Tổng quan hôm nay của dashboard: việc trễ hạn, việc hôm nay, việc 7 ngày tới, thu chi tháng này. Gọi đầu tiên khi được hỏi về việc hay tiền.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'xem_du_lieu',
    description: 'Đọc các dòng của một trang, dòng thêm sau đứng trước. tong lớn hơn số dòng trả về thì tăng gioiHan hoặc dùng tim. Mỗi dòng có _id (dùng khi sửa) và các cột như Sheet cũ. Ngày yyyy-MM-dd, tháng yyyy-MM, tiền là số đồng.',
    inputSchema: { type: 'object', properties: {
      trang: { type: 'string', enum: TRANG_DOC },
      tim: { type: 'string', description: 'Chỉ lấy dòng có chữ này ở bất kỳ cột nào (không phân biệt hoa thường).' },
      gioiHan: { type: 'integer', minimum: 1, maximum: 500, description: 'Số dòng tối đa, mặc định 100.' }
    }, required: ['trang'], additionalProperties: false },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'them_dong',
    description: 'Thêm một dòng mới. dong là object theo tên cột của trang (xem xem_du_lieu). Cột đầu (Ten, Thang, Ngay...) bắt buộc. Tiền và điểm là số, không phải chữ. Không thêm vào NhatKy hay CaiDat. Gọi lại với cùng nội dung trong ngày thì không thêm lần nữa (daCoSan: true); muốn thêm một dòng giống hệt thì đặt banThu là 2, 3... Việc lặp lại ở CongViec: đặt LapLai là "Tuần", "Tháng" hoặc "Năm" kèm HanChot; để trống là một lần. Ngày giờ ở CongViec: NgayBatDau và Gio là lúc việc bắt đầu hiện và nhắc, HanChot chỉ để tính trễ; việc làm trong một ngày thì chỉ cần HanChot và Gio. Muốn nhắc khác ngày hạn thì đặt NgayBatDau, không ghi vào GhiChu. Nhom của CongViec là một trong: ' + NHOM_VIEC.join(', ') + '.',
    inputSchema: { type: 'object', properties: { trang: { type: 'string', enum: TRANG_THEM }, dong: { type: 'object' }, banThu: { type: 'integer', minimum: 1, description: 'Bản thứ mấy của cùng một nội dung trong ngày, mặc định 1.' } }, required: ['trang', 'dong'], additionalProperties: false }
  },
  {
    name: 'sua_dong',
    description: 'Sửa vài cột của một dòng. id lấy từ _id; ten là cột đầu hiện tại của dòng, để chắc là đúng dòng. Xong, hủy, mở lại việc thì dùng cap_nhat_cong_viec; chốt ý tưởng thì dùng chot_y_tuong. Với việc có LapLai, sửa HanChot hay NgayBatDau là dời cả chuỗi; chỉ dời lần này thì dùng hoan ở cap_nhat_cong_viec.',
    inputSchema: { type: 'object', properties: { trang: { type: 'string', enum: TRANG_SUA }, id: { type: 'string' }, ten: { type: 'string' }, thayDoi: { type: 'object' } }, required: ['trang', 'id', 'ten', 'thayDoi'], additionalProperties: false }
  },
  {
    name: 'cap_nhat_cong_viec',
    description: 'Xong, hoãn, hủy hoặc mở lại một việc ở trang CongViec, kèm một dòng NhatKy như nút trong app. Hoãn cần hanMoi (yyyy-MM-dd) là ngày bắt đầu mới, gio (HH:mm) là giờ nhắc mới nếu có; việc có NgayBatDau thì HanChot chỉ đổi khi ngày mới vượt hạn. Việc có LapLai: xong hoặc hủy thì tự thêm lần kế tiếp (trả về ở lanSau); hủy hẳn cả chuỗi thì đặt dungLap true.',
    inputSchema: { type: 'object', properties: {
      id: { type: 'string' }, ten: { type: 'string' },
      hanhDong: { type: 'string', enum: ['xong', 'hoan', 'huy', 'molai'] },
      hanMoi: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }, gio: { type: 'string', pattern: '^\\d{2}:\\d{2}$' },
      ghiChu: { type: 'string' }, dungLap: { type: 'boolean', description: 'Chỉ dùng khi hủy việc lặp lại: true là không thêm lần sau.' }
    }, required: ['id', 'ten', 'hanhDong'], additionalProperties: false }
  },
  {
    name: 'chot_y_tuong',
    description: 'Chốt một ý tưởng ở trang YTuong: trangThai "Chọn làm" hoặc "Gạt bỏ"; chuỗi rỗng để bỏ chốt.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, ten: { type: 'string' }, trangThai: { type: 'string' } }, required: ['id', 'ten', 'trangThai'], additionalProperties: false }
  },
  {
    name: 'xoa_dong',
    description: 'Xóa một dòng (không xóa được NhatKy). Dòng được chuyển vào thùng rác, khôi phục được bằng khoi_phuc_dong. Hỏi Tân trước khi xóa. id lấy từ _id; ten là cột đầu hiện tại của dòng.',
    inputSchema: { type: 'object', properties: { trang: { type: 'string', enum: TRANG_SUA }, id: { type: 'string' }, ten: { type: 'string' } }, required: ['trang', 'id', 'ten'], additionalProperties: false },
    annotations: { destructiveHint: true }
  },
  {
    name: 'xem_thung_rac',
    description: 'Các dòng đã xóa, mới nhất trước, kèm trang gốc và lúc xóa.',
    inputSchema: { type: 'object', properties: { gioiHan: { type: 'integer', minimum: 1, maximum: 200 } }, additionalProperties: false },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'khoi_phuc_dong',
    description: 'Đưa một dòng từ thùng rác về trang cũ, giữ nguyên mã dòng.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false }
  },
  {
    name: 'danh_dau_viec',
    description: 'Đánh dấu xong hay chưa một việc ở trang Viec (tab Tập trung).',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, ten: { type: 'string' }, xong: { type: 'boolean' } }, required: ['id', 'ten', 'xong'], additionalProperties: false }
  }
];

// Khuôn từng cột, giống ô nhập trong app. App lọc và cộng theo các khuôn này, nên sai khuôn là dòng biến mất hoặc tính sai.
const laNgay = (v) => { if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false; const d = new Date(v + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === v; };
const laGio = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const laSo = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const NGAY = [laNgay, 'ngày có thật, dạng yyyy-MM-dd'], SO = [laSo, 'số không âm (không phải chữ)'];
const NGUYEN = [(v) => laSo(v) && Number.isInteger(v), 'số nguyên không âm (không phải chữ)'], DIEM = [(v) => Number.isInteger(v) && v >= 1 && v <= 5, 'số từ 1 đến 5'];
const KHUON = {
  HanChot: NGAY, NgayBatDau: NGAY, NgayXong: NGAY, NgayCham: NGAY, NgayChot: NGAY, Ngay: NGAY,
  Tuan: [(v) => laNgay(v) && new Date(v + 'T00:00:00Z').getUTCDay() === 1, 'ngày thứ Hai đầu tuần, dạng yyyy-MM-dd'],
  Thang: [(v) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v), 'tháng dạng yyyy-MM'],
  LapLai: [(v) => ['Tuần', 'Tháng', 'Năm'].includes(v), '"Tuần", "Tháng", "Năm" hoặc để trống'],
  Gio: [laGio, 'giờ dạng HH:mm'], Xong: [(v) => typeof v === 'boolean', 'true hoặc false'],
  AnhHuong: DIEM, KhanCap: DIEM, PhuHop: DIEM, CongSuc: DIEM, MucCamXuc: DIEM,
  SoTien: NGUYEN, SoLanHoan: NGUYEN, Phut: NGUYEN, PhutTruocKhiCoAI: NGUYEN, PhutCoAI: NGUYEN, VanDeDaGiaiQuyet: NGUYEN, YTuongGatBo: NGUYEN,
  Km: SO, SoLanMoiTuan: SO, GioTapTrungSau: SO
};
const trong = (v) => v === null || v === undefined || String(v).trim() === '';
const canHan = (d) => { if (!trong(d.LapLai) && trong(d.HanChot)) throw new LoiDung('Việc lặp lại cần có HanChot. Chưa ghi gì.'); };
const thuTuNgay = (d) => { if (!trong(d.NgayBatDau) && !trong(d.HanChot) && d.NgayBatDau > d.HanChot) throw new LoiDung(`NgayBatDau (${d.NgayBatDau}) sau HanChot (${d.HanChot}). Sửa cả hai cho khớp. Chưa ghi gì.`); };
const DUNG_LENH = 'Xong, hủy, mở lại việc thì dùng cap_nhat_cong_viec, để có ngày xong và dòng nhật ký';

function kiemCot(trang, obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new LoiDung('Dữ liệu phải là object theo tên cột');
  const la = Object.keys(obj).filter((k) => !COT[trang].includes(k));
  if (la.length) throw new LoiDung(`Trang ${trang} không có cột: ${la.join(', ')}. Các cột: ${COT[trang].join(', ')}`);
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== null && typeof v === 'object') throw new LoiDung(`Cột ${k} phải là chữ, số hoặc đúng/sai`);
    if (k === 'UserId' && v) throw new LoiDung('Không đặt UserId');
    if (k === 'NgayGoc' || k === 'TruocHan') throw new LoiDung(`Cột ${k} do app tự tính, không đặt`);
    if (trong(v)) { if (k === COT[trang][0]) throw new LoiDung(`Cột ${k} không được để trống`); return; }
    const kh = trang === 'TaiChinh' && k === 'Loai' ? [(x) => x === 'Thu' || x === 'Chi', '"Thu" hoặc "Chi"']
      : trang === 'CongViec' && k === 'Nhom' ? [(x) => NHOM_VIEC.includes(x), 'một trong: ' + NHOM_VIEC.join(', ') + ' (hoặc để trống)'] : KHUON[k];
    if (kh && !kh[0](v)) throw new LoiDung(`Cột ${k} phải là ${kh[1]}, đang nhận ${JSON.stringify(v)}. Chưa ghi gì.`);
  });
  if (trang === 'CongViec' && ('NgayXong' in obj || laXong(obj.TrangThai))) throw new LoiDung(DUNG_LENH);
}

/** Mã dòng tính từ nội dung, nên gọi lại cùng một lệnh thêm (mất phản hồi, thử lại) không ra dòng thứ hai. */
async function maTheoNoiDung(...x) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(x))));
  return [...b.slice(0, 10)].map((y) => y.toString(16).padStart(2, '0')).join('');
}
/** Việc đã ở đúng trạng thái lệnh muốn đưa tới: không ghi, không thêm NhatKy. */
const daO = {
  xong: (d) => d.TrangThai === 'Xong', huy: (d) => d.TrangThai === 'Hủy', molai: (d) => !laXong(d.TrangThai),
  hoan: (d, l) => ngayBatDau(d) === l.hanMoi && (l.gio === undefined || (d.Gio || '') === l.gio)
};

/** Một lệnh ghi một dòng trong một giao dịch, giống guiLenh trong public/js/api.js. */
async function ghiLenh(kho, l) {
  return kho.giaoDich(async (gd) => {
    const cu = await gd.lay(l.trang, l.idDong);
    if (l.loai === 'them') { if (cu) return { _id: l.idDong, daCoSan: true, ...cu }; gd.dat(l.trang, l.idDong, dongDayDu(l.trang, l.dong)); return { _id: l.idDong }; }
    if (!cu && l.loai === 'xoa') { // gọi lại sau khi đã xóa xong
      const rac = await gd.lay(THUNG_RAC, l.idDong);
      if (rac && rac._trang === l.trang && khopDong(l, rac)) return { _id: l.idDong, daCoSan: true, ...rac };
    }
    if (!cu) throw new LoiDung(`Không thấy dòng ${l.idDong} trong ${l.trang}. Đọc lại bằng xem_du_lieu.`);
    if (!khopDong(l, cu)) throw new LoiDung(`Dòng ${l.idDong} giờ có ${COT[l.trang][0]} là "${cu[COT[l.trang][0]]}", không phải "${l.ten}". Chưa ghi gì.`);
    if (l.loai === 'xoa') { // xóa mềm: chép vào thùng rác rồi xóa, trong cùng giao dịch
      gd.dat(THUNG_RAC, l.idDong, { ...cu, _trang: l.trang, _xoaLuc: l.thoiGian });
      gd.xoa(l.trang, l.idDong);
      return { _id: l.idDong, _trang: l.trang, ...cu };
    }
    if (daO[l.loai]?.(cu, l)) return { _id: l.idDong, daCoSan: true, ...cu };
    if (l.loai === 'sua' && l.trang === 'CongViec' && 'TrangThai' in l.dong && laXong(cu.TrangThai)) throw new LoiDung(DUNG_LENH);
    let lam = l;
    if (l.loai === 'sua' && l.trang === 'CongViec') {
      const sau = { ...cu, ...l.dong };
      if ('HanChot' in l.dong || 'NgayBatDau' in l.dong) {
        thuTuNgay(sau);
        const { HanChot, NgayBatDau } = chuanViec(sau);
        lam = { ...l, dong: { ...l.dong, HanChot, NgayBatDau } };
      }
      canHan({ ...cu, ...lam.dong });
    }
    if (l.loai === 'hoan') l.soLanHoan = (Number(cu.SoLanHoan) || 0) + 1; // đếm trong giao dịch, để không mất lần hoãn vừa ghi từ app
    const doi = CACH_AP_DUNG[l.loai](cu, lam);
    if (l.loai === 'hoan' && l.gio !== undefined) doi.Gio = l.gio;
    gd.capNhat(l.trang, l.idDong, doi);
    const nk = dongNhatKy(l, cu);
    if (nk) gd.dat('NhatKy', l.id, nk);
    return { _id: l.idDong, ...cu, ...doi };
  });
}

function tomTat(duLieu, ngay) {
  const viec = (duLieu.CongViec || []).filter((d) => !laXong(d.TrangThai));
  const tuan = congNgay(ngay, 7), tre = (d) => d.HanChot && d.HanChot < ngay;
  const gon = (d) => ({ _id: d._id, Ten: d.Ten, ...(d.NgayBatDau && { NgayBatDau: d.NgayBatDau }), HanChot: d.HanChot, Gio: d.Gio || '', Nhom: d.Nhom || '', TrangThai: d.TrangThai || '', ...(d.LapLai && { LapLai: d.LapLai }) });
  const theoHan = (a, b) => ngayBatDau(a).localeCompare(ngayBatDau(b)) || String(a.Gio || '').localeCompare(String(b.Gio || ''));
  const thang = ngay.slice(0, 7);
  const tc = (duLieu.TaiChinh || []).filter((d) => String(d.Thang) === thang);
  const tong = (loai) => tc.filter((d) => String(d.Loai).toLowerCase() === loai).reduce((s, d) => s + (Number(d.SoTien) || 0), 0);
  const thu = tong('thu'), chi = tong('chi');
  return {
    homNay: ngay,
    treHan: viec.filter(tre).sort(theoHan).map(gon),
    homNayPhaiLam: viec.filter((d) => !tre(d) && ngayBatDau(d) && ngayBatDau(d) <= ngay).sort(theoHan).map(gon),
    bayNgayToi: viec.filter((d) => ngayBatDau(d) > ngay && ngayBatDau(d) <= tuan).sort(theoHan).map(gon),
    chuaCoHan: viec.filter((d) => !ngayBatDau(d)).length,
    taiChinhThangNay: { thang, thu, chi, conLai: thu - chi }
  };
}

async function goiCongCu(kho, ten, a = {}, taoId) {
  const { ngay, thoiGian } = ngayGioVN();
  const lenh = (x) => ({ id: taoId(), ngay, thoiGian, ghiChu: 'Claude', ...x });
  switch (ten) {
    case 'tong_quan': {
      const [CongViec, TaiChinh] = await Promise.all([kho.docTrang('CongViec'), kho.docTrang('TaiChinh')]);
      return tomTat({ CongViec, TaiChinh }, ngay);
    }
    case 'xem_du_lieu': {
      if (!TRANG_DOC.includes(a.trang)) throw new LoiDung('Trang không hợp lệ. Có: ' + TRANG_DOC.join(', '));
      let ds = (await kho.docTrang(a.trang)).reverse();
      if (a.tim) { const t = String(a.tim).toLowerCase(); ds = ds.filter((d) => Object.values(d).some((v) => String(v).toLowerCase().includes(t))); }
      const n = Math.min(Math.max(Number(a.gioiHan) || 100, 1), 500);
      return { trang: a.trang, tong: ds.length, dong: ds.slice(0, n), cot: COT[a.trang] };
    }
    case 'them_dong': {
      if (!TRANG_THEM.includes(a.trang)) throw new LoiDung('Không thêm được vào trang này. Có: ' + TRANG_THEM.join(', '));
      kiemCot(a.trang, a.dong);
      const dau = COT[a.trang][0];
      if (String(a.dong[dau] ?? '').trim() === '') throw new LoiDung(`Thiếu cột ${dau}`);
      if (a.trang === 'CongViec') { thuTuNgay(a.dong); a.dong = chuanViec(a.dong); canHan(a.dong); }
      const dong = dongDayDu(a.trang, { ...a.dong, UserId: '' });
      const l = lenh({ loai: 'them', trang: a.trang, dong, idDong: await maTheoNoiDung(a.trang, ngay, Number(a.banThu) || 1, COT[a.trang].map((c) => dong[c])) });
      return { daThem: await ghiLenh(kho, l) };
    }
    case 'sua_dong': {
      if (!TRANG_SUA.includes(a.trang)) throw new LoiDung('Không sửa được trang này');
      kiemCot(a.trang, a.thayDoi);
      if (!Object.keys(a.thayDoi).length) throw new LoiDung('thayDoi trống');
      if (a.trang === 'YTuong' && ('TrangThai' in a.thayDoi || 'NgayChot' in a.thayDoi)) throw new LoiDung('Chốt ý tưởng thì dùng chot_y_tuong');
      return { daSua: await ghiLenh(kho, lenh({ loai: 'sua', trang: a.trang, idDong: a.id, ten: a.ten, dong: a.thayDoi })) };
    }
    case 'cap_nhat_cong_viec': {
      if (!['xong', 'hoan', 'huy', 'molai'].includes(a.hanhDong)) throw new LoiDung('hanhDong phải là xong, hoan, huy hoặc molai');
      const l = lenh({ loai: a.hanhDong, trang: 'CongViec', idDong: a.id, ten: a.ten, ghiChu: a.ghiChu ? 'Claude: ' + a.ghiChu : 'Claude' });
      if (a.hanhDong === 'hoan') {
        if (!laNgay(a.hanMoi)) throw new LoiDung('Hoãn cần hanMoi là ngày có thật, dạng yyyy-MM-dd');
        if (!trong(a.gio) && !laGio(a.gio)) throw new LoiDung('gio phải dạng HH:mm');
        l.hanMoi = a.hanMoi;
        if (a.gio !== undefined) l.gio = a.gio ?? '';
      }
      const kq = { daCapNhat: await ghiLenh(kho, l) };
      // Lần sau là một lệnh riêng, mã dòng cố định: đứt giữa chừng thì gọi lại là thêm nốt, không thêm hai lần.
      const sau = a.hanhDong === 'xong' || (a.hanhDong === 'huy' && a.dungLap !== true) ? lanSau(kq.daCapNhat, a.id, ngay) : null;
      if (sau) kq.lanSau = await ghiLenh(kho, lenh({ loai: 'them', trang: 'CongViec', idDong: sau.id, dong: sau.dong }));
      return kq;
    }
    case 'chot_y_tuong':
      return { daChot: await ghiLenh(kho, lenh({ loai: 'chotYTuong', trang: 'YTuong', idDong: a.id, ten: a.ten, trangThai: String(a.trangThai || '') })) };
    case 'xoa_dong': {
      if (!TRANG_SUA.includes(a.trang)) throw new LoiDung('Không xóa được trang này');
      return { daXoa: await ghiLenh(kho, lenh({ loai: 'xoa', trang: a.trang, idDong: a.id, ten: a.ten })), khoiPhuc: 'khoi_phuc_dong với id này' };
    }
    case 'xem_thung_rac': {
      const ds = (await kho.docTrang(THUNG_RAC)).sort((x, y) => String(y._xoaLuc).localeCompare(String(x._xoaLuc)));
      return { tong: ds.length, dong: ds.slice(0, Math.min(Math.max(Number(a.gioiHan) || 50, 1), 200)) };
    }
    case 'khoi_phuc_dong': {
      return { daKhoiPhuc: await kho.giaoDich(async (gd) => {
        const d = await gd.lay(THUNG_RAC, a.id);
        if (!d) throw new LoiDung('Không thấy dòng ' + a.id + ' trong thùng rác');
        const { _trang, _xoaLuc, ...dong } = d;
        if (!COT[_trang]) throw new LoiDung('Dòng này không rõ trang gốc');
        if (await gd.lay(_trang, a.id)) throw new LoiDung(`Trang ${_trang} đã có dòng mã ${a.id}, chưa khôi phục`);
        gd.dat(_trang, a.id, dong);
        gd.xoa(THUNG_RAC, a.id);
        return { _id: a.id, _trang, ...dong };
      }) };
    }
    case 'danh_dau_viec':
      return { daDanhDau: await ghiLenh(kho, lenh({ loai: 'danhDau', trang: 'Viec', idDong: a.id, ten: a.ten, xong: a.xong === true })) };
    default:
      throw new LoiDung('Không có công cụ ' + ten);
  }
}

/** Xử lý một tin JSON-RPC. Trả null với thông báo (không có id). */
export async function xuLyTin(kho, tin, taoId) {
  const traLoi = (result) => ({ jsonrpc: '2.0', id: tin.id, result });
  const loi = (code, message) => ({ jsonrpc: '2.0', id: tin?.id ?? null, error: { code, message } });
  if (!tin || tin.jsonrpc !== '2.0' || typeof tin.method !== 'string') return loi(-32600, 'Invalid Request');
  if (tin.id === undefined) return null;
  switch (tin.method) {
    case 'initialize': {
      const xin = tin.params?.protocolVersion;
      return traLoi({
        protocolVersion: PHIEN_BAN_HO_TRO.includes(xin) ? xin : PHIEN_BAN_HO_TRO[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'dashboard-ca-nhan', version: '1.0.0' },
        instructions: 'Dashboard cá nhân của Tân (việc, tập trung, ý tưởng, thu chi, sức khỏe, nhật ký). Gọi tong_quan trước. Sửa, xóa luôn kèm id và tên hiện tại của dòng. Hỏi Tân trước khi xóa; xóa là chuyển vào thùng rác, khôi phục được.'
      });
    }
    case 'ping': return traLoi({});
    case 'tools/list': return traLoi({ tools: CONG_CU });
    case 'tools/call': {
      const ten = tin.params?.name;
      try {
        const kq = await goiCongCu(kho, ten, tin.params?.arguments || {}, taoId);
        return traLoi({ content: [{ type: 'text', text: JSON.stringify(kq) }], structuredContent: kq, isError: false });
      } catch (e) {
        if (e instanceof LoiDung) return traLoi({ content: [{ type: 'text', text: e.message }], isError: true });
        console.error(e);
        return traLoi({ content: [{ type: 'text', text: 'Máy chủ lỗi, thử lại sau.' }], isError: true });
      }
    }
    default: return loi(-32601, 'Method not found: ' + tin.method);
  }
}
