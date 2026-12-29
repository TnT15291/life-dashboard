// MỌI chỗ đọc ghi dữ liệu nằm trong file này. Giao diện chỉ gọi các hàm export ở dưới.
//
// - Đọc: hiện ngay dữ liệu lần trước (localStorage), rồi lấy bản mới từ Firestore.
// - Ghi: đổi trên màn hình ngay, lệnh xếp hàng trong máy rồi gửi ngầm từng lệnh.
//   Mất mạng thì chờ và thử lại. Dòng đã đổi ở nơi khác thì không ghi, báo lỗi và tải lại.
// - Dùng Firestore Lite (nhẹ hơn bản đầy đủ khoảng 140 KB) vì phần chạy khi mất mạng đã có ở đây.
import { FIREBASE, XUAT_DRIVE } from './config.js';
import { COT, CACH_AP_DUNG, apDungLenh, dongNhatKy, dongDayDu, khopDong } from './lenh.js';
import { raNgay, raNgayGio, congNgay } from './xuly.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
// Trên máy mình luôn dùng bộ giả lập với dữ liệu giả, không đụng dữ liệu thật.
const CHAY_THU = ['localhost', '127.0.0.1'].includes(location.hostname);
const KHOA_DU_LIEU = 'dashDuLieu', KHOA_HANG_CHO = 'dashHangCho', KHOA_AI = 'dashAI', KHOA_NEN = 'dashNen', KHOA_CHU = 'dashChu';

let duLieu = docLS(KHOA_DU_LIEU), hangCho = docLS(KHOA_HANG_CHO) || [];
// Người có dữ liệu đang ở trong máy: { uid, kho }. kho là '' với chủ app, 'NguoiDung/<uid>/' với người khác.
let chu = docLS(KHOA_CHU), boNghe = null;
let haiNam = null; // dữ liệu báo cáo năm, chỉ giữ trong bộ nhớ: { nguoi, nam, luc, trang }
let fs, au, db, auth, trangThai = 'dangMo', dangGui = false, henGui = 0, soLenhDaGhi = 0, dangDoc = null, lucDoc = 0;
const ngheDuLieu = [], ngheGhi = [], ngheVao = [];

function docLS(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
function luuLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn('Không lưu được vào máy', e); } }
const phat = (ds, ...v) => ds.forEach((f) => { try { f(...v); } catch (e) { console.error(e); } });
const phatDuLieu = (cu) => phat(ngheDuLieu, duLieu, { tuBoNhoDem: cu });
const phatGhi = (loi = null) => phat(ngheGhi, { conCho: hangCho.length, dangGui, loi });
const trangCua = (kho, t) => fs.collection(db, kho + t);
/** Bỏ dữ liệu, lệnh chờ và khóa AI của người trước khỏi máy này. */
function xoaMay() {
  chu = null; duLieu = null; hangCho = []; dangDoc = null; haiNam = null;
  [KHOA_DU_LIEU, KHOA_HANG_CHO, KHOA_AI, KHOA_CHU].forEach((k) => localStorage.removeItem(k));
  phatGhi(); phatDuLieu(false);
}
const datTrangThai = (t) => { trangThai = t; phat(ngheVao, t); };

/* ---------- Đăng nhập ---------- */

/** f(trangThai): dangMo, chuaCauHinh, canDangNhap, daVao, khongQuyen, biChan, loiMang. */
export function ngheDangNhap(f) { ngheVao.push(f); f(trangThai); }

