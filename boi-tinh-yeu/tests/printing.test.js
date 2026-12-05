import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/js/catprinter.js';
import { PrintQueue } from '../src/print-queue.js';

const { crc8, packet, packLine, buildJob, parseNotice } = globalThis.__catprinter;
const hex = (bytes) => Buffer.from(bytes).toString('hex');

test('gói lệnh đúng khung 51 78 và crc8', () => {
  assert.equal(hex(packet(0xa3, [0x00])), '5178a30001000000ff'); // lệnh hỏi trạng thái của PD01
  assert.equal(crc8([0x10]), 0x70); // 51 78 AE 01 01 00 10 70 FF (báo tạm dừng) của cat printer
});

test('dòng điểm: điểm đầu ở bit thấp nhất, 48 byte', () => {
  const dots = new Array(384).fill(0);
  dots[0] = 1; dots[9] = 1; dots[383] = 1;
  const bytes = packLine(dots);
  assert.equal(bytes.length, 48);
  assert.equal(bytes[0], 0x01);
  assert.equal(bytes[1], 0x02);
  assert.equal(bytes[47], 0x80);
});

test('lệnh in: mỗi dòng ảnh là một gói A2 dài 56 byte', () => {
  const rows = [new Array(384).fill(1), new Array(384).fill(0)];
  const job = hex(buildJob(rows, { feedAfter: 1 }));
  assert.ok(job.includes('5178a2003000' + 'ff'.repeat(48)));
  assert.ok(job.includes('5178a2003000' + '00'.repeat(48)));
  assert.ok(job.startsWith('5178f2000200')); // độ đậm
  assert.ok(job.endsWith('5178a30001000000ff'));
});

test('đọc thông báo tạm dừng / hết giấy', () => {
  assert.deepEqual(parseNotice([0x51, 0x78, 0xae, 0x01, 0x01, 0x00, 0x10, 0x70, 0xff]), { type: 'flow', pause: true });
  assert.deepEqual(parseNotice([0x51, 0x78, 0xae, 0x01, 0x01, 0x00, 0x00, 0x00, 0xff]), { type: 'flow', pause: false });
  assert.equal(parseNotice([0x51, 0x78, 0xa3, 0x01, 0x01, 0x00, 0x01, 0x07, 0xff]).problem, 'Hết giấy');
});

test('quà từ 20 xu mới in, 19 xu không in', () => {
  const q = new PrintQueue({ minCoins: 20 });
  assert.equal(q.consider({ userId: 'a', name: 'A', coins: 19 }), null);
  assert.ok(q.consider({ userId: 'b', name: 'B', coins: 20 }));
  assert.ok(q.consider({ userId: 'c', name: 'C', coins: 299 }));
});

test('combo của một người trong thời gian chờ chỉ in một lần', () => {
  let t = 0;
  const q = new PrintQueue({ minCoins: 20, cooldownMs: 10_000, now: () => t });
  assert.ok(q.consider({ userId: 'a', name: 'A', coins: 30 }));
  t = 5_000;
  assert.equal(q.consider({ userId: 'a', name: 'A', coins: 30 }), null);
  t = 11_000;
  assert.ok(q.consider({ userId: 'a', name: 'A', coins: 30 }));
});

test('một lệnh chỉ được nhận một lần; in lỗi thì xếp lại, lỗi 3 lần thì dừng', () => {
  const q = new PrintQueue();
  const job = q.consider({ userId: 'a', name: 'A', coins: 20, avatar: 'http://khong-an-toan' });
  assert.equal(job.avatar, '');
  assert.ok(q.claim(job.id));
  assert.equal(q.claim(job.id), null);
  for (let i = 0; i < 2; i++) {
    assert.equal(q.finish(job.id, false, 'mất kết nối').state, 'pending');
    q.claim(job.id);
  }
  assert.equal(q.finish(job.id, false, 'mất kết nối').state, 'failed');
  assert.equal(q.retry(job.id).state, 'pending');
});

test('trang máy in đóng giữa chừng thì lệnh quay lại hàng chờ', () => {
  let t = 0;
  const q = new PrintQueue({ now: () => t });
  const job = q.consider({ userId: 'a', name: 'A', coins: 20 });
  q.claim(job.id);
  t = 3 * 60_000;
  assert.equal(q.list()[0].state, 'pending');
});
