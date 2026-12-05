// Tính độ hợp nhau. Cùng hai tên (không phân biệt hoa/thường, dấu, thứ tự) luôn ra cùng một số,
// nên người xem gõ lại vẫn thấy kết quả cũ.
(function (exports) {
  function normalize(name) {
    return String(name ?? '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  function hash(text) {
    let h = 0x811c9dc5;
    for (const ch of text) {
      h ^= ch.codePointAt(0);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    // trộn thêm để hai tên gần giống nhau ra số khác xa nhau
    h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b) >>> 0; h ^= h >>> 16;
    return h >>> 0;
  }

  function lovePercent(a, b) {
    const x = normalize(a), y = normalize(b);
    if (!x || !y) return null;
    const key = [x, y].sort().join('|');
    return hash(key) % 101;
  }

  function verdict(p) {
    if (p >= 95) return 'Trời sinh một cặp!';
    if (p >= 80) return 'Rất hợp nhau luôn!';
    if (p >= 60) return 'Hợp nhau phết đó nha!';
    if (p >= 40) return 'Cũng có duyên đấy!';
    if (p >= 20) return 'Cần thêm thời gian tìm hiểu';
    return 'Làm bạn thôi nhé!';
  }

  exports.normalize = normalize;
  exports.lovePercent = lovePercent;
  exports.verdict = verdict;
})(typeof window === 'undefined' ? globalThis.__love = {} : window.Love = {});