export async function khoiDong() {
  if (!CHAY_THU && FIREBASE.apiKey.startsWith('DIEN_')) return datTrangThai('chuaCauHinh');
  try {
    const [app, a, f] = await Promise.all([import(SDK + 'app.js'), import(SDK + 'auth.js'), import(SDK + 'firestore-lite.js')]);
    au = a; fs = f;
    const ung = app.initializeApp(CHAY_THU ? { apiKey: 'demo', projectId: 'demo-dashboard', authDomain: 'localhost' } : FIREBASE);
    const lanDau = !auth;
    auth = au.getAuth(ung); db = fs.getFirestore(ung);
    auth.languageCode = 'vi';
    if (CHAY_THU && lanDau) {
      au.connectAuthEmulator(auth, 'http://127.0.0.1:9095', { disableWarnings: true });
      fs.connectFirestoreEmulator(db, '127.0.0.1', 8085);
    }
    await auth.authStateReady();
    // Trên máy: mặc định là chủ app, thêm ?khach=1 để thử vai người dùng khác.
    const vai = location.search === '?khach=1' ? 'khach' : 'chu', email = vai + '@example.com';
    if (CHAY_THU && auth.currentUser?.email !== email) {
      await au.signInWithCredential(auth, au.GoogleAuthProvider.credential(JSON.stringify({ sub: vai, email, email_verified: true })));
    }
  } catch (e) { console.error(e); return datTrangThai('loiMang'); }
  boNghe?.();
  boNghe = au.onAuthStateChanged(auth, async (u) => {
    if (!u) return datTrangThai('canDangNhap');
    try { if (!await vaoKho(u)) return; } catch (e) { console.error(e); return datTrangThai('loiMang'); }
    datTrangThai('daVao');
    lamMoi().then(guiHangCho, (e) => console.warn(e));
  });
}
/** Chọn đúng kho của người vừa vào, không để lẫn dữ liệu của người trước. Trả về false nếu đã đổi người giữa chừng. */
async function vaoKho(u) {
  if (chu?.uid === u.uid) return true;
  const may = docLS(KHOA_CHU);
  if (may?.uid === u.uid) { // tab khác đã vào bằng tài khoản này
    chu = may; duLieu = docLS(KHOA_DU_LIEU); hangCho = docLS(KHOA_HANG_CHO) || []; dangDoc = null;
    phatGhi(); phatDuLieu(true);
    return true;
  }
  if (chu || may) xoaMay();
  // Chỉ chủ app đọc được kho gốc. Hỏi quy tắc bảo mật thay vì ghi Gmail của chủ vào mã công khai.
  let kho = '';
  try { await fs.getDocs(fs.query(trangCua('', 'CaiDat'), fs.limit(1))); } catch (e) {
    if (e.code !== 'permission-denied') throw e;
    kho = 'NguoiDung/' + u.uid + '/';
  }
  if (auth.currentUser?.uid !== u.uid) return false;
  if (kho) xoaMay(); // dữ liệu chưa ghi tên người là của chủ app (bản trước chỉ có chủ app dùng)
  chu = { uid: u.uid, kho };
  return true;
}
/** Chủ app mới có sao lưu Sheet và xuất Drive. */
export const laChuApp = () => chu?.kho === '';
export async function dangNhap() {
  const p = new au.GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  await au.signInWithPopup(auth, p);
}
/** Đăng xuất, xóa dữ liệu và khóa AI còn lưu trong máy này. */
export async function dangXuat() {
  await au.signOut(auth);
  xoaMay();
}

/* ---------- Lượt gọi của người dùng khác ---------- */

