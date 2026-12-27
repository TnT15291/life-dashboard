// Chạy: npm test. Kho Firestore REST của mcp-worker với fetch giả: đăng nhập tài khoản dịch vụ, đọc, giao dịch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { khoFirestore } from '../mcp-worker/src/firestore.js';

const b64u = (b) => Buffer.from(b).toString('base64url');
async function moiTruong() {
  const k = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const pem = '-----BEGIN PRIVATE KEY-----\n' + Buffer.from(await crypto.subtle.exportKey('pkcs8', k.privateKey)).toString('base64').match(/.{1,64}/g).join('\n') + '\n-----END PRIVATE KEY-----\n';
  return { k, env: { FIREBASE_PROJECT_ID: 'p1', GOOGLE_SA_KEY: JSON.stringify({ client_email: 'sa@p1.iam.gserviceaccount.com', private_key: pem }) } };
}
const GOC = 'https://firestore.googleapis.com/v1/projects/p1/databases/(default)/documents';
const res = (o, status = 200) => new Response(JSON.stringify(o), { status });

test('đăng nhập bằng tài khoản dịch vụ (ký đúng, quyền datastore), đọc trang đúng kiểu và thứ tự', async () => {
  const { k, env } = await moiTruong();
  const goi = [];
  const f = async (url, o = {}) => {
    goi.push(url);
    if (url.includes('oauth2.googleapis.com')) {
      const [a, b, c] = new URLSearchParams(o.body).get('assertion').split('.');
      assert.ok(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', k.publicKey, Buffer.from(c, 'base64url'), new TextEncoder().encode(a + '.' + b)));
      assert.equal(JSON.parse(Buffer.from(b, 'base64url')).scope, 'https://www.googleapis.com/auth/datastore');
      return res({ access_token: 'tok', expires_in: 3600 });
    }
    assert.equal(o.headers.authorization, 'Bearer tok');
    if (!url.includes('pageToken')) return res({ documents: [
      { name: 'projects/p1/databases/(default)/documents/CongViec/b', createTime: '2026-12-02', fields: { Ten: { stringValue: 'B' }, SoLanHoan: { integerValue: '2' } } }
    ], nextPageToken: 'n2' });
    return res({ documents: [{ name: 'projects/p1/databases/(default)/documents/CongViec/a', createTime: '2026-12-01', fields: { Ten: { stringValue: 'A' }, Xong: { booleanValue: true }, SoTien: { doubleValue: 1.5 } } }] });
  };
  const kho = khoFirestore(env, f);
  const ds = await kho.docTrang('CongViec');
  assert.deepEqual(ds, [{ _id: 'a', Ten: 'A', Xong: true, SoTien: 1.5 }, { _id: 'b', Ten: 'B', SoLanHoan: 2 }]);
  await kho.docTrang('CongViec');
  assert.equal(goi.filter((u) => u.includes('oauth2')).length, 1, 'mã đăng nhập được giữ lại');
});

test('giao dịch: đọc trong giao dịch, 404 là chưa có, ghi kèm updateMask và điều kiện; ABORTED thì thử lại', async () => {
  const { env } = await moiTruong();
  const huy = []; let commit = [], lanBegin = 0, choAbort = true;
  const f = async (url, o = {}) => {
    if (url.includes('oauth2')) return res({ access_token: 'tok', expires_in: 3600 });
    if (url.endsWith(':rollback')) { huy.push(JSON.parse(o.body).transaction); return res({}); }
    if (url.endsWith(':beginTransaction')) { lanBegin++; return res({ transaction: 'tx' + lanBegin }); }
    if (url.endsWith(':commit')) {
      const b = JSON.parse(o.body); commit.push(b);
      if (choAbort) { choAbort = false; return res({ error: { status: 'ABORTED' } }, 409); }
      return res({});
    }
    assert.match(url, /\?transaction=tx\d/);
    if (url.includes('/CongViec/a?')) return res({ name: 'x', fields: { Ten: { stringValue: 'A' }, SoLanHoan: { integerValue: '1' } } });
    return res({ error: { status: 'NOT_FOUND' } }, 404);
  };
  const kho = khoFirestore(env, f);
  const kq = await kho.giaoDich(async (gd) => {
    const a = await gd.lay('CongViec', 'a'), nk = await gd.lay('NhatKy', 'n1');
    assert.equal(nk, null);
    gd.capNhat('CongViec', 'a', { SoLanHoan: a.SoLanHoan + 1, HanChot: '2026-12-31' });
    gd.dat('NhatKy', 'n1', { HanhDong: 'Hoãn', Xong: false });
    gd.xoa('Viec', 'v1');
    return 'ok';
  });
  assert.equal(kq, 'ok'); assert.equal(lanBegin, 2);
  const w = commit[1].writes;
  assert.equal(commit[1].transaction, 'tx2');
  assert.deepEqual(w[0].updateMask.fieldPaths, ['SoLanHoan', 'HanChot']);
  assert.deepEqual(w[0].currentDocument, { exists: true });
  assert.deepEqual(w[0].update.fields.SoLanHoan, { integerValue: '2' });
  assert.equal(w[1].update.name, 'projects/p1/databases/(default)/documents/NhatKy/n1');
  assert.equal(w[1].updateMask, undefined);
  assert.deepEqual(w[1].update.fields.Xong, { booleanValue: false });
  assert.deepEqual(w[2], { delete: 'projects/p1/databases/(default)/documents/Viec/v1' });
  assert.deepEqual(huy, []);
  await assert.rejects(kho.giaoDich(async (gd) => { await gd.lay('CongViec', 'a'); throw new Error('tên lệch'); }), /tên lệch/);
  assert.deepEqual(huy, ['tx3'], 'lệnh bị từ chối phải nhả khóa'); assert.equal(commit.length, 2);
});
