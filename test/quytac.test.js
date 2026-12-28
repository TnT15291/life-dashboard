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
test('ai đăng nhập Google cũng chỉ vào được kho của mình', async () => {
  const k1 = ve('khach@example.com', true, 'k1'), k2 = ve('khach2@example.com', true, 'k2');
  assert.equal(await ghi('NguoiDung/k1/CongViec', k1), 200);
  assert.equal(await doc('NguoiDung/k1/CongViec', k1), 200);
  assert.equal(await doc('CongViec', k1), 403);
  assert.equal(await ghi('CongViec', k1), 403);
  assert.equal(await doc('NguoiDung/k1/CongViec', k2), 403);
  assert.equal(await ghi('NguoiDung/k1/CongViec', k2), 403);
  assert.equal(await doc('NguoiDung/k1/CongViec', ve('chu@example.com')), 403);
  assert.equal(await doc('NguoiDung/k1/CongViec', ve('khach@example.com', false, 'k1')), 403);
  assert.equal(await doc('NguoiDung/k1/CongViec'), 403);
  assert.equal(await doc('NguoiDung/la/CongViec', ve('nguoikhac@example.com', true, 'la')), 200);
  assert.equal(await ghi('NguoiDung/k1/TrangLa', k1), 403);
});
test('thùng rác: chủ app chỉ chép vào được, không đọc, không xóa; khách không vào được', async () => {
  const goiRac = async (method, email) => (await fetch(goc + 'ThungRac/r1', { method, headers: { authorization: 'Bearer ' + ve(email), 'content-type': 'application/json' }, body: method === 'PATCH' ? JSON.stringify({ fields: { Ten: { stringValue: 'x' } } }) : undefined })).status;
  assert.equal(await goiRac('PATCH', 'chu@example.com'), 200);
  assert.equal(await goiRac('PATCH', 'chu@example.com'), 200);
  assert.equal(await goiRac('GET', 'chu@example.com'), 403);
  assert.equal(await goiRac('DELETE', 'chu@example.com'), 403);
  assert.equal(await goiRac('PATCH', 'khach@example.com'), 403);
  assert.equal(await ghi('NguoiDung/k1/ThungRac', ve('khach@example.com', true, 'k1')), 403);
});
test('trang lạ bị chặn cả với chủ app', async () => { assert.equal(await ghi('TrangLa', ve('chu@example.com')), 403); });