// Mỗi lần tải dữ liệu hay ghi một lệnh, khách tốn một lượt, đếm ở hồ sơ NguoiDung/{uid}. firestore.rules bắt buộc
// đếm, nên sửa mã trong trình duyệt cũng không lách được. Chủ app không đếm. Mức 200 phải khớp firestore.rules.
const HAN_MUC_DAU = 200;
const ngayVN = (ms) => Math.floor((ms + 252e5) / 864e5); // số thứ tự ngày, giờ Việt Nam
/** Đọc hồ sơ trong giao dịch, trả về hàm ghi thêm một lượt (gọi sau khi đã đọc xong mọi dòng). */
async function xinLuot(gd, nguoi) {
  if (!nguoi.kho) return () => {};
  const o = fs.doc(db, 'NguoiDung', nguoi.uid), luc = fs.serverTimestamp();
  let cu;
  try { cu = (await gd.get(o)).data(); } catch (e) { if (e.code === 'permission-denied') e.khongVao = true; throw e; }
  if (!cu) {
    const { email, displayName } = auth.currentUser;
    return () => gd.set(o, { Email: email, Ten: (displayName || '').slice(0, 200), TaoLuc: luc, LanCuoi: luc, SoLuot: 1, TongLuot: 1, HanMuc: HAN_MUC_DAU, Chan: false });
  }
  if (cu.Chan) throw Object.assign(new Error('Tài khoản này đang bị khóa'), { biChan: true });
  const so = ngayVN(cu.LanCuoi.toMillis()) === ngayVN(Date.now()) ? cu.SoLuot + 1 : 1;
  if (so > cu.HanMuc) throw Object.assign(new Error('Hết lượt dùng hôm nay, mai dùng tiếp'), { hetLuot: true });
  return () => gd.update(o, { SoLuot: so, TongLuot: cu.TongLuot + 1, LanCuoi: luc });
}
/** Trạng thái cần chuyển khi bị từ chối, hoặc '' nếu chỉ là lỗi tạm. Khách bị từ chối vì hết 2 phút hay lệch giờ thì thử lại được. */
const biTuChoi = (e, nguoi) => e.biChan ? 'biChan' : e.code === 'permission-denied' && (!nguoi.kho || e.khongVao) ? 'khongQuyen' : '';

/* ---------- Chủ app quản lý người dùng ---------- */

// Làm thẳng, không xếp hàng: khóa hay xóa phải chắc chắn đã xong mới báo.
/** Người dùng khác, ai vào gần nhất đứng trước: [{ uid, email, ten, taoLuc, lanCuoi, homNay, tong, hanMuc, chan }]. */
export async function docNguoiDung() {
  const nay = ngayVN(Date.now());
  return (await fs.getDocs(fs.collection(db, 'NguoiDung'))).docs.map((d) => {
    const v = d.data(), cuoi = v.LanCuoi.toMillis();
    return { uid: d.id, email: v.Email, ten: v.Ten, taoLuc: raNgayGio(v.TaoLuc.toDate()), lanCuoi: raNgayGio(new Date(cuoi)), homNay: ngayVN(cuoi) === nay ? v.SoLuot : 0, tong: v.TongLuot, hanMuc: v.HanMuc, chan: v.Chan };
  }).sort((a, b) => b.lanCuoi.localeCompare(a.lanCuoi));
}
export const datHanMuc = (uid, so) => fs.updateDoc(fs.doc(db, 'NguoiDung', uid), { HanMuc: so });
export const datChan = (uid, chan) => fs.updateDoc(fs.doc(db, 'NguoiDung', uid), { Chan: chan });
/** Xóa hẳn mọi dữ liệu của một người. giuKhoa: giữ hồ sơ ở trạng thái khóa để họ không vào lại được.
 *  Khóa trước rồi mới xóa: họ không ghi thêm được giữa chừng, và đứt mạng thì xóa lại là tiếp tục. */
export async function xoaNguoi(uid, giuKhoa) {
  await datChan(uid, true);
  for (const t of [...Object.keys(COT), 'LichHomNay']) {
    const ds = (await fs.getDocs(trangCua('NguoiDung/' + uid + '/', t))).docs;
    for (let i = 0; i < ds.length; i += 100) {
      const lo = fs.writeBatch(db);
      ds.slice(i, i + 100).forEach((d) => lo.delete(d.ref));
      await lo.commit();
    }
  }
  if (!giuKhoa) await fs.deleteDoc(fs.doc(db, 'NguoiDung', uid));
}

/* ---------- Đọc ---------- */

/** f(duLieu, { tuBoNhoDem }): gọi ngay nếu máy có bản cũ, rồi mỗi khi dữ liệu đổi. */
export function ngheDuLieuMoi(f) { ngheDuLieu.push(f); if (duLieu) f(duLieu, { tuBoNhoDem: true }); }

