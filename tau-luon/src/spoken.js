// Tên TikTok -> tên để giọng tiếng Anh đọc. Bỏ dấu, emoji, ký hiệu và dãy số dài; tách "LeDuy" thành "Le Duy".
// Không còn đủ chữ cái Latinh (toàn emoji, chữ Nhật, chữ Nga...) thì trả '' để câu thoại bỏ tên đi.
export function readableName(raw) {
  let text = String(raw ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[_.\-~|/\\]+/g, ' ')
    .replace(/[^A-Za-z0-9' ]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\d{3,}/g, ' ')
    .replace(/([A-Za-z])(\d)/g, '$1 $2')
    .replace(/(\d)([A-Za-z])/g, '$1 $2')
    .replace(/([A-Za-z])\1{2,}/g, '$1$1');
  let words = text.split(/\s+/).filter((word) => /[A-Za-z0-9]/.test(word));
  // Chữ in hoa dài thì giọng đọc đánh vần từng chữ; viết thường lại cho đọc thành tên.
  words = words.map((word) => (/^[A-Z]{4,}$/.test(word) ? word[0] + word.slice(1).toLowerCase() : word.replace(/^'+|'+$/g, '')));
  if (words.some((word) => /[A-Za-z]/.test(word))) words = words.filter((word) => !/^\d+$/.test(word));
  // "xX_Dragon_Xx" -> bỏ chữ cái đứng lẻ khi đã có từ dài hơn, đỡ đọc "ex ex".
  if (words.some((word) => word.length > 1)) words = words.filter((word) => word.length > 1);
  const out = [];
  for (const word of words.filter(Boolean)) {
    if (out.length === 3 || [...out, word].join(' ').length > 24) break;
    out.push(word);
  }
  text = out.join(' ');
  return text.replace(/[^A-Za-z]/g, '').length >= 2 ? text : '';
}
