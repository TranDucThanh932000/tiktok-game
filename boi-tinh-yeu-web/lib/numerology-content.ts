// Nội dung luận giải Thần số học. Mang tính tham khảo, giải trí.

export type LifePathText = {
  title: string;
  keywords: string[];
  overview: string;
  strengths: string[];
  weaknesses: string[];
  love: string;
  career: string;
  advice: string;
};

// Số chủ đạo: 2–11, 22 (22/4), 33 (33/6).
export const LIFE_PATH: Record<number, LifePathText> = {
  2: {
    title: 'Người hòa giải tinh tế',
    keywords: ['Nhạy cảm', 'Trực giác', 'Hợp tác', 'Ôn hòa'],
    overview:
      'Số 2 sống bằng cảm xúc và trực giác. Bạn có khả năng đặc biệt trong việc thấu hiểu người khác, thường là người kết nối và giữ hòa khí trong mọi tập thể.',
    strengths: ['Biết lắng nghe, đồng cảm sâu sắc', 'Khéo léo trong giao tiếp, giỏi hòa giải mâu thuẫn', 'Trực giác nhạy bén, đoán được cảm xúc người khác'],
    weaknesses: ['Dễ tổn thương, hay suy nghĩ nhiều', 'Thiếu quyết đoán, ngại va chạm', 'Hay đặt cảm xúc người khác lên trên bản thân'],
    love: 'Trong tình yêu, số 2 dịu dàng, chu đáo và rất cần cảm giác an toàn. Bạn hợp với người kiên nhẫn, biết nói lời yêu thương và không vô tâm.',
    career: 'Tư vấn, tâm lý, giáo dục, nhân sự, nghệ thuật, chăm sóc khách hàng, ngoại giao.',
    advice: 'Hãy học cách nói “không” và tin vào giá trị của chính mình, đừng để cảm xúc của người khác điều khiển bạn.',
  },
  3: {
    title: 'Người truyền cảm hứng',
    keywords: ['Sáng tạo', 'Hài hước', 'Lạc quan', 'Trí tuệ'],
    overview:
      'Số 3 thuộc nhóm trí tuệ, có đầu óc nhanh nhạy và óc hài hước tự nhiên. Bạn thích tư duy, phân tích và luôn mang lại tiếng cười cho những người xung quanh.',
    strengths: ['Tư duy nhanh, trí nhớ tốt', 'Hài hước, lạc quan, dễ gây thiện cảm', 'Giàu ý tưởng và khả năng diễn đạt'],
    weaknesses: ['Hay phán xét, dễ chỉ trích người khác', 'Thiếu kiên nhẫn với việc lặp đi lặp lại', 'Đôi khi sống quá nhiều trong suy nghĩ'],
    love: 'Số 3 cần một người yêu có thể trò chuyện cùng mình hàng giờ. Bạn yêu vui vẻ, thích bất ngờ nhưng cũng cần được tôn trọng không gian suy nghĩ riêng.',
    career: 'Truyền thông, sáng tạo nội dung, viết lách, giảng dạy, marketing, nghệ thuật biểu diễn.',
    advice: 'Hãy dùng trí tuệ để xây dựng thay vì phán xét, và kiên trì đến cùng với những ý tưởng hay của mình.',
  },
  4: {
    title: 'Người xây dựng vững chắc',
    keywords: ['Thực tế', 'Kỷ luật', 'Đáng tin', 'Chăm chỉ'],
    overview:
      'Số 4 thực tế, ngăn nắp và có tinh thần trách nhiệm cao. Bạn thích mọi thứ rõ ràng, có kế hoạch và luôn là chỗ dựa đáng tin cậy cho người khác.',
    strengths: ['Chăm chỉ, bền bỉ, làm việc có hệ thống', 'Trung thực, giữ chữ tín', 'Giỏi biến ý tưởng thành kết quả cụ thể'],
    weaknesses: ['Cứng nhắc, khó thích nghi với thay đổi', 'Quá cầu toàn nên dễ căng thẳng', 'Ít thể hiện cảm xúc ra ngoài'],
    love: 'Số 4 yêu chân thành và nghiêm túc, thể hiện tình cảm bằng hành động hơn lời nói. Bạn hợp với người ổn định, biết trân trọng sự chăm chút âm thầm.',
    career: 'Kỹ thuật, xây dựng, tài chính kế toán, quản lý dự án, lập trình, sản xuất.',
    advice: 'Hãy cho phép bản thân linh hoạt và nghỉ ngơi, cuộc sống không cần lúc nào cũng hoàn hảo.',
  },
  5: {
    title: 'Người tự do yêu khám phá',
    keywords: ['Tự do', 'Phiêu lưu', 'Linh hoạt', 'Cảm xúc'],
    overview:
      'Số 5 nằm giữa biểu đồ, đại diện cho tự do và trải nghiệm. Bạn yêu sự mới mẻ, thích đi đây đi đó và học hỏi qua chính những gì mình trải qua.',
    strengths: ['Thích nghi nhanh, linh hoạt', 'Năng động, tràn đầy năng lượng', 'Giao tiếp tốt, dễ kết bạn'],
    weaknesses: ['Dễ chán, thiếu kiên định', 'Bốc đồng, quyết định theo cảm xúc', 'Ngại bị ràng buộc bởi quy tắc'],
    love: 'Số 5 cần một tình yêu cho mình được là chính mình. Bạn hợp với người cởi mở, thích cùng nhau khám phá và không kiểm soát quá mức.',
    career: 'Du lịch, kinh doanh, bán hàng, báo chí, tổ chức sự kiện, sáng tạo nội dung, công việc tự do.',
    advice: 'Tự do thật sự đến từ kỷ luật bản thân, hãy học cách cam kết với những điều quan trọng.',
  },
  6: {
    title: 'Người chăm sóc ấm áp',
    keywords: ['Yêu thương', 'Trách nhiệm', 'Sáng tạo', 'Gia đình'],
    overview:
      'Số 6 sống giàu tình cảm và luôn hướng về gia đình, bạn bè. Bạn có trái tim ấm áp, thích chăm sóc người khác và có khiếu thẩm mỹ, sáng tạo.',
    strengths: ['Tận tâm, chu đáo, giàu lòng trắc ẩn', 'Có trách nhiệm với người thân', 'Sáng tạo, có gu thẩm mỹ'],
    weaknesses: ['Hay lo lắng, ôm đồm việc của người khác', 'Dễ áp đặt vì muốn tốt cho người khác', 'Quên chăm sóc chính mình'],
    love: 'Số 6 yêu hết lòng, coi trọng gia đình và sự gắn bó lâu dài. Bạn hợp với người biết quan tâm ngược lại, để bạn không phải một mình cho đi.',
    career: 'Y tế, giáo dục, thiết kế, nghệ thuật, ẩm thực, công tác xã hội, chăm sóc sắc đẹp.',
    advice: 'Yêu thương người khác là điều tốt, nhưng hãy nhớ yêu thương bản thân trước tiên.',
  },
  7: {
    title: 'Người học từ trải nghiệm',
    keywords: ['Độc lập', 'Sâu sắc', 'Trải nghiệm', 'Bí ẩn'],
    overview:
      'Số 7 học hỏi bằng chính trải nghiệm của mình, kể cả những bài học khó khăn. Bạn độc lập, thích tìm hiểu bản chất sự việc và có chiều sâu nội tâm.',
    strengths: ['Tư duy độc lập, sâu sắc', 'Kiên cường, đứng lên được sau vấp ngã', 'Ham học hỏi, thích khám phá chân lý'],
    weaknesses: ['Khó mở lòng, hay giữ khoảng cách', 'Đôi khi bướng bỉnh, không nghe lời khuyên', 'Dễ hoài nghi và cảm thấy cô đơn'],
    love: 'Số 7 cần thời gian để tin tưởng, nhưng một khi đã yêu thì rất sâu sắc. Bạn hợp với người kiên nhẫn, tôn trọng thế giới riêng của bạn.',
    career: 'Nghiên cứu, khoa học, công nghệ, phân tích dữ liệu, triết học, tâm linh, giảng dạy.',
    advice: 'Không phải bài học nào cũng cần tự mình vấp ngã, hãy mở lòng lắng nghe kinh nghiệm của người đi trước.',
  },
  8: {
    title: 'Người độc lập bản lĩnh',
    keywords: ['Độc lập', 'Tài chính', 'Quyết đoán', 'Bản lĩnh'],
    overview:
      'Số 8 mạnh mẽ, độc lập và có khả năng quản lý tài chính tốt. Bạn có tham vọng, thích tự chủ và thường âm thầm cố gắng để đạt được thành công.',
    strengths: ['Quyết đoán, có tầm nhìn', 'Giỏi quản lý tiền bạc và công việc', 'Đáng tin cậy, chịu được áp lực'],
    weaknesses: ['Khó thể hiện cảm xúc', 'Đôi khi quá coi trọng vật chất', 'Ngại nhờ giúp đỡ, ôm hết về mình'],
    love: 'Số 8 yêu kín đáo nhưng rất trách nhiệm, luôn muốn mang lại cuộc sống đầy đủ cho người mình thương. Bạn hợp với người hiểu rằng sự quan tâm của bạn nằm trong hành động.',
    career: 'Kinh doanh, quản lý, tài chính, ngân hàng, bất động sản, luật, khởi nghiệp.',
    advice: 'Hãy mở lòng chia sẻ cảm xúc, sức mạnh thật sự còn nằm ở việc biết dựa vào người khác.',
  },
  9: {
    title: 'Người lý tưởng nhân ái',
    keywords: ['Nhân ái', 'Lý tưởng', 'Trách nhiệm', 'Bao dung'],
    overview:
      'Số 9 có lý tưởng lớn và tấm lòng bao dung. Bạn quan tâm đến cộng đồng, thích giúp đỡ người khác và thường mang trong mình những hoài bão lớn lao.',
    strengths: ['Bao dung, vị tha', 'Có trách nhiệm và lý tưởng sống rõ ràng', 'Truyền cảm hứng cho người xung quanh'],
    weaknesses: ['Hay ôm đồm đến mức quá sức', 'Dễ thất vọng khi thực tế không như kỳ vọng', 'Đôi khi mơ mộng, xa rời thực tế'],
    love: 'Số 9 yêu rộng lượng và lãng mạn, sẵn sàng hi sinh vì người mình thương. Bạn hợp với người có cùng lý tưởng sống.',
    career: 'Giáo dục, y tế, công tác xã hội, nghệ thuật, luật, tổ chức phi lợi nhuận, lãnh đạo cộng đồng.',
    advice: 'Đừng gánh cả thế giới trên vai, hãy bắt đầu từ những việc nhỏ trong tầm tay.',
  },
  10: {
    title: 'Người thích nghi linh hoạt',
    keywords: ['Linh hoạt', 'Tự tin', 'Hòa đồng', 'Khởi đầu mới'],
    overview:
      'Số 10 có khả năng thích nghi đặc biệt, hòa nhập nhanh với mọi môi trường. Bạn tự tin, cởi mở và luôn sẵn sàng cho những khởi đầu mới.',
    strengths: ['Thích nghi cực nhanh', 'Hòa đồng, dễ được yêu mến', 'Biết nắm bắt cơ hội'],
    weaknesses: ['Dễ bị ảnh hưởng bởi người khác', 'Khó tập trung theo đuổi đến cùng', 'Đôi khi hơi tự cao'],
    love: 'Số 10 vui vẻ, dễ mến nên không thiếu người để ý. Bạn hợp với người có định hướng rõ ràng, giúp bạn giữ được sự kiên định.',
    career: 'Kinh doanh, bán hàng, quan hệ công chúng, dịch vụ, khởi nghiệp, quản lý đội nhóm.',
    advice: 'Hãy chọn một mục tiêu và theo đuổi đến cùng, đừng để sự linh hoạt biến thành thiếu kiên định.',
  },
  11: {
    title: 'Người dẫn đường tâm linh',
    keywords: ['Trực giác', 'Tâm linh', 'Truyền cảm hứng', 'Nhạy cảm'],
    overview:
      'Số 11 là con số bậc thầy, mang năng lượng trực giác và tâm linh mạnh mẽ. Bạn nhạy cảm, có tầm nhìn và khả năng truyền cảm hứng cho người khác.',
    strengths: ['Trực giác cực kỳ nhạy bén', 'Có tầm nhìn, giàu lý tưởng', 'Khả năng truyền cảm hứng và chữa lành'],
    weaknesses: ['Dễ căng thẳng, lo âu', 'Đặt kỳ vọng quá cao vào bản thân', 'Hay mơ mộng, khó thực tế'],
    love: 'Số 11 yêu bằng cả tâm hồn và cần sự kết nối sâu sắc về tinh thần. Bạn hợp với người bình tĩnh, vững vàng, giúp bạn cân bằng cảm xúc.',
    career: 'Tư vấn, chữa lành, nghệ thuật, giáo dục, tâm lý, sáng tác, diễn thuyết.',
    advice: 'Hãy giữ đôi chân trên mặt đất, biến những ý tưởng lớn thành từng bước nhỏ cụ thể.',
  },
  22: {
    title: 'Người kiến tạo bậc thầy',
    keywords: ['Tầm nhìn', 'Thực tế', 'Lãnh đạo', 'Kiến tạo'],
    overview:
      'Số 22/4 là con số bậc thầy hiếm có, kết hợp tầm nhìn lớn của số 22 và sự thực tế của số 4. Bạn có khả năng biến những giấc mơ lớn thành hiện thực.',
    strengths: ['Tầm nhìn xa, tư duy chiến lược', 'Thực tế, làm việc có hệ thống', 'Khả năng lãnh đạo và tổ chức'],
    weaknesses: ['Chịu áp lực rất lớn từ kỳ vọng', 'Dễ trở nên cứng nhắc, thích kiểm soát', 'Hay quên chăm sóc cảm xúc'],
    love: 'Số 22/4 nghiêm túc và chung thủy trong tình yêu. Bạn hợp với người thấu hiểu hoài bão của mình và cùng nhau xây dựng tương lai.',
    career: 'Quản lý cấp cao, kiến trúc, kỹ thuật, khởi nghiệp, hoạch định chính sách, các dự án quy mô lớn.',
    advice: 'Hãy kiên nhẫn với bản thân, những công trình vĩ đại đều cần thời gian.',
  },
  33: {
    title: 'Người thầy của yêu thương',
    keywords: ['Yêu thương', 'Chữa lành', 'Cống hiến', 'Sáng tạo'],
    overview:
      'Số 33/6 là con số bậc thầy hiếm nhất, mang năng lượng yêu thương và cống hiến vô điều kiện. Bạn có khả năng chữa lành và nâng đỡ tinh thần người khác.',
    strengths: ['Lòng trắc ẩn sâu sắc', 'Khả năng chữa lành, nâng đỡ người khác', 'Sáng tạo và giàu cảm hứng'],
    weaknesses: ['Dễ hi sinh quá mức', 'Hay gánh cả cảm xúc của người khác', 'Đặt tiêu chuẩn quá cao cho bản thân'],
    love: 'Số 33/6 yêu thương vô điều kiện và rất bao dung. Bạn hợp với người biết trân trọng và đáp lại sự tận tâm của bạn.',
    career: 'Giáo dục, y tế, tâm lý, nghệ thuật, công tác xã hội, các nghề chữa lành.',
    advice: 'Hãy nhớ rằng bạn cũng xứng đáng được yêu thương và chăm sóc như cách bạn dành cho người khác.',
  },
};