// Chỉ đọc phần cần hiện, để số lượt đọc không tăng mãi theo thời gian.
function cauHoi() {
  const homNay = raNgay(new Date()), { kho } = chu, c = (t) => trangCua(kho, t), tu = (t, cot, moc) => fs.query(c(t), fs.where(cot, '>=', moc));
  return {
    CongViec: [fs.query(c('CongViec'), fs.where('TrangThai', 'not-in', ['Xong', 'Hủy'])), tu('CongViec', 'HanChot', congNgay(homNay, -90)), tu('CongViec', 'NgayXong', congNgay(homNay, -90))],
    YTuong: [c('YTuong')], GioTietKiem: [c('GioTietKiem')], ThanhQua: [c('ThanhQua')], CaiDat: [c('CaiDat')],
    TaiChinh: [tu('TaiChinh', 'Thang', congNgay(homNay, -365).slice(0, 7))],
    SucKhoe: [tu('SucKhoe', 'Ngay', congNgay(homNay, -90))],
    NhatKyNgay: [tu('NhatKyNgay', 'Ngay', congNgay(homNay, -90))],
    NhatKy: [fs.query(c('NhatKy'), fs.orderBy('ThoiGian', 'desc'), fs.limit(100))]
  };
}
async function docTrang(cauHoi) {
  const trang = {};
  await Promise.all(Object.entries(cauHoi).map(async ([ten, ds]) => {
    const m = new Map();
    (await Promise.all(ds.map((q) => fs.getDocs(q)))).forEach((kq) => kq.docs.forEach((d) => m.set(d.id, { ...d.data(), _id: d.id })));
    trang[ten] = [...m.values()];
  }));
  return trang;
}
const docHet = async () => ({ trang: await docTrang(cauHoi()), docLuc: new Date().toISOString() });

export function lamMoi() {
  if (trangThai !== 'daVao') return Promise.reject(new Error('Chưa đăng nhập'));
  if (dangDoc) return dangDoc;
  const nguoi = chu, viec = (async () => {
    try {
      let moi, truoc;
      if (nguoi.kho) await fs.runTransaction(db, async (gd) => (await xinLuot(gd, nguoi))());
      // Có lệnh vừa ghi xong trong lúc đọc thì bản đọc có thể đã cũ: đọc lại.
      do { truoc = soLenhDaGhi; moi = await docHet(); } while (truoc !== soLenhDaGhi && chu === nguoi);
      if (chu !== nguoi) return; // đã đổi người trong lúc đọc
      hangCho.forEach((l) => apDungLenh(moi, l)); // lệnh chưa gửi xong vẫn hiện trên màn hình
      duLieu = moi; lucDoc = Date.now();
      luuLS(KHOA_CHU, chu); luuLS(KHOA_DU_LIEU, duLieu); phatDuLieu(false);
    } catch (e) {
      if (chu !== nguoi) return;
      const t = biTuChoi(e, nguoi);
      if (t) datTrangThai(t);
      throw e;
    } finally { if (dangDoc === viec) dangDoc = null; }
  })();
  return dangDoc = viec;
}
/** Làm mới nếu dữ liệu đã cũ hơn số phút này. */
export function lamMoiNeuCu(phut) { if (trangThai === 'daVao' && Date.now() - lucDoc > phut * 6e4) lamMoi().catch((e) => console.warn(e)); }

/* ---------- Báo cáo năm ---------- */

