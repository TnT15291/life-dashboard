// Chạy: npm test. Câu trả lời của AI thành dòng dữ liệu. Không gọi AI thật.
import test from 'node:test';
import assert from 'node:assert/strict';

Object.assign(globalThis, { location: { hostname: 'localhost', search: '' }, localStorage: { getItem: () => null }, window: { addEventListener() {} } });
const { raDong, loiDan, conThieu } = await import('../public/js/ghinhanh.js');
const nhom = { chi: [], thu: [], tap: [] }, nay = '2026-12-29';
const viec = (m) => raDong({ muc: [{ loai: 'viec', ten: 'Đóng tiền nhà', ...m }] }, nhom, nay)[0];

test('ghi một câu: kiểu lặp của việc', () => {
  const lap = (lapLai, ngay) => { const d = viec({ lapLai, ngay }).dong; return [d.LapLai, d.HanChot]; };
  assert.deepEqual(lap('thang', '2027-01-05'), ['Tháng', '2027-01-05']);
  assert.deepEqual(lap('thang', '2026-12-05'), ['Tháng', '2027-01-05'], 'ngày đã qua thì sang kỳ sau');
  assert.deepEqual(lap('tuan', '2026-12-28'), ['Tuần', '2027-01-04']);
  assert.deepEqual(lap('nam', '2026-03-12'), ['Năm', '2027-03-12']);
  const cuoi = raDong({ muc: [{ loai: 'viec', ten: 'a', lapLai: 'thang', ngay: '2027-01-31' }] }, nhom, '2027-02-10')[0].dong;
  assert.deepEqual([cuoi.HanChot, cuoi.NgayGoc], ['2027-02-28', '2027-01-31'], 'tháng thiếu ngày thì nhớ ngày gốc');
  assert.deepEqual(lap('tuan', nay), ['Tuần', nay], 'đúng hôm nay thì giữ');
  for (const la of ['khong', '', undefined, 'ngay', 'toString', 5]) assert.deepEqual(lap(la, '2026-12-05'), ['', '2026-12-05']);
});
test('ghi một câu: việc lặp lại thiếu hạn thì phải điền mới lưu được', () => {
  assert.equal(conThieu(viec({ lapLai: 'thang', ngay: '' })), true);
  assert.equal(conThieu(viec({ lapLai: 'khong', ngay: '' })), false);
  assert.equal(conThieu(viec({ lapLai: 'thang', ngay: '2027-01-05' })), false);
  assert.equal(conThieu(raDong({ muc: [{ loai: 'chi', ten: 'Cà phê', soTien: 0 }] }, nhom, nay)[0]), true);
  assert.equal('LapLai' in raDong({ muc: [{ loai: 'chi', ten: 'Nhà', soTien: 5, lapLai: 'thang' }] }, nhom, nay)[0].dong, false);
});
test('ghi một câu: nhóm việc chỉ lấy trong danh sách', () => {
  assert.deepEqual(['công việc', 'Đời sống hằng ngày', 'Dự án', 'Báo cáo', '', undefined].map((n) => viec({ nhom: n }).dong.Nhom), ['Công việc', 'Đời sống hằng ngày', 'Dự án', '', '', '']);
});
test('ghi một câu: ngày bắt đầu và hạn riêng', () => {
  const d = (m) => { const v = viec(m).dong; return [v.NgayBatDau, v.HanChot, v.Gio]; };
  assert.deepEqual(d({ ngay: '2027-01-02', gio: '10:00', han: '2027-01-03' }), ['2027-01-02', '2027-01-03', '10:00']);
  assert.deepEqual(d({ ngay: '2027-01-02', gio: '10:00', han: '' }), ['', '2027-01-02', '10:00']);
  assert.deepEqual(d({ ngay: '2027-01-05', gio: '', han: '2027-01-03' }), ['', '2027-01-05', ''], 'hạn trước ngày bắt đầu thì bỏ');
  assert.deepEqual(d({ ngay: '', gio: '', han: '2027-01-03' }), ['', '2027-01-03', '']);
  assert.deepEqual(d({ ngay: '2026-12-05', gio: '', han: '2026-12-08', lapLai: 'thang' }), ['2027-01-05', '2027-01-08', '']);
});
test('ghi một câu: lời dặn có quy tắc lặp', () => { assert.match(loiDan(nhom, nay), /lapLai chỉ dùng cho việc/); });