// Số linh hồn (nguyên âm trong tên): điều bạn thật sự khao khát.
export const SOUL: Record<number, string> = {
  1: 'Khao khát được tự chủ, dẫn đầu và khẳng định bản thân.',
  2: 'Khao khát sự hòa hợp, được yêu thương và có người đồng hành.',
  3: 'Khao khát được thể hiện bản thân, sáng tạo và lan tỏa niềm vui.',
  4: 'Khao khát sự ổn định, an toàn và một cuộc sống có trật tự.',
  5: 'Khao khát tự do, trải nghiệm và những chuyến phiêu lưu mới.',
  6: 'Khao khát một mái ấm hạnh phúc, được chăm sóc người mình thương.',
  7: 'Khao khát hiểu biết sâu sắc và tìm ra ý nghĩa thật sự của cuộc sống.',
  8: 'Khao khát thành công, được công nhận và độc lập tài chính.',
  9: 'Khao khát được cống hiến và làm điều tốt đẹp cho mọi người.',
  11: 'Khao khát kết nối tâm linh và truyền cảm hứng cho người khác.',
  22: 'Khao khát xây dựng điều gì đó lớn lao, để lại dấu ấn lâu dài.',
  33: 'Khao khát yêu thương vô điều kiện và chữa lành cho người khác.',
};