/** Dữ liệu năm nam và năm trước đó nếu đã tải: { trang, luc }, luc là lúc tải (ms). Chưa tải thì null. */
export const layHaiNam = (nam) => haiNam?.nguoi === chu && haiNam?.nam === nam ? haiNam : null;
/** Tải hai năm, chỉ gọi khi mở báo cáo (khách tốn một lượt). ThanhQua và YTuong đã có đủ trong dữ liệu chính. */
export async function docHaiNam(nam) {
  if (trangThai !== 'daVao') throw Object.assign(new Error('Chưa đăng nhập'), { chuaVao: true });
  const nguoi = chu, tu = nam - 1 + '-01-01', den = nam + 1 + '-01-01';
  const trong = (t, cot, a = tu, b = den) => fs.query(trangCua(nguoi.kho, t), fs.where(cot, '>=', a), fs.where(cot, '<', b));
  const hoi = {
    CongViec: [fs.query(trangCua(nguoi.kho, 'CongViec'), fs.where('TrangThai', 'not-in', ['Xong', 'Hủy'])), trong('CongViec', 'HanChot'), trong('CongViec', 'NgayXong')], // việc đang mở: để bấm Xong là báo cáo đếm ngay
    TaiChinh: [trong('TaiChinh', 'Thang', tu.slice(0, 7), den.slice(0, 7))],
    SucKhoe: [trong('SucKhoe', 'Ngay')], NhatKyNgay: [trong('NhatKyNgay', 'Ngay')], NhatKy: [trong('NhatKy', 'ThoiGian')]
  };
  try {
    let trang, truoc;
    if (nguoi.kho) await fs.runTransaction(db, async (gd) => (await xinLuot(gd, nguoi))());
    do { truoc = soLenhDaGhi; trang = await docTrang(hoi); } while (truoc !== soLenhDaGhi && chu === nguoi);
    if (chu !== nguoi) return;
    const moi = { nguoi, nam, luc: Date.now(), trang };
    hangCho.forEach((l) => apDungLenh(moi, l));
    haiNam = moi;
  } catch (e) {
    const t = chu === nguoi && biTuChoi(e, nguoi);
    if (t) datTrangThai(t);
    throw e;
  }
}

/* ---------- Ghi ---------- */

/** f({ conCho, dangGui, loi }) báo tình trạng hàng chờ ghi. */
export function ngheTrangThaiGhi(f) { ngheGhi.push(f); f({ conCho: hangCho.length, dangGui, loi: null }); }

export const coDong = (trang, id) => !!duLieu?.trang[trang]?.some((d) => d._id === id);
/** Ghi một lệnh lên một dòng, ví dụ { loai: 'xong', trang: 'CongViec', idDong, ten }. Lệnh them không có idDong thì tự đặt mã.
 *  ten là cột đầu của dòng, để so khớp trước khi ghi. Màn hình đổi ngay. Trả về mã dòng. */
export function ghi(lenh) {
  const luc = new Date();
  const l = { ...lenh, id: crypto.randomUUID().replace(/-/g, '').slice(0, 20), lanThu: 0, ngay: raNgay(luc), thoiGian: raNgayGio(luc) };
  if (l.loai === 'them') l.idDong ||= l.id;
  if (!duLieu) duLieu = { trang: {}, docLuc: luc.toISOString() };
  if (l.loai === 'hoan') l.soLanHoan = (Number(duLieu.trang.CongViec.find((d) => d._id === l.idDong)?.SoLanHoan) || 0) + 1;
  if (chu) luuLS(KHOA_CHU, chu);
  hangCho.push(l); luuLS(KHOA_HANG_CHO, hangCho);
  apDungLenh(duLieu, l); luuLS(KHOA_DU_LIEU, duLieu);
  if (haiNam) apDungLenh(haiNam, l);
  phatDuLieu(false); phatGhi(); guiHangCho();
  return l.idDong;
}

const loiHan = (m) => Object.assign(new Error(m), { boHan: true });

