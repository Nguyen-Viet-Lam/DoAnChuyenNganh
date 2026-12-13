require('dotenv').config();
const crypto = require('node:crypto');
const prisma = require('../src/prismaClient');

const DEMO_DISCLOSURE = 'Dữ liệu minh họa do nhóm tự viết để kiểm thử dịch thuật; không sao chép nội dung nguyên tác.';

function stableId(label) {
  const hex = crypto.createHash('sha256').update(`novelverse-demo:${label}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function chapter(novelKey, number, title, style, segments) {
  return {
    id: stableId(`${novelKey}:chapter:${number}`),
    chapterNumber: number,
    title,
    translationStyle: style,
    segments: segments.map(([originalText, translatedText], index) => ({
      id: stableId(`${novelKey}:chapter:${number}:segment:${index}`),
      originalText,
      translatedText,
    })),
  };
}

const DEMO_GENRES = [
  { name: 'Tiên hiệp', slug: 'tien-hiep' },
  { name: 'Huyền huyễn', slug: 'huyen-huyen' },
  { name: 'Kiếm hiệp', slug: 'kiem-hiep' },
  { name: 'Kỳ ảo', slug: 'ky-ao' },
  { name: 'Phiêu lưu', slug: 'phieu-luu' },
];

const DEMO_LIBRARY = [
  {
    key: 'dau-pha-thuong-khung-demo',
    id: stableId('novel:dau-pha-thuong-khung-demo'),
    title: 'Đấu Phá Thương Khung — bản mẫu dịch',
    originalTitle: '斗破苍穹（技术演示）',
    author: 'Thiên Tằm Thổ Đậu — metadata tham khảo',
    description: `Bản mẫu kỹ thuật để trình diễn quy trình dịch, biên tập, QA và xuất bản. ${DEMO_DISCLOSURE}`,
    coverUrl: '/demo-covers/dau-pha-demo.svg',
    sourceLanguage: 'zh',
    genres: ['huyen-huyen', 'tien-hiep'],
    glossary: [
      ['训练场', 'sân luyện tập', 'LOCATION'],
      ['斗气', 'đấu khí', 'REALM'],
    ],
    chapters: [
      chapter('dau-pha-thuong-khung-demo', 1, 'Bản mẫu: Lời hẹn ở sân luyện tập', 'xianxia', [
        ['这是用于系统演示的原创测试文本，与任何已出版章节无关。少年在空旷的训练场上收起木剑，决定重新检查自己的修炼计划。', 'Đây là văn bản thử nghiệm nguyên bản dùng cho hệ thống, không liên quan đến bất kỳ chương đã xuất bản nào. Thiếu niên cất kiếm gỗ giữa sân luyện tập vắng lặng và quyết định xem lại kế hoạch tu luyện.'],
        ['夜风穿过石墙，他没有追逐虚幻的捷径，只把明天要完成的每一步认真写在纸上。', 'Gió đêm lướt qua tường đá. Cậu không chạy theo con đường tắt hư ảo, chỉ nghiêm túc ghi lại từng việc phải hoàn thành vào ngày mai.'],
      ]),
      chapter('dau-pha-thuong-khung-demo', 2, 'Bản mẫu: Ngọn lửa trong lò đá', 'xianxia', [
        ['清晨，旧石炉里升起稳定的火焰。负责看守的老人提醒大家，真正的力量来自耐心，而不是一次冒险的爆发。', 'Sáng sớm, ngọn lửa ổn định bốc lên trong lò đá cũ. Ông lão trông lò nhắc mọi người rằng sức mạnh thật sự đến từ sự kiên nhẫn, không phải một lần bùng nổ liều lĩnh.'],
        ['少年调整呼吸，让斗气缓慢流过经脉，并在每次失败后记录原因。', 'Thiếu niên điều hòa hơi thở, để đấu khí chậm rãi chảy qua kinh mạch và ghi lại nguyên nhân sau mỗi lần thất bại.'],
      ]),
      chapter('dau-pha-thuong-khung-demo', 3, 'Bản mẫu: Cuộc thử sức công bằng', 'natural', [
        ['广场上的比试只使用木制武器，裁判反复说明规则，任何人都不能伤害已经认输的对手。', 'Cuộc tỷ thí trên quảng trường chỉ sử dụng vũ khí gỗ. Trọng tài liên tục nhắc lại luật lệ: không ai được làm bị thương đối thủ đã nhận thua.'],
        ['比赛结束后，两名年轻人互相行礼，并约定下次用更成熟的技巧再次切磋。', 'Sau khi trận đấu kết thúc, hai người trẻ tuổi hành lễ với nhau và hẹn lần sau sẽ tiếp tục so tài bằng kỹ thuật chín chắn hơn.'],
      ]),
    ],
  },
  {
    key: 'kiem-lai-demo',
    id: stableId('novel:kiem-lai-demo'),
    title: 'Kiếm Lai — bản mẫu dịch',
    originalTitle: '剑来（技术演示）',
    author: 'Phong Hỏa Hí Chư Hầu — metadata tham khảo',
    description: `Bản mẫu giao diện và dữ liệu cho luồng dịch kiếm hiệp. ${DEMO_DISCLOSURE}`,
    coverUrl: '/demo-covers/kiem-lai-demo.svg',
    sourceLanguage: 'zh',
    genres: ['kiem-hiep', 'tien-hiep'],
    glossary: [
      ['剑匣', 'hộp kiếm', 'ITEM'],
      ['渡口', 'bến đò', 'LOCATION'],
    ],
    chapters: [
      chapter('kiem-lai-demo', 1, 'Bản mẫu: Người khách bên bến đò', 'wuxia', [
        ['本章是为软件测试创作的独立文本，并非原著内容。细雨落在渡口，一个背着剑匣的旅人安静地等待最后一班船。', 'Chương này là văn bản độc lập được sáng tác để kiểm thử phần mềm, không phải nội dung nguyên tác. Mưa bụi rơi trên bến đò, một lữ khách đeo hộp kiếm lặng lẽ chờ chuyến thuyền cuối.'],
        ['船夫问他为何远行，他只说要把一封迟到多年的信送回山中。', 'Người lái đò hỏi vì sao phải đi xa. Anh chỉ đáp rằng mình cần đưa một lá thư đã muộn nhiều năm trở về núi.'],
      ]),
      chapter('kiem-lai-demo', 2, 'Bản mẫu: Quán trà không tên', 'ancient', [
        ['山路旁的小茶馆没有招牌，老板却记得每一位客人喜欢的茶叶和座位。', 'Quán trà nhỏ bên đường núi không có biển hiệu, nhưng chủ quán vẫn nhớ loại trà và chỗ ngồi yêu thích của từng vị khách.'],
        ['旅人放下剑匣，先替门外淋雨的孩子买了一碗热汤，然后才打听前方的道路。', 'Lữ khách đặt hộp kiếm xuống, mua một bát canh nóng cho đứa trẻ đang dầm mưa ngoài cửa rồi mới hỏi thăm con đường phía trước.'],
      ]),
      chapter('kiem-lai-demo', 3, 'Bản mẫu: Một kiếm chưa rút', 'wuxia', [
        ['对手在石桥中央拦路，旅人没有拔剑，只用一句话指出双方误会的来源。', 'Đối thủ chặn giữa cầu đá. Lữ khách không rút kiếm, chỉ dùng một câu nói để chỉ ra nguồn gốc hiểu lầm giữa đôi bên.'],
        ['晨雾散去时，桥上没有胜负，只有两个人并肩走向同一座村庄。', 'Khi sương sớm tan đi, trên cầu không có thắng bại, chỉ có hai người sóng vai tiến về cùng một ngôi làng.'],
      ]),
    ],
  },
  {
    key: 'van-thanh-ky',
    id: stableId('novel:van-thanh-ky'),
    title: 'Vân Thành Ký',
    originalTitle: '云城记',
    author: 'NovelVerse Demo Studio',
    description: `Truyện nguyên bản ngắn dùng để thử nhiều trạng thái dịch và glossary. ${DEMO_DISCLOSURE}`,
    coverUrl: '/demo-covers/van-thanh-ky.svg',
    sourceLanguage: 'zh',
    genres: ['ky-ao', 'phieu-luu'],
    glossary: [
      ['云舟', 'vân thuyền', 'ITEM'],
      ['钟楼', 'tháp chuông', 'LOCATION'],
    ],
    chapters: [
      chapter('van-thanh-ky', 1, 'Chiếc vé lên Vân Thành', 'modern', [
        ['林夏在旧书里发现一张银色船票，票面写着今晚十二点前往云城。', 'Lâm Hạ tìm thấy một tấm vé bạc trong cuốn sách cũ. Trên vé ghi chuyến đi đến Vân Thành vào đúng nửa đêm nay.'],
        ['她来到废弃车站，发现站台上停着一艘没有轮子的云舟。', 'Cô đến nhà ga bỏ hoang và phát hiện trên sân ga đang đậu một chiếc vân thuyền không hề có bánh xe.'],
      ]),
      chapter('van-thanh-ky', 2, 'Tiếng chuông thứ mười ba', 'natural', [
        ['云城的钟楼每天只响十二次，可那天夜里，林夏清楚地听见了第十三声。', 'Tháp chuông Vân Thành mỗi ngày chỉ ngân mười hai tiếng, nhưng đêm ấy Lâm Hạ nghe rõ tiếng chuông thứ mười ba.'],
        ['声音停止后，整条街的灯同时亮起，窗边出现了等待已久的人们。', 'Khi âm thanh dừng lại, đèn trên cả con phố đồng loạt sáng lên, bên cửa sổ xuất hiện những người đã chờ đợi từ lâu.'],
      ]),
    ],
  },
  {
    key: 'last-lighthouse',
    id: stableId('novel:last-lighthouse'),
    title: 'Ngọn Hải Đăng Cuối Cùng',
    originalTitle: 'The Last Lighthouse',
    author: 'NovelVerse Demo Studio',
    description: `Mẫu dịch Anh–Việt nguyên bản cho chế độ modern/natural. ${DEMO_DISCLOSURE}`,
    coverUrl: '/demo-covers/last-lighthouse.svg',
    sourceLanguage: 'en',
    genres: ['ky-ao', 'phieu-luu'],
    glossary: [
      ['North Shoal', 'Bãi Cạn Phương Bắc', 'LOCATION'],
      ['signal lens', 'thấu kính tín hiệu', 'ITEM'],
    ],
    chapters: [
      chapter('last-lighthouse', 1, 'Ca trực trong bão', 'natural', [
        ['This is an original demonstration text. Mara checked the signal lens twice before the storm covered North Shoal in a wall of rain.', 'Đây là văn bản minh họa nguyên bản. Mara kiểm tra thấu kính tín hiệu hai lần trước khi cơn bão phủ Bãi Cạn Phương Bắc bằng một bức tường mưa.'],
        ['The radio was silent, but a small blue light kept blinking beyond the harbor where no ship should have been.', 'Chiếc radio vẫn im lặng, nhưng một đốm sáng xanh cứ chớp lên ngoài bến cảng, nơi lẽ ra không thể có con tàu nào.'],
      ]),
      chapter('last-lighthouse', 2, 'Tín hiệu lúc bình minh', 'modern', [
        ['At dawn, Mara found a waterproof notebook tied to the lower rail with a red cord.', 'Lúc bình minh, Mara tìm thấy một cuốn sổ chống nước được buộc vào lan can dưới bằng sợi dây đỏ.'],
        ['The first page contained only a date, a map of the reef, and one instruction: keep the lighthouse awake.', 'Trang đầu chỉ có một ngày tháng, bản đồ rạn đá và một lời dặn: hãy giữ cho ngọn hải đăng luôn thức.'],
      ]),
    ],
  },
];

function countWords(text, sourceLanguage) {
  if (sourceLanguage === 'zh') return String(text).replace(/\s/g, '').length;
  return String(text).trim().split(/\s+/).filter(Boolean).length;
}

async function resolveUploader() {
  const configuredEmail = process.env.DEMO_UPLOADER_EMAIL?.trim().toLowerCase();
  const uploader = configuredEmail
    ? await prisma.user.findUnique({ where: { email: configuredEmail } })
    : await prisma.user.findFirst({ where: { isLocked: false }, orderBy: { createdAt: 'asc' } });

  if (!uploader) {
    throw new Error('Chưa có tài khoản để làm người đăng. Hãy đăng ký một user hoặc cấu hình DEMO_UPLOADER_EMAIL.');
  }
  if (uploader.isLocked) throw new Error('Tài khoản DEMO_UPLOADER_EMAIL đang bị khóa.');
  return uploader;
}

async function seedDemoLibrary() {
  const uploader = await resolveUploader();
  const genreIds = new Map();
  for (const genre of DEMO_GENRES) {
    const saved = await prisma.genre.upsert({
      where: { slug: genre.slug },
      update: { name: genre.name },
      create: genre,
    });
    genreIds.set(saved.slug, saved.id);
  }

  for (const novel of DEMO_LIBRARY) {
    await prisma.$transaction(async (tx) => {
      await tx.novel.upsert({
        where: { id: novel.id },
        update: {
          title: novel.title,
          originalTitle: novel.originalTitle,
          author: novel.author,
          description: novel.description,
          coverUrl: novel.coverUrl,
          sourceLanguage: novel.sourceLanguage,
          targetLanguage: 'vi',
          status: 'ONGOING',
          visibility: 'PUBLIC',
          uploaderId: uploader.id,
        },
        create: {
          id: novel.id,
          title: novel.title,
          originalTitle: novel.originalTitle,
          author: novel.author,
          description: novel.description,
          coverUrl: novel.coverUrl,
          sourceLanguage: novel.sourceLanguage,
          targetLanguage: 'vi',
          status: 'ONGOING',
          visibility: 'PUBLIC',
          uploaderId: uploader.id,
        },
      });

      await tx.novelGenre.deleteMany({ where: { novelId: novel.id } });
      await tx.novelGenre.createMany({
        data: novel.genres.map((slug) => ({ novelId: novel.id, genreId: genreIds.get(slug) })),
        skipDuplicates: true,
      });

      await tx.glossaryTerm.deleteMany({ where: { novelId: novel.id } });
      await tx.glossaryTerm.createMany({
        data: novel.glossary.map(([originalTerm, vietnameseTerm, category]) => ({
          novelId: novel.id,
          originalTerm,
          vietnameseTerm,
          category,
          notes: 'Thuật ngữ thuộc dữ liệu demo tự viết.',
        })),
      });

      for (const item of novel.chapters) {
        const originalContent = item.segments.map((segment) => segment.originalText).join('\n\n');
        const translatedContent = item.segments.map((segment) => segment.translatedText).join('\n\n');
        await tx.chapter.upsert({
          where: { id: item.id },
          update: {
            novelId: novel.id,
            chapterNumber: item.chapterNumber,
            title: item.title,
            originalContent,
            translatedContent,
            status: 'PUBLISHED',
            wordCount: countWords(originalContent, novel.sourceLanguage),
            translationStyle: item.translationStyle,
          },
          create: {
            id: item.id,
            novelId: novel.id,
            chapterNumber: item.chapterNumber,
            title: item.title,
            originalContent,
            translatedContent,
            status: 'PUBLISHED',
            wordCount: countWords(originalContent, novel.sourceLanguage),
            translationStyle: item.translationStyle,
          },
        });

        await tx.translationQaIssue.deleteMany({ where: { chapterId: item.id } });
        await tx.chapterSegment.deleteMany({ where: { chapterId: item.id } });
        await tx.chapterSegment.createMany({
          data: item.segments.map((segment, orderIndex) => ({
            id: segment.id,
            chapterId: item.id,
            orderIndex,
            originalText: segment.originalText,
            translatedText: segment.translatedText,
            status: 'COMPLETED',
            translationSource: 'DEMO_FIXTURE',
            needsReview: false,
          })),
        });
      }
    });
  }

  const chapterCount = DEMO_LIBRARY.reduce((total, novel) => total + novel.chapters.length, 0);
  const segmentCount = DEMO_LIBRARY.reduce(
    (total, novel) => total + novel.chapters.reduce((sum, item) => sum + item.segments.length, 0),
    0
  );
  return {
    uploader: uploader.displayName,
    novels: DEMO_LIBRARY.length,
    chapters: chapterCount,
    segments: segmentCount,
  };
}

if (require.main === module) {
  seedDemoLibrary()
    .then((result) => console.log(JSON.stringify({ status: 'ok', ...result }, null, 2)))
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}

module.exports = { DEMO_DISCLOSURE, DEMO_GENRES, DEMO_LIBRARY, seedDemoLibrary, stableId };