// Số tính cách (phụ âm trong tên): ấn tượng bạn để lại trong mắt người khác.
export const PERSONALITY: Record<number, string> = {
  1: 'Người khác thấy bạn tự tin, mạnh mẽ và có khí chất thủ lĩnh.',
  2: 'Bạn tạo cảm giác hiền hòa, dễ gần và đáng tin cậy.',
  3: 'Bạn trông vui vẻ, hoạt ngôn và thường là tâm điểm của cuộc trò chuyện.',
  4: 'Bạn để lại ấn tượng chững chạc, nghiêm túc và chỉn chu.',
  5: 'Bạn trông năng động, cuốn hút và luôn tràn đầy năng lượng.',
  6: 'Bạn toát lên vẻ ấm áp, chu đáo, khiến người khác muốn tâm sự.',
  7: 'Bạn có vẻ bí ẩn, trầm tĩnh và hơi khó đoán.',
  8: 'Bạn trông bản lĩnh, thành đạt và có sức ảnh hưởng.',
  9: 'Bạn toát lên sự bao dung, rộng lượng và từng trải.',
  11: 'Bạn có sức hút đặc biệt, tinh tế và đầy cảm hứng.',
  22: 'Bạn tạo cảm giác vững vàng, đáng tin như một người dẫn dắt.',
  33: 'Bạn mang lại cảm giác bình yên, được che chở cho người đối diện.',
};