// Một giao dịch: kiểm tra rồi ghi một dòng, kèm dòng NhatKy nếu có. Gửi lại cùng một lệnh không ghi hai lần.
function guiLenh(l) {
  const nguoi = chu, o = fs.doc(trangCua(nguoi.kho, l.trang), l.idDong), oNk = fs.doc(trangCua(nguoi.kho, 'NhatKy'), l.id);
  return fs.runTransaction(db, async (gd) => {
    const tinhLuot = await xinLuot(gd, nguoi), cu = await gd.get(o);
    if (l.loai === 'them') { if (!cu.exists()) { tinhLuot(); gd.set(o, dongDayDu(l.trang, l.dong)); } return; }
    if (l.loai === 'xoa' && !cu.exists()) return;
    if (!cu.exists()) throw loiHan('“' + l.ten + '” đã bị xóa ở nơi khác, chưa ghi thay đổi');
    const d = cu.data(), nk = dongNhatKy(l, d);
    if (nk && (await gd.get(oNk)).exists()) return;
    if (!khopDong(l, d)) throw loiHan('“' + l.ten + '” đã đổi ở nơi khác, chưa ghi thay đổi');
    tinhLuot();
    if (l.loai === 'xoa') { gd.delete(o); return; }
    gd.update(o, CACH_AP_DUNG[l.loai](d, l));
    if (nk) gd.set(oNk, nk);
  });
}

async function guiHangCho() {
  clearTimeout(henGui);
  if (dangGui || !hangCho.length || !navigator.onLine || trangThai !== 'daVao') return;
  dangGui = true; phatGhi();
  let loi = null, docLai = false;
  while (hangCho.length) {
    const l = hangCho[0];
    try { await guiLenh(l); } catch (e) {
      if (hangCho[0] !== l) continue;
      loi = e.message;
      const t = biTuChoi(e, chu);
      if (t) { datTrangThai(t); break; }
      if (e.hetLuot) { loi += '. Thay đổi vẫn giữ trong máy'; henGui = setTimeout(guiHangCho, 6e5); break; }
      if (!e.boHan && e.code !== 'invalid-argument') {
        l.lanThu++; luuLS(KHOA_HANG_CHO, hangCho); loi = 'Chưa lưu được, đang thử lại';
        henGui = setTimeout(guiHangCho, Math.min(6e4, 2000 * 2 ** l.lanThu)); // chậm dần, tối đa 1 phút
        break;
      }
      docLai = true; haiNam = null; // lệnh không thể ghi: bỏ khỏi hàng và lấy lại dữ liệu đúng
    }
    if (hangCho[0] !== l) continue; // đã đổi người trong lúc gửi
    soLenhDaGhi++; hangCho.shift(); luuLS(KHOA_HANG_CHO, hangCho); phatGhi(loi);
  }
  dangGui = false; phatGhi(loi);
  if (docLai) lamMoi().catch((e) => console.warn(e));
}
/* ---------- Cài đặt của riêng máy này ---------- */

/** Giao diện: '' (theo máy), 'sang', 'toi'. Đoạn mã đầu index.html đọc lại trước khi vẽ để không nháy màu. */
export const docNen = () => localStorage.getItem(KHOA_NEN) || '';
export function luuNen(v) {
  if (v) localStorage.setItem(KHOA_NEN, v); else localStorage.removeItem(KHOA_NEN);
  window.apNen();
}

