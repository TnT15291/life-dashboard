// Chạy: npm test. Chạy apps-script-lich/NhacViec.gs với Calendar và Firestore giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const MA = readFileSync(new URL('../apps-script-lich/NhacViec.gs', import.meta.url), 'utf8');
const loiGoogle = (code, message) => Object.assign(new Error(message), { details: { code } });

function dung(viec, luc = '2026-12-31T10:00:00+07:00') {
  const lich = {}, hen = [], kho = {}, dem = { insert: 0, update: 0, remove: 0 }, m = { viec, luc, maFirestore: 200, lich, hen, kho, dem };
  const suKien = (id) => { if (!lich[id]) throw loiGoogle(404, 'Not Found'); return lich[id]; };
  const kiem = (s) => { if (Number.isNaN(Date.parse(s.start.dateTime)) || new Date(s.start.dateTime.slice(0, 10) + 'T00:00:00Z').toISOString().slice(0, 10) !== s.start.dateTime.slice(0, 10)) throw loiGoogle(400, 'Bad Request'); };
  const chep = (x) => JSON.parse(JSON.stringify(x));
  const moi = {
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [m.luc])); } },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => kho[k] ?? null, setProperty: (k, v) => { kho[k] = v; } }) },
    ScriptApp: {
      getOAuthToken: () => 't', getProjectTriggers: () => [...hen], deleteTrigger: (t) => hen.splice(hen.indexOf(t), 1),
      newTrigger: (f) => ({ timeBased: () => ({ everyMinutes: (p) => ({ create: () => hen.push({ getHandlerFunction: () => f, p }) }) }) })
    },
    Utilities: {
      DigestAlgorithm: { MD5: 1 }, Charset: { UTF_8: 1 }, computeDigest: (a, s) => createHash('md5').update(s, 'utf8').digest(), base64Encode: (b) => b.toString('base64'),
      newBlob: (s) => ({ getBytes: () => [...new Int8Array(Buffer.from(s, 'utf8'))] }),
      formatDate: (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d)
    },
    UrlFetchApp: { fetch: (url, o) => {
      const tu = JSON.parse(o.payload).structuredQuery.where.fieldFilter.value.stringValue;
      const ds = m.viec.filter((v) => v.HanChot >= tu).map(({ _id, ...v }) => ({ document: { name: 'projects/p/databases/(default)/documents/CongViec/' + _id, fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, { stringValue: x }])) } }));
      return { getResponseCode: () => m.maFirestore, getContentText: () => JSON.stringify(ds.length ? ds : [{ readTime: 'x' }]) };
    } },
    Calendar: {
      Calendars: { insert: (c) => { const id = 'lich' + (Object.keys(lich).length + 1); lich[id] = {}; return { id, ...c }; }, get: (id) => { suKien(id); return { id }; } },
      Events: {
        list: (id, o) => ({ items: Object.values(suKien(id)).filter((s) => s.status !== 'cancelled' && s.extendedProperties?.private.nguon === 'dashboard' && Date.parse(s.end.dateTime) > Date.parse(o.timeMin)).map(chep) }),
        insert: (s, id) => { kiem(s); assert.match(s.id, /^[a-v0-9]{5,1024}$/); if (suKien(id)[s.id]) throw loiGoogle(409, 'The requested identifier already exists.'); dem.insert++; lich[id][s.id] = chep(s); },
        update: (s, id, ma) => { kiem(s); assert.ok(suKien(id)[ma]); dem.update++; lich[id][ma] = chep(s); },
        remove: (id, ma) => { dem.remove++; suKien(id)[ma].status = 'cancelled'; }
      }
    }
  };
  vm.runInNewContext(MA, moi);
  m.chay = (f) => { Object.assign(dem, { insert: 0, update: 0, remove: 0 }); moi[f](); return { ...dem }; };
  m.xem = () => Object.values(lich[kho.LICH]).filter((s) => s.status !== 'cancelled').map((s) => s.summary + ' ' + s.start.dateTime.slice(0, 16) + ' ' + s.reminders.overrides.map((r) => r.minutes).join(',')).sort();
  return m;
}
const v = (_id, Ten, HanChot, Gio = '', them = {}) => ({ _id, Ten, HanChot, Gio, Nhom: '', GhiChu: '', TrangThai: 'Chưa làm', ...them });

