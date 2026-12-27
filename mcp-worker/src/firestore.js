// Kho Firestore qua REST, đăng nhập bằng tài khoản dịch vụ (Web Crypto, không thư viện ngoài).
// Chỉ kho của chủ app (các collection gốc). Tài khoản dịch vụ bỏ qua firestore.rules, nên mọi giới hạn nằm ở mcp.js.

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlChu = (s) => b64url(new TextEncoder().encode(s));
const tuBase64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

let ma = null, maHetHan = 0;
async function layMa(env, fetchFn) {
  if (ma && Date.now() < maHetHan) return ma;
  const sa = JSON.parse(env.GOOGLE_SA_KEY);
  const bayGio = Math.floor(Date.now() / 1000);
  const dau = b64urlChu(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const than = b64urlChu(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: bayGio, exp: bayGio + 3600 }));
  const khoa = await crypto.subtle.importKey('pkcs8', tuBase64(sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const ky = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', khoa, new TextEncoder().encode(dau + '.' + than));
  const r = await fetchFn('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + dau + '.' + than + '.' + b64url(ky)
  });
  if (!r.ok) throw new Error('Google từ chối tài khoản dịch vụ: ' + r.status);
  const j = await r.json();
  ma = j.access_token; maHetHan = Date.now() + (j.expires_in - 300) * 1000;
  return ma;
}

/** Giá trị Firestore REST thành giá trị app, và ngược lại. App chỉ lưu chữ, số, đúng/sai. */
function tuGiaTri(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('doubleValue' in v) return v.doubleValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  return '';
}
function raGiaTri(v) {
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (v === null || v === undefined) return { stringValue: '' };
  return { stringValue: String(v) };
}
const tuTruong = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, tuGiaTri(v)]));
const raTruong = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, raGiaTri(v)]));

export class LoiFirestore extends Error {}

export function khoFirestore(env, fetchFn = fetch) {
  const goc = `projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`;
  const api = 'https://firestore.googleapis.com/v1/';
  async function goi(duong, opt = {}) {
    const r = await fetchFn(api + duong, { ...opt, headers: { authorization: 'Bearer ' + (await layMa(env, fetchFn)), 'content-type': 'application/json', ...(opt.headers || {}) } });
    if (r.status === 404 && opt.choPhep404) return null;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new LoiFirestore('Firestore ' + r.status + ' ' + (j.error?.status || '')), { trangThai: j.error?.status });
    return j;
  }
  const ten = (trang, id) => `${goc}/${trang}/${encodeURIComponent(id)}`;
  return {
    async docTrang(trang) {
      let ds = [], trangSau = '';
      do {
        const j = await goi(`${goc}/${trang}?pageSize=300${trangSau ? '&pageToken=' + encodeURIComponent(trangSau) : ''}`);
        ds = ds.concat(j.documents || []); trangSau = j.nextPageToken;
      } while (trangSau);
      ds.sort((a, b) => (a.createTime + a.name < b.createTime + b.name ? -1 : 1));
      return ds.map((d) => ({ _id: decodeURIComponent(d.name.split('/').pop()), ...tuTruong(d.fields) }));
    },
    async giaoDich(fn) {
      for (let lan = 0; ; lan++) {
        const { transaction } = await goi(`${goc}:beginTransaction`, { method: 'POST', body: JSON.stringify({ options: { readWrite: {} } }) });
        const writes = [];
        const huy = () => goi(`${goc}:rollback`, { method: 'POST', body: JSON.stringify({ transaction }) }).catch(() => {}); // không hủy thì dòng đã đọc còn bị khóa, app ghi vào sẽ lỗi
        let kq;
        try { kq = await fn({
          lay: async (trang, id) => { const d = await goi(`${ten(trang, id)}?transaction=${encodeURIComponent(transaction)}`, { choPhep404: true }); return d ? tuTruong(d.fields) : null; },
          dat: (trang, id, v) => writes.push({ update: { name: ten(trang, id), fields: raTruong(v) } }),
          capNhat: (trang, id, v) => writes.push({ update: { name: ten(trang, id), fields: raTruong(v) }, updateMask: { fieldPaths: Object.keys(v) }, currentDocument: { exists: true } }),
          xoa: (trang, id) => writes.push({ delete: ten(trang, id) })
        }); } catch (e) { await huy(); throw e; }
        try {
          await goi(`${goc}:commit`, { method: 'POST', body: JSON.stringify({ writes, transaction }) });
          return kq;
        } catch (e) {
          if (e.trangThai === 'ABORTED' && lan < 2) continue; // tranh chấp với app: thử lại
          throw e;
        }
      }
    }
  };
}
