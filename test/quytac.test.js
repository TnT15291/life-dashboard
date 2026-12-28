// Chạy: npm run test:quytac (cần Java). Kiểm tra firestore.rules trong bộ giả lập.
import test from 'node:test';
import assert from 'node:assert/strict';

const goc = 'http://' + process.env.FIRESTORE_EMULATOR_HOST + '/v1/projects/demo-dashboard/databases/(default)/documents/';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const ve = (email, email_verified = true, uid = 'u') => {
  const luc = Math.floor(Date.now() / 1000);
  return b64({ alg: 'none', typ: 'JWT' }) + '.' + b64({ sub: uid, user_id: uid, aud: 'demo-dashboard', iss: 'https://securetoken.google.com/demo-dashboard', iat: luc, exp: luc + 3600, email, email_verified, firebase: { sign_in_provider: 'google.com', identities: {} } }) + '.';
};
const doc = async (trang, token) => (await fetch(goc + trang, { headers: token ? { authorization: 'Bearer ' + token } : {} })).status;
const ghi = async (trang, token) => (await fetch(goc + trang, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ fields: { Ten: { stringValue: 'x' } } }) })).status;

test('chủ app đọc và ghi được, kể cả email viết hoa', async () => {
  assert.equal(await doc('CongViec', ve('chu@example.com')), 200);
  assert.equal(await doc('CongViec', ve('Chu@Example.com')), 200);
  assert.equal(await ghi('NhatKy', ve('chu@example.com')), 200);
  assert.equal(await ghi('NhatKyNgay', ve('chu@example.com')), 200);
});
test('kho của chủ app: người khác, email chưa xác minh, chưa đăng nhập đều bị chặn', async () => {
  assert.equal(await doc('CongViec', ve('nguoikhac@example.com')), 403);
  assert.equal(await ghi('CongViec', ve('nguoikhac@example.com')), 403);
  assert.equal(await doc('CongViec', ve('chu@example.com', false)), 403);
  assert.equal(await doc('CongViec'), 403);
});

/* ---------- Khách: kho riêng, đếm lượt ---------- */

