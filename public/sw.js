// Mở app ngay từ bản lưu trong máy, rồi tải ngầm bản mới cho lần mở sau. Không đụng tới dữ liệu.
// Mỗi lần deploy phải tăng số ở KHO: có đổi thì app mới báo "Có bản mới".
const KHO = 'dash-v22';
const KHUNG = ['/', '/css/app.css', '/js/app.js', '/js/tab.js', '/js/ui.js', '/js/icon.js', '/js/caidat.js', '/js/ghinhanh.js', '/js/nguoidung.js', '/js/baocao.js', '/js/api.js', '/js/lenh.js', '/js/xuly.js', '/js/config.js',
  '/fonts/jakarta.woff2', '/fonts/jakarta-vi.woff2', '/manifest.webmanifest', '/bieu-tuong-192.png',
  ...['app', 'auth', 'firestore-lite'].map((t) => 'https://www.gstatic.com/firebasejs/13.5.1/firebase-' + t + '.js')];

self.addEventListener('install', (e) => e.waitUntil(caches.open(KHO).then((k) => k.addAll(KHUNG)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ds) => Promise.all(ds.filter((k) => k !== KHO).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), cuaApp = u.origin === location.origin && !u.pathname.startsWith('/__/');
  if (e.request.method !== 'GET' || !(cuaApp || u.href.startsWith('https://www.gstatic.com/firebasejs/'))) return;
  e.respondWith(caches.open(KHO).then(async (kho) => {
    const khoa = e.request.mode === 'navigate' ? '/' : e.request, cu = await kho.match(khoa);
    const moi = fetch(e.request).then((r) => { if (r.ok) kho.put(khoa, r.clone()); return r; });
    if (!cu) return moi;
    e.waitUntil(moi.catch(() => {}));
    return cu;
  }));
});