// Khóa AI là bí mật: chỉ nằm trong localStorage, không bao giờ ghi vào Firestore (sẽ bị sao lưu ra Sheet).
// model: các model trả lời được bằng chữ, lấy từ danh sách của dịch vụ. Lấy danh sách không tốn tiền.
export const DICH_VU_AI = {
  claude: { ten: 'Claude', layKhoa: 'https://platform.claude.com/settings/keys', macDinh: 'claude-haiku-5-5', // việc ngắn như tách câu không cần model đắt
    url: 'https://api.anthropic.com/v1/models?limit=1000',
    dau: (k) => ({ 'x-api-key': k, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' }),
    model: (d) => d.data.map((m) => ({ id: m.id, ten: m.display_name || m.id, nhe: !!m.capabilities?.effort?.low?.supported, khuon: m.capabilities?.structured_outputs?.supported })),
    hoi: (m, ht, cau, khuon) => ['https://api.anthropic.com/v1/messages', { model: m.id, max_tokens: 8000, system: ht, messages: [{ role: 'user', content: cau }],
      ...((m.nhe || m.khuon) && { output_config: { ...(m.nhe && { effort: 'low' }), ...(m.khuon && { format: { type: 'json_schema', schema: khuon } }) } }) }],
    doc: (d) => d.stop_reason === 'refusal' ? '' : d.content.filter((c) => c.type === 'text').map((c) => c.text).join('') },
  gemini: { ten: 'Gemini', layKhoa: 'https://aistudio.google.com/apikey',
    url: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', dau: (k) => ({ 'x-goog-api-key': k }),
    model: (d) => d.models.filter((m) => m.name.startsWith('models/gemini') && m.supportedGenerationMethods?.includes('generateContent')).map((m) => ({ id: m.name.slice(7), ten: m.displayName || m.name.slice(7) })),
    hoi: (m, ht, cau) => ['https://generativelanguage.googleapis.com/v1beta/models/' + m.id + ':generateContent', { systemInstruction: { parts: [{ text: ht }] }, contents: [{ role: 'user', parts: [{ text: cau }] }], generationConfig: { responseMimeType: 'application/json' } }],
    doc: (d) => (d.candidates?.[0]?.content?.parts || []).filter((c) => !c.thought).map((c) => c.text || '').join('') },
  deepseek: { ten: 'DeepSeek', layKhoa: 'https://platform.deepseek.com/api_keys',
    url: 'https://api.deepseek.com/models', dau: (k) => ({ Authorization: 'Bearer ' + k }),
    model: (d) => d.data.map((m) => ({ id: m.id, ten: m.id })),
    hoi: (m, ht, cau) => ['https://api.deepseek.com/chat/completions', { model: m.id, messages: [{ role: 'system', content: ht }, { role: 'user', content: cau }], response_format: { type: 'json_object' } }],
    doc: (d) => d.choices[0].message.content },
  openai: { ten: 'ChatGPT', layKhoa: 'https://platform.openai.com/api-keys',
    url: 'https://api.openai.com/v1/models', dau: (k) => ({ Authorization: 'Bearer ' + k }),
    model: (d) => d.data.filter((m) => /^(gpt|o\d|chatgpt)/.test(m.id) && !/audio|realtime|image|tts|transcribe|instruct/.test(m.id)).sort((a, b) => b.created - a.created).map((m) => ({ id: m.id, ten: m.id })),
    hoi: (m, ht, cau) => ['https://api.openai.com/v1/chat/completions', { model: m.id, messages: [{ role: 'system', content: ht }, { role: 'user', content: cau }], response_format: { type: 'json_object' } }],
    doc: (d) => d.choices[0].message.content }
};
/** { dichVu, khoa: { claude: { khoa, model, ds } } }. Mỗi dịch vụ nhớ khóa và model riêng. */
export const docAI = () => docLS(KHOA_AI) || { dichVu: 'claude', khoa: {} };
export const luuAI = (v) => luuLS(KHOA_AI, v);
/** Hỏi dịch vụ danh sách model để biết khóa có dùng được không. Trả { ds, model }. */
export async function thuKhoaAI(dichVu, khoa) {
  const dv = DICH_VU_AI[dichVu];
  if (!/^[\x21-\x7e]+$/.test(khoa)) throw new Error('Khóa có khoảng trắng hoặc ký tự lạ. Chép lại cả khóa rồi dán vào.');
  let r;
  try { r = await fetch(dv.url, { headers: dv.dau(khoa), signal: AbortSignal.timeout(15000) }); } catch (e) { throw new Error('Không kết nối được tới ' + dv.ten + '. Kiểm tra mạng rồi thử lại.'); }
  if (!r.ok) throw new Error(
    [400, 401].includes(r.status) ? dv.ten + ' không nhận khóa này. Kiểm tra lại khóa, hoặc tạo khóa mới.'
    : r.status === 403 ? 'Khóa này không có quyền xem model. Đổi quyền của khóa hoặc tạo khóa mới.'
    : r.status === 429 ? 'Khóa đã hết hạn mức. Đợi một lúc hoặc kiểm tra số dư.' : dv.ten + ' đang lỗi (' + r.status + '). Thử lại sau.');
  const ds = dv.model(await r.json());
  return { ds, model: ds.some((m) => m.id === dv.macDinh) ? dv.macDinh : '' };
}

/** Khóa và model đang dùng, hoặc null nếu chưa cài xong. */
export function aiDangDung() {
  const ai = docAI(), d = ai.khoa[ai.dichVu];
  return d?.model ? { dv: DICH_VU_AI[ai.dichVu], khoa: d.khoa, m: d.ds.find((m) => m.id === d.model) || { id: d.model } } : null;
}
/** Hỏi AI một câu, trả về đối tượng JSON. heThong phải nhắc AI trả JSON; khuon là JSON Schema cho dịch vụ có hỗ trợ. */
export async function hoiAI(heThong, cau, khuon) {
  const { dv, khoa, m } = aiDangDung(), [url, than] = dv.hoi(m, heThong, cau, khuon);
  let r;
  try { r = await fetch(url, { method: 'POST', headers: { ...dv.dau(khoa), 'Content-Type': 'application/json' }, body: JSON.stringify(than), signal: AbortSignal.timeout(6e4) }); } catch (e) {
    throw new Error(!navigator.onLine ? 'Đang mất mạng. Bạn nhập tay bên dưới nhé.' : e.name === 'TimeoutError' ? dv.ten + ' trả lời quá lâu. Thử lại, hoặc chọn model nhẹ hơn trong Cài đặt.' : 'Không kết nối được tới ' + dv.ten + '. Thử lại sau.');
  }
  if (!r.ok) {
    const chu = await r.text().catch(() => '');
    console.error(dv.ten, r.status, chu.slice(0, 500));
    throw new Error(r.status === 402 || /credit balance|insufficient|quota/i.test(chu) ? 'Tài khoản ' + dv.ten + ' hết số dư hoặc hết hạn mức.'
      : r.status === 401 || /API key not valid/i.test(chu) ? 'Khóa ' + dv.ten + ' không còn dùng được. Nhập lại trong Cài đặt.'
      : r.status === 429 || r.status >= 500 ? dv.ten + ' đang bận. Đợi một lúc rồi thử lại.' : dv.ten + ' không nhận yêu cầu với model này. Chọn model khác trong Cài đặt.');
  }
  try { const s = dv.doc(await r.json()); return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); } catch (e) { throw new Error('AI trả lời không đúng khuôn. Thử viết lại câu cho rõ hơn.'); }
}

/* ---------- Xuất ra Drive cho Claude đọc ---------- */

// Trên máy mình không gọi script thật, để dữ liệu giả không đè file thật.
const DIA_CHI_XUAT = CHAY_THU ? '/xuat-thu' : XUAT_DRIVE;
export const coXuatDrive = !!DIA_CHI_XUAT;
/** Nhờ Apps Script đọc Firestore rồi ghi file vào Drive. Trả về giờ xuất. */
export async function xuatDrive() {
  if (hangCho.length) throw new Error('Còn thay đổi chưa lưu. Đợi lưu xong rồi xuất.');
  let kq;
  try {
    // Không đặt Content-Type để trình duyệt gửi thẳng: Apps Script không trả lời câu hỏi trước (preflight).
    const r = await fetch(DIA_CHI_XUAT, { method: 'POST', body: JSON.stringify({ token: await auth.currentUser.getIdToken() }), signal: AbortSignal.timeout(9e4) });
    kq = await r.json();
  } catch (e) { console.error(e); throw new Error(navigator.onLine ? 'Chưa xuất được. Thử lại sau.' : 'Đang mất mạng, chưa xuất được.'); }
  if (kq.loi) throw new Error(kq.loi);
  lamMoi().catch((e) => console.warn(e));
  return kq.luc;
}

window.addEventListener('online', () => { if (trangThai === 'loiMang') khoiDong(); else guiHangCho(); });