// Số sứ mệnh (toàn bộ tên): tài năng và con đường bạn sinh ra để theo đuổi.
export const EXPRESSION: Record<number, string> = {
  1: 'Tài năng lãnh đạo, tiên phong mở lối cho những điều mới.',
  2: 'Tài năng kết nối, hợp tác và hòa giải.',
  3: 'Tài năng giao tiếp, sáng tạo và truyền cảm hứng bằng lời nói.',
  4: 'Tài năng tổ chức, xây dựng hệ thống và biến kế hoạch thành hiện thực.',
  5: 'Tài năng thích nghi, thuyết phục và lan tỏa sự đổi mới.',
  6: 'Tài năng chăm sóc, nuôi dưỡng và làm đẹp cho cuộc sống.',
  7: 'Tài năng phân tích, nghiên cứu và khám phá chân lý.',
  8: 'Tài năng quản lý, kinh doanh và tạo ra giá trị vật chất.',
  9: 'Tài năng phụng sự, dẫn dắt cộng đồng bằng lòng nhân ái.',
  11: 'Sứ mệnh truyền cảm hứng và soi đường cho người khác.',
  22: 'Sứ mệnh kiến tạo những công trình mang lại lợi ích lâu dài.',
  33: 'Sứ mệnh nâng đỡ, chữa lành và lan tỏa yêu thương.',
};

