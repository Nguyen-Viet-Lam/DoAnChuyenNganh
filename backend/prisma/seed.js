const bcrypt = require('bcrypt');
const prisma = require('../src/prismaClient');
const { runQaForChapter } = require('../src/services/qaService');

async function main() {
  const passwordHash = await bcrypt.hash('Demo1234', 10);
  const user = await prisma.user.upsert({
    where: { email: 'demo@novelverse.local' },
    update: { displayName: 'Dịch giả Demo', passwordHash, role: 'USER', isLocked: false },
    create: {
      email: 'demo@novelverse.local',
      displayName: 'Dịch giả Demo',
      passwordHash,
    },
  });

  await prisma.user.upsert({
    where: { email: 'admin@novelverse.local' },
    update: { displayName: 'Quản trị Demo', passwordHash, role: 'ADMIN', isLocked: false },
    create: {
      email: 'admin@novelverse.local',
      displayName: 'Quản trị Demo',
      passwordHash,
      role: 'ADMIN',
    },
  });

  const reviewer = await prisma.user.upsert({
    where: { email: 'reviewer@novelverse.local' },
    update: { displayName: 'Biên tập viên Demo', passwordHash, role: 'USER', isLocked: false },
    create: {
      email: 'reviewer@novelverse.local',
      displayName: 'Biên tập viên Demo',
      passwordHash,
    },
  });

  const genre = await prisma.genre.upsert({
    where: { slug: 'tien-hiep' },
    update: { name: 'Tiên hiệp' },
    create: { name: 'Tiên hiệp', slug: 'tien-hiep', description: 'Dữ liệu mẫu phục vụ kiểm thử.' },
  });

  let novel = await prisma.novel.findFirst({
    where: {
      uploaderId: user.id,
      title: { in: ['Đấu Phá Thương Khung - Bản mẫu', 'Huyền Môn Ký — Dự án demo'] },
    },
  });
  if (!novel) {
    novel = await prisma.novel.create({
      data: {
        title: 'Huyền Môn Ký — Dự án demo',
        originalTitle: '玄门纪',
        author: 'Nhóm NovelVerse',
        description: 'Truyện mẫu tự biên dùng để trình diễn quy trình dịch, biên tập, thuật ngữ và QA.',
        sourceLanguage: 'zh',
        targetLanguage: 'vi',
        status: 'DRAFT',
        uploaderId: user.id,
        genres: { create: { genreId: genre.id } },
      },
    });
  }

  await prisma.novel.update({
    where: { id: novel.id },
    data: {
      title: 'Huyền Môn Ký — Dự án demo',
      originalTitle: '玄门纪',
      author: 'Nhóm NovelVerse',
      description: 'Truyện mẫu tự biên dùng để trình diễn quy trình dịch, biên tập, thuật ngữ và QA.',
      visibility: 'TEAM',
      status: 'ONGOING',
    },
  });

  await prisma.projectMember.upsert({
    where: { novelId_userId: { novelId: novel.id, userId: reviewer.id } },
    update: { role: 'REVIEWER' },
    create: { novelId: novel.id, userId: reviewer.id, role: 'REVIEWER' },
  });

  const glossaryTerms = [
    ['林越', 'Lâm Việt', 'CHARACTER', 'Nhân vật chính'],
    ['苏璃', 'Tô Ly', 'CHARACTER', 'Đệ tử của Thanh Vân Môn'],
    ['青云门', 'Thanh Vân Môn', 'LOCATION', 'Tông môn trên núi'],
    ['听风镇', 'Thính Phong Trấn', 'LOCATION', 'Thị trấn dưới chân núi'],
    ['回风剑诀', 'Hồi Phong Kiếm Quyết', 'SKILL', 'Kiếm pháp nhập môn'],
    ['聚气境', 'Tụ Khí Cảnh', 'REALM', 'Cảnh giới tu luyện đầu tiên'],
  ];
  await prisma.glossaryTerm.deleteMany({ where: { novelId: novel.id, originalTerm: '萧炎' } });
  for (const [originalTerm, vietnameseTerm, category, notes] of glossaryTerms) {
    await prisma.glossaryTerm.upsert({
      where: { novelId_originalTerm: { novelId: novel.id, originalTerm } },
      update: { vietnameseTerm, category, notes },
      create: { novelId: novel.id, originalTerm, vietnameseTerm, category, notes },
    });
  }

  const demoChapters = [
    {
      number: 1, title: 'Lá thư dưới mưa', status: 'REVIEWED',
      segments: [
        ['听风镇下了一夜的雨，青石路上只剩灯笼的微光。', 'Thính Phong Trấn mưa suốt một đêm, trên đường đá xanh chỉ còn ánh đèn lồng leo lét.', 'COMPLETED'],
        ['林越在旧书铺门前停下，手里握着一封没有署名的信。', 'Lâm Việt dừng trước cửa tiệm sách cũ, trong tay nắm một lá thư không đề tên.', 'COMPLETED'],
        ['信上只有一句话：天亮之前，去青云门。', 'Trong thư chỉ có một câu: trước khi trời sáng, hãy đến Thanh Vân Môn.', 'COMPLETED'],
      ],
    },
    {
      number: 2, title: 'Con đường lên núi', status: 'PARTIAL',
      segments: [
        ['山路被雾遮住，林越只能听见远处的钟声。', 'Đường núi bị sương che phủ, Lâm Việt chỉ nghe thấy tiếng chuông từ xa.', 'COMPLETED'],
        ['石阶旁立着一块旧碑，上面刻着青云门三个字。', 'Bên bậc đá dựng một tấm bia cũ, trên đó khắc ba chữ Thanh Vân Môn.', 'COMPLETED'],
        ['他抬头时，一道剑光从云中掠过。', '', 'PENDING'],
      ],
    },
    {
      number: 3, title: 'Người giữ sơn môn', status: 'TRANSLATED',
      segments: [
        ['守门老人没有问他的名字，只看了那封信。', 'Lão nhân giữ cổng không hỏi tên chàng, chỉ nhìn lá thư.', 'COMPLETED'],
        ['老人说，门内不问来处，只问你为何执剑。', 'Ông lão nói, vào trong môn không hỏi xuất thân, chỉ hỏi vì sao ngươi cầm kiếm.', 'COMPLETED', true],
        ['林越沉默片刻，回答说他想知道父亲失踪的真相。', 'Lâm Việt im lặng một lúc rồi đáp rằng chàng muốn biết sự thật về việc cha mình mất tích.', 'COMPLETED'],
      ],
    },
    {
      number: 4, title: 'Khảo nghiệm đầu tiên', status: 'DRAFT',
      segments: [
        ['第一场考验不是比剑，而是在石室中静坐一夜。', '', 'PENDING'],
        ['墙上的阵纹会放大每个人心里的恐惧。', '', 'PENDING'],
        ['林越闭上眼睛，听见雨声再次响起。', '', 'PENDING'],
      ],
    },
    {
      number: 5, title: 'Vết kiếm trên vách đá', status: 'FAILED',
      segments: [
        ['清晨，苏璃带他来到后山的断崖。', 'Sáng sớm, Tô Ly dẫn chàng tới vách núi phía sau.', 'COMPLETED'],
        ['崖壁上留着一道百年前的剑痕。', '', 'FAILED', false, 'Mô phỏng lỗi kết nối Gemini để kiểm tra chức năng tiếp tục dịch.'],
        ['剑痕深处，隐约有金色文字闪动。', '', 'PENDING'],
      ],
    },
    {
      number: 6, title: 'Hồi Phong Kiếm Quyết', status: 'TRANSLATED',
      segments: [
        ['苏璃把回风剑诀放在桌上，让林越先读三遍。', 'Tô Ly đặt Hồi Phong Kiếm Quyết lên bàn, bảo Lâm Việt đọc ba lượt trước.', 'COMPLETED'],
        ['这套剑法不求快，而是借风改变剑势。', 'Kiếm pháp này không cầu nhanh, mà mượn gió để thay đổi thế kiếm.', 'COMPLETED'],
        ['林越练到黄昏，终于让落叶绕剑一周。', 'Lâm Việt luyện đến hoàng hôn, cuối cùng khiến lá rụng xoay quanh kiếm một vòng.', 'COMPLETED'],
      ],
    },
    {
      number: 7, title: 'Đêm trong Tàng Thư Các', status: 'PARTIAL',
      segments: [
        ['藏书阁第三层常年无人，木门上积着厚厚的灰。', 'Tầng ba Tàng Thư Các quanh năm không người, cửa gỗ phủ một lớp bụi dày.', 'COMPLETED'],
        ['林越在旧卷宗里找到了父亲的名字。', 'Lâm Việt tìm thấy tên cha mình trong những hồ sơ cũ.', 'COMPLETED'],
        ['卷宗最后一页却被人撕走了。', '', 'PENDING'],
      ],
    },
    {
      number: 8, title: 'Bước vào Tụ Khí Cảnh', status: 'TRANSLATED',
      segments: [
        ['月光照进竹屋时，林越第一次感到灵气在经脉中流动。', 'Khi ánh trăng chiếu vào nhà trúc, lần đầu Lâm Việt cảm nhận linh khí chảy trong kinh mạch.', 'COMPLETED'],
        ['他按照心法引导气息，直到丹田出现微弱的暖意。', 'Chàng dẫn khí theo tâm pháp, cho tới khi đan điền xuất hiện một luồng ấm áp yếu ớt.', 'COMPLETED'],
        ['天亮之前，他终于踏入聚气境。', 'Trước khi trời sáng, chàng cuối cùng đã bước vào Tụ Khí Cảnh.', 'COMPLETED'],
      ],
    },
  ];

  for (const item of demoChapters) {
    const originalContent = item.segments.map(([originalText]) => originalText).join('\n\n');
    const translatedContent = item.segments.every((segment) => segment[2] === 'COMPLETED')
      ? item.segments.map((segment) => segment[1]).join('\n\n')
      : null;
    const chapter = await prisma.chapter.upsert({
      where: { novelId_chapterNumber: { novelId: novel.id, chapterNumber: item.number } },
      update: {
        title: item.title,
        originalContent,
        translatedContent,
        status: item.status,
        wordCount: originalContent.length,
        translationStyle: 'xianxia',
      },
      create: {
        novelId: novel.id,
        chapterNumber: item.number,
        title: item.title,
        originalContent,
        translatedContent,
        status: item.status,
        wordCount: originalContent.length,
        translationStyle: 'xianxia',
      },
    });
    for (const [orderIndex, segment] of item.segments.entries()) {
      const [originalText, translatedText, status, needsReview = false, errorMessage = null] = segment;
      await prisma.chapterSegment.upsert({
        where: { chapterId_orderIndex: { chapterId: chapter.id, orderIndex } },
        update: { originalText, translatedText, status, needsReview, errorMessage },
        create: { chapterId: chapter.id, orderIndex, originalText, translatedText, status, needsReview, errorMessage },
      });
    }
    await runQaForChapter(chapter.id);
  }

  console.log('Seed completed: demo, reviewer, admin @novelverse.local / Demo1234');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
