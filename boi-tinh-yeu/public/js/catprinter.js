// Lệnh cho máy in nhiệt mini PD01 (họ "v5g", khung 51 78 kiểu cat printer), theo TiMini-Print (Apache-2.0).
// Gói lệnh: 51 78 | cmd | 00 | len lo | len hi | payload | crc8(payload) | FF
(function (exports) {
  const WIDTH = 384; // số điểm mỗi dòng

  const CRC = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff;
    CRC[i] = c;
  }
  function crc8(bytes) {
    let c = 0;
    for (const b of bytes) c = CRC[(c ^ b) & 0xff];
    return c;
  }

  function packet(cmd, payload = []) {
    const p = Uint8Array.from(payload);
    const out = new Uint8Array(8 + p.length);
    out.set([0x51, 0x78, cmd & 0xff, 0x00, p.length & 0xff, (p.length >> 8) & 0xff]);
    out.set(p, 6);
    out[6 + p.length] = crc8(p);
    out[7 + p.length] = 0xff;
    return out;
  }

  // Một dòng điểm (1 = đốt đen) thành 48 byte, điểm đầu tiên ở bit thấp nhất.
  function packLine(dots) {
    const bytes = new Uint8Array(WIDTH / 8);
    for (let i = 0; i < WIDTH; i++) if (dots[i]) bytes[i >> 3] |= 1 << (i & 7);
    return bytes;
  }

  const START_LATTICE = [0xaa, 0x55, 0x17, 0x38, 0x44, 0x5f, 0x5f, 0x5f, 0x44, 0x38, 0x2c];
  const FINISH_LATTICE = [0xaa, 0x55, 0x17, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x17];
  const devState = () => packet(0xa3, [0x00]);

  // rows: mảng các dòng (mỗi dòng 384 giá trị 0/1). Trả về toàn bộ byte cần gửi cho một lần in.
  function buildJob(rows, { energy = 10000, density = 130, blackening = 3, feedAfter = 2 } = {}) {
    const parts = [];
    if (density > 0) parts.push(packet(0xf2, [0x01, Math.max(1, Math.min(200, density))]));
    parts.push(devState());
    parts.push(packet(0xa4, [0x30 + Math.max(1, Math.min(5, blackening))]));
    parts.push(packet(0xa6, START_LATTICE));
    if (energy > 0) parts.push(packet(0xaf, [energy & 0xff, (energy >> 8) & 0xff]));
    parts.push(packet(0xbe, [0x00])); // chế độ ảnh
    parts.push(packet(0xbd, [0x0a]));
    for (const row of rows) parts.push(packet(0xa2, packLine(row)));
    parts.push(packet(0xbd, [0x19]));
    for (let i = 0; i < Math.max(1, feedAfter); i++) parts.push(packet(0xa1, [0x30, 0x00])); // đẩy giấy ra
    parts.push(packet(0xa6, FINISH_LATTICE));
    parts.push(devState(), devState());

    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }

  // Thông báo từ máy in: 51 78 AE ... 10 = tạm dừng gửi, 00 = gửi tiếp; 51 78 A3 ... = trạng thái máy.
  function parseNotice(bytes) {
    if (bytes.length < 7 || bytes[0] !== 0x51 || bytes[1] !== 0x78) return null;
    const cmd = bytes[2];
    const v = bytes[6];
    if (cmd === 0xae) return { type: 'flow', pause: v === 0x10 };
    if (cmd === 0xa3) {
      const problem = v === 0x01 || v === 0x09 ? 'Hết giấy' : v === 0x04 ? 'Máy in quá nóng' : v === 0x08 ? 'Pin yếu' : '';
      return { type: 'state', problem };
    }
    return { type: 'other', cmd };
  }

  exports.WIDTH = WIDTH;
  exports.crc8 = crc8;
  exports.packet = packet;
  exports.packLine = packLine;
  exports.buildJob = buildJob;
  exports.parseNotice = parseNotice;
})(typeof window === 'undefined' ? globalThis.__catprinter = {} : window.CatPrinter = {});