// Số ngày sinh: năng khiếu tự nhiên.
export const DAY_NUMBER: Record<number, string> = {
  1: 'Năng khiếu tự lập, dám nghĩ dám làm.',
  2: 'Năng khiếu thấu cảm và làm việc nhóm.',
  3: 'Năng khiếu ăn nói, hài hước và sáng tạo.',
  4: 'Năng khiếu tổ chức, làm việc tỉ mỉ.',
  5: 'Năng khiếu giao tiếp và thích nghi nhanh.',
  6: 'Năng khiếu chăm sóc và cảm thụ cái đẹp.',
  7: 'Năng khiếu phân tích và tự học.',
  8: 'Năng khiếu quản lý và nhạy bén về tiền bạc.',
  9: 'Năng khiếu truyền cảm hứng và giúp đỡ người khác.',
  11: 'Năng khiếu trực giác, nhìn thấu tâm tư người khác.',
  22: 'Năng khiếu biến ý tưởng lớn thành kế hoạch thực tế.',
};

export const PERSONAL_YEAR: Record<number, string> = {
  1: 'Năm của khởi đầu mới: thích hợp bắt đầu dự án, mối quan hệ hay thói quen mới.',
  2: 'Năm của kết nối và kiên nhẫn: tập trung vun đắp các mối quan hệ, đừng vội vàng.',
  3: 'Năm của sáng tạo và thể hiện: mở rộng giao tiếp, thử sức với điều mình yêu thích.',
  4: 'Năm của xây nền móng: làm việc chăm chỉ, sắp xếp lại tài chính và kế hoạch.',
  5: 'Năm của thay đổi: nhiều cơ hội và chuyến đi mới, hãy linh hoạt đón nhận.',
  6: 'Năm của gia đình và trách nhiệm: dành thời gian cho người thân, chuyện tình cảm thăng hoa.',
  7: 'Năm của chiêm nghiệm: học hỏi, nghỉ ngơi và hiểu rõ bản thân hơn.',
  8: 'Năm của thành quả: sự nghiệp, tài chính có bước tiến nếu bạn đã chuẩn bị tốt.',
  9: 'Năm của khép lại: buông bỏ điều cũ, hoàn thành việc dở dang để chuẩn bị chu kỳ mới.',
};