const TEN = 'projects/demo-dashboard/databases/(default)/documents/';
const nguyen = (n) => ({ integerValue: String(n) }), chuoi = (s) => ({ stringValue: s });
const gui = async (token, ...writes) => (await fetch(goc.slice(0, -1) + ':commit', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ writes }) })).status;
const bayGio = (...cot) => cot.map((fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' }));
const taoHoSo = (uid, email, them = {}) => ({ update: { name: TEN + 'NguoiDung/' + uid, fields: { Email: chuoi(email), Ten: chuoi(''), SoLuot: nguyen(1), TongLuot: nguyen(1), HanMuc: nguyen(200), Chan: { booleanValue: false }, ...them } }, updateTransforms: bayGio('TaoLuc', 'LanCuoi'), currentDocument: { exists: false } });
const luot = (uid, so, tong = so) => ({ update: { name: TEN + 'NguoiDung/' + uid, fields: { SoLuot: nguyen(so), TongLuot: nguyen(tong) } }, updateMask: { fieldPaths: ['SoLuot', 'TongLuot'] }, updateTransforms: bayGio('LanCuoi') });
const suaHoSo = (uid, fields) => ({ update: { name: TEN + 'NguoiDung/' + uid, fields }, updateMask: { fieldPaths: Object.keys(fields) } });
const dong = (duong) => ({ update: { name: TEN + duong, fields: { Ten: chuoi('x') } } });
const lui = (uid, phut, fields = {}) => gui('owner', suaHoSo(uid, { LanCuoi: { timestampValue: new Date(Date.now() - phut * 6e4).toISOString() }, ...fields })); // 'owner' bỏ qua quy tắc
const chuApp = ve('chu@example.com', true, 'chu');
// Mỗi bài dùng một uid riêng.
const khach = async (uid) => { const t = ve(uid + '@example.com', true, uid); assert.equal(await gui(t, taoHoSo(uid, uid + '@example.com')), 200); return t; };

test('khách chỉ vào được kho của mình', async () => {
  const k1 = await khach('k1'), k2 = await khach('k2');
  assert.equal(await gui(k1, luot('k1', 2), dong('NguoiDung/k1/CongViec/a')), 200);
  assert.equal(await doc('NguoiDung/k1/CongViec', k1), 200);
  assert.equal(await doc('CongViec', k1), 403);
  assert.equal(await ghi('CongViec', k1), 403);
  assert.equal(await doc('NguoiDung/k1/CongViec', k2), 403);
  assert.equal(await doc('NguoiDung/k1', k2), 403);
  assert.equal(await doc('NguoiDung', k2), 403);
  assert.equal(await gui(k2, luot('k2', 2), dong('NguoiDung/k1/CongViec/b')), 403);
  assert.equal(await doc('NguoiDung/k1/CongViec', ve('k1@example.com', false, 'k1')), 403);
  assert.equal(await doc('NguoiDung/k1/CongViec'), 403);
  assert.equal(await gui(k1, luot('k1', 3), dong('NguoiDung/k1/TrangLa/a')), 403);
});
test('khách không đếm lượt thì không đọc, không ghi được', async () => {
  const chuaCo = ve('m0@example.com', true, 'm0'), t = await khach('m1');
  assert.equal(await doc('NguoiDung/m0/CongViec', chuaCo), 403);
  assert.equal(await gui(chuaCo, dong('NguoiDung/m0/CongViec/a')), 403);
  assert.equal(await gui(t, dong('NguoiDung/m1/CongViec/a')), 403);
  assert.equal(await gui(t, luot('m1', 1, 2), dong('NguoiDung/m1/CongViec/a')), 403); // đứng yên
  assert.equal(await gui(t, luot('m1', 2, 1), dong('NguoiDung/m1/CongViec/a')), 403);
  await lui('m1', 3);
  // Lùi 3 phút có thể rơi sang ngày trước nếu chạy ngay sau nửa đêm; bài này chỉ xem việc đọc.
  assert.equal(await doc('NguoiDung/m1/CongViec', t), 403);
});
test('khách không tự nâng hạn mức, mở khóa, xóa hồ sơ hay giả email', async () => {
  const t = await khach('n1'), n2 = ve('n2@example.com', true, 'n2');
  assert.equal(await gui(t, suaHoSo('n1', { HanMuc: nguyen(9999) })), 403);
  assert.equal(await gui(t, suaHoSo('n1', { Chan: { booleanValue: false }, Email: chuoi('khac@example.com') })), 403);
  assert.equal(await gui(t, { delete: TEN + 'NguoiDung/n1' }), 403);
  assert.equal(await gui(n2, taoHoSo('n2', 'khac@example.com')), 403);
  assert.equal(await gui(n2, taoHoSo('n2', 'n2@example.com', { HanMuc: nguyen(9999) })), 403);
});
test('hết hạn mức thì dừng, sang ngày mới đếm lại từ 1', async () => {
  const t = await khach('p1');
  assert.equal(await gui(chuApp, suaHoSo('p1', { HanMuc: nguyen(2) })), 200);
  assert.equal(await gui(t, luot('p1', 2)), 200);
  assert.equal(await gui(t, luot('p1', 3)), 403);
  assert.equal(await gui(t, luot('p1', 1, 3)), 403); // chưa sang ngày thì không đếm lại được
  await lui('p1', 24 * 60);
  assert.equal(await gui(t, luot('p1', 3)), 403);
  assert.equal(await gui(t, luot('p1', 1, 3)), 200);
});
test('chủ app: xem hồ sơ, khóa, chỉ chạm được kho đã khóa để xóa', async () => {
  const t = await khach('q1');
  assert.equal(await gui(t, luot('q1', 2), dong('NguoiDung/q1/CongViec/a')), 200);
  assert.equal(await doc('NguoiDung', chuApp), 200);
  assert.equal(await doc('NguoiDung/q1/CongViec', chuApp), 403);
  assert.equal(await gui(chuApp, { delete: TEN + 'NguoiDung/q1/CongViec/a' }), 403);
  assert.equal(await gui(chuApp, suaHoSo('q1', { SoLuot: nguyen(0) })), 403);
  assert.equal(await gui(chuApp, suaHoSo('q1', { HanMuc: nguyen(-1) })), 403);
  assert.equal(await gui(chuApp, suaHoSo('q1', { Chan: { booleanValue: true } })), 200);
  assert.equal(await doc('NguoiDung/q1/CongViec', t), 403);
  assert.equal(await gui(t, luot('q1', 3)), 403);
  assert.equal(await doc('NguoiDung/q1', t), 200); // vẫn xem được hồ sơ để biết mình bị khóa
  assert.equal(await gui(chuApp, dong('NguoiDung/q1/CongViec/b')), 403);
  assert.equal(await doc('NguoiDung/q1/CongViec', chuApp), 200);
  assert.equal(await gui(chuApp, { delete: TEN + 'NguoiDung/q1/CongViec/a' }), 200);
  assert.equal(await gui(chuApp, { delete: TEN + 'NguoiDung/q1' }), 200);
});
test('trang lạ bị chặn cả với chủ app', async () => { assert.equal(await ghi('TrangLa', ve('chu@example.com')), 403); });