test('chỉ nhắc việc đang mở có hạn từ hôm nay; không ghi giờ thì báo 7:30', () => {
  const m = dung([v('a', 'Họp', '2026-12-31', '14:00'), v('b_2', 'Đóng bảo hiểm', '2027-01-25'), v('c', 'Trễ', '2026-12-30'), v('d', 'Đã xong', '2027-01-02', '', { TrangThai: 'Xong' }),
    v('e', 'Đã hủy', '2027-01-02', '', { TrangThai: 'Hủy' }), v('f', 'Chưa có hạn', ''), v('g', 'Dự án', '2027-02-01', '08:00', { TrangThai: 'Đang làm' })]);
  m.chay('batNhacViec');
  assert.deepEqual(m.xem(), ['Dự án 2027-02-01T08:00 0', 'Họp 2026-12-31T14:00 0', 'Đóng bảo hiểm 2027-01-25T07:30 0']);
});
test('chạy lại khi không có gì đổi thì không ghi; bật lại không tạo thêm lịch hay hẹn giờ', () => {
  const m = dung([v('a', 'Họp', '2027-01-05', '23:50')]);
  m.chay('batNhacViec');
  assert.deepEqual(m.chay('dongBoLich'), { insert: 0, update: 0, remove: 0 });
  m.chay('batNhacViec');
  assert.deepEqual([Object.keys(m.lich).length, m.hen.length, m.hen[0].p, m.xem().length], [1, 1, 10, 1]);
});
test('hoãn, đổi tên, xong, mở lại: luôn một sự kiện cho một việc', () => {
  const m = dung([v('a', 'Họp', '2027-01-05', '09:00')]), sua = (x) => { m.viec = [{ ...m.viec[0], ...x }]; };
  m.chay('batNhacViec');
  sua({ HanChot: '2027-01-08' }); assert.deepEqual(m.chay('dongBoLich'), { insert: 0, update: 1, remove: 0 });
  sua({ Ten: 'Họp giao ban' }); m.chay('dongBoLich'); assert.deepEqual(m.xem(), ['Họp giao ban 2027-01-08T09:00 0']);
  sua({ TrangThai: 'Xong' }); m.chay('dongBoLich'); assert.deepEqual(m.xem(), []);
  sua({ TrangThai: 'Chưa làm' }); m.chay('dongBoLich'); assert.deepEqual(m.xem(), ['Họp giao ban 2027-01-08T09:00 0']);
  assert.equal(Object.keys(m.lich[m.kho.LICH]).length, 1);
});
test('sửa giờ trong Calendar thì đưa về như app; ngày đã qua để yên; việc trễ được hoãn thì nhắc lại', () => {
  const m = dung([v('a', 'Họp', '2026-12-31', '23:50')]);
  m.chay('batNhacViec');
  const s = Object.values(m.lich[m.kho.LICH])[0];
  s.start.dateTime = '2027-01-03T09:00:00+07:00'; s.end.dateTime = '2027-01-03T09:30:00+07:00';
  m.chay('dongBoLich'); assert.deepEqual(m.xem(), ['Họp 2026-12-31T23:50 0']);
  m.luc = '2027-01-01T00:05:00+07:00'; // sự kiện kéo qua nửa đêm, hạn đã thành hôm qua
  assert.deepEqual(m.chay('dongBoLich'), { insert: 0, update: 0, remove: 0 });
  m.luc = '2027-01-02T08:00:00+07:00'; m.viec = [v('a', 'Họp', '2027-01-04', '10:00')];
  m.chay('dongBoLich'); assert.deepEqual(m.xem(), ['Họp 2027-01-04T10:00 0']);
});
test('nhắc lúc bắt đầu, không phải lúc hết hạn; việc đã bắt đầu thì không chép lại mỗi lần chạy', () => {
  const m = dung([v('a', 'Lập hồ sơ', '2027-01-03', '10:00', { NgayBatDau: '2027-01-02' }), v('b', 'Đang làm', '2027-01-09', '08:00', { NgayBatDau: '2026-12-29' })]);
  m.chay('batNhacViec');
  assert.deepEqual(m.xem(), ['Lập hồ sơ 2027-01-02T10:00 0']);
  assert.match(Object.values(m.lich[m.kho.LICH])[0].description, /^Hạn 03\/01\/2027/);
  m.luc = '2027-01-03T08:00:00+07:00';
  assert.deepEqual(m.chay('dongBoLich'), { insert: 0, update: 0, remove: 0 });
});
test('Firestore lỗi thì không gỡ gì; một việc sai ngày không chặn việc khác; tắt thì gỡ việc sắp tới', () => {
  const m = dung([v('a', 'Họp', '2027-01-05')]);
  m.chay('batNhacViec');
  m.maFirestore = 403; assert.throws(() => m.chay('dongBoLich'), /403/); assert.equal(m.xem().length, 1);
  m.maFirestore = 200; m.viec = [v('x', 'Sai ngày', '2027-02-30'), ...m.viec, v('b', 'Khám răng', '2027-01-06')];
  assert.throws(() => m.chay('dongBoLich'), /1 việc: Sai ngày/); assert.equal(m.xem().length, 2);
  const cuaToi = m.lich[m.kho.LICH].rieng = { id: 'rieng', summary: 'Tự thêm', start: { dateTime: '2027-01-05T09:00:00+07:00' }, end: { dateTime: '2027-01-05T10:00:00+07:00' }, reminders: { overrides: [] } };
  m.chay('tatNhacViec');
  assert.deepEqual([m.hen.length, m.xem().length, cuaToi.status], [0, 1, undefined]);
});