export const MISSING: Record<number, string> = {
  1: 'Đôi khi khó diễn đạt cảm xúc và suy nghĩ của bản thân.',
  2: 'Cần rèn luyện trực giác và sự nhạy cảm với người khác.',
  3: 'Nên luyện thêm trí nhớ và khả năng tư duy logic.',
  4: 'Cần rèn tính ngăn nắp, kỷ luật trong công việc.',
  5: 'Hãy chủ động hơn và tin vào cảm xúc của mình.',
  6: 'Cần học cách sáng tạo và quan tâm đến gia đình nhiều hơn.',
  7: 'Hay phải học bài học qua mất mát, nên lắng nghe lời khuyên.',
  8: 'Cần chú ý hơn đến chi tiết và cách quản lý tiền bạc.',
  9: 'Nên nuôi dưỡng lý tưởng sống và lòng bao dung.',
};

// Mũi tên trên biểu đồ ngày sinh: [tên, ý nghĩa] khi đủ cả 3 số và khi trống cả 3 số.
export const ARROWS: Record<string, { full: [string, string]; empty: [string, string] }> = {
  '1-2-3': {
    full: ['Mũi tên Kế hoạch', 'Bạn có khả năng sắp xếp, lên kế hoạch rõ ràng trước khi hành động.'],
    empty: ['Mũi tên Thiếu kế hoạch', 'Bạn hay làm theo cảm hứng, nên tập lên kế hoạch trước khi bắt đầu.'],
  },
  '4-5-6': {
    full: ['Mũi tên Ý chí', 'Bạn có ý chí mạnh mẽ, đã quyết là làm đến cùng.'],
    empty: ['Mũi tên Uất giận', 'Dễ dồn nén thất vọng trong lòng, hãy chia sẻ nhiều hơn với người tin cậy.'],
  },
  '7-8-9': {
    full: ['Mũi tên Hoạt động', 'Bạn năng động, thích hành động hơn ngồi một chỗ suy nghĩ.'],
    empty: ['Mũi tên Thụ động', 'Đôi khi thiếu động lực, cần một mục tiêu rõ ràng để bứt phá.'],
  },
  '1-4-7': {
    full: ['Mũi tên Thực tế', 'Bạn khéo tay, thực tế và giỏi làm những việc cụ thể.'],
    empty: ['Mũi tên Thiếu trật tự', 'Bạn giỏi lý thuyết hơn thực hành, nên rèn thêm sự ngăn nắp.'],
  },
  '2-5-8': {
    full: ['Mũi tên Cân bằng cảm xúc', 'Bạn biết kiểm soát cảm xúc, bình tĩnh trước sóng gió.'],
    empty: ['Mũi tên Nhạy cảm', 'Bạn rất dễ xúc động và tổn thương, cần học cách tự cân bằng.'],
  },
  '3-6-9': {
    full: ['Mũi tên Trí tuệ', 'Bạn có trí nhớ tốt và đầu óc sắc bén.'],
    empty: ['Mũi tên Trí nhớ ngắn hạn', 'Dễ quên chi tiết, nên ghi chép và rèn luyện trí nhớ thường xuyên.'],
  },
  '1-5-9': {
    full: ['Mũi tên Quyết tâm', 'Bạn kiên trì theo đuổi mục tiêu, khó ai cản được.'],
    empty: ['Mũi tên Trì hoãn', 'Hay để việc đến phút chót, hãy chia nhỏ mục tiêu để bắt đầu sớm hơn.'],
  },
  '3-5-7': {
    full: ['Mũi tên Nhạy bén', 'Bạn có trực giác tốt, thấu hiểu người khác nhanh chóng.'],
    empty: ['Mũi tên Hoài nghi', 'Khó tin tưởng người khác, hãy cởi mở hơn với những điều mới.'],
  },
};
