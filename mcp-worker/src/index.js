// Cloudflare Worker: máy chủ MCP (Streamable HTTP, không giữ phiên) cho connector tùy chỉnh của Claude.
// Địa chỉ connector: https://dashboard-mcp.<tên của bạn>.workers.dev/<MCP_KHOA>
// Bí mật (đặt bằng wrangler secret put): MCP_KHOA, GOOGLE_SA_KEY. Biến thường: FIREBASE_PROJECT_ID trong wrangler.toml.
import { xuLyTin } from './mcp.js';
import { khoFirestore } from './firestore.js';

const taoId = () => { const b = new Uint8Array(10); crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); };

async function dungKhoa(duong, khoa) {
  const a = new TextEncoder().encode(duong.split('/').filter(Boolean)[0] || ''), b = new TextEncoder().encode(khoa || '');
  if (b.length < 32 || a.length !== b.length) return false;
  let khac = 0; for (let i = 0; i < a.length; i++) khac |= a[i] ^ b[i]; // so từng byte, không dừng sớm
  return khac === 0;
}
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });

export async function xuLyYeuCau(request, env, kho) {
  if (!(await dungKhoa(new URL(request.url).pathname, env.MCP_KHOA))) return new Response('Not found', { status: 404 });
  if (request.method !== 'POST') return new Response('', { status: 405, headers: { allow: 'POST' } });
  let tin;
  try { tin = await request.json(); } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }
  const ds = Array.isArray(tin) ? tin : [tin];
  const kq = (await Promise.all(ds.map((t) => xuLyTin(kho, t, taoId)))).filter(Boolean);
  if (!kq.length) return new Response(null, { status: 202 });
  return json(Array.isArray(tin) ? kq : kq[0]);
}

export default {
  fetch: (request, env) => xuLyYeuCau(request, env, khoFirestore(env))
};
