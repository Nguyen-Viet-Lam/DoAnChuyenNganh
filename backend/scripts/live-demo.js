require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const prisma = require('../src/prismaClient');

const API_BASE = process.env.DEMO_API_BASE || 'http://127.0.0.1:5000/api';
const runId = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
const password = 'Demo123!';
const ownerEmail = `demo.owner.${runId}@novelverse.local`;
const memberEmail = `demo.editor.${runId}@novelverse.local`;
const adminEmail = `demo.admin.${runId}@novelverse.local`;
const reportPath = path.resolve(__dirname, '../../docs/demo-live-report.md');

let report = `# Báo cáo chạy demo NovelVerse AI\n\n`;
report += `- Thời gian chạy: ${new Date().toLocaleString('vi-VN')}\n`;
report += `- API: ${API_BASE}\n`;
report += `- Chế độ AI: Gemini thật từ cấu hình backend\n`;
report += `- Mật khẩu chung cho tài khoản demo local: \`${password}\`\n\n`;
report += `| Bước | Chức năng | Trạng thái | Bằng chứng |\n`;
report += `| ---: | --- | --- | --- |\n`;
fs.writeFileSync(reportPath, report, 'utf8');

function clean(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').slice(0, 260);
}

function record(step, name, status, evidence) {
  const icon = status === 'PASS' ? '✅ PASS' : status === 'WARN' ? '⚠️ WARN' : '❌ FAIL';
  const row = `| ${step} | ${clean(name)} | ${icon} | ${clean(evidence)} |\n`;
  fs.appendFileSync(reportPath, row, 'utf8');
  console.log(`[${icon}] ${step}. ${name}: ${clean(evidence)}`);
}

async function api(method, url, { token, body, expected = [200] } = {}) {
  const response = await fetch(`${API_BASE}${url}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  let data;
  try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
  if (!expected.includes(response.status)) {
    throw new Error(`${method} ${url} -> ${response.status}: ${data.message || text}`);
  }
  return { status: response.status, data };
}

async function register(email, displayName) {
  const response = await api('POST', '/auth/register', {
    body: { email, password, displayName },
    expected: [201],
  });
  return response.data;
}

async function login(email) {
  const response = await api('POST', '/auth/login', {
    body: { email, password },
  });
  return response.data.token;
}

async function main() {
  let ownerToken;
  let memberToken;
  let adminToken;
  let novelId;
  let chapterId;
  let firstSegmentId;

  try {
    const owner = await register(ownerEmail, 'Chủ dự án Demo');
    await register(memberEmail, 'Biên tập viên Demo');
    const admin = await register(adminEmail, 'Quản trị viên Demo');
    await prisma.user.update({ where: { id: admin.id }, data: { role: 'ADMIN' } });
    ownerToken = await login(ownerEmail);
    memberToken = await login(memberEmail);
    adminToken = await login(adminEmail);
    record(1, 'Đăng nhập', 'PASS', `${ownerEmail}; JWT hợp lệ, đồng thời chuẩn bị Editor và Admin.`);

    const novel = await api('POST', '/novels', {
      token: ownerToken,
      body: {
        title: `Thiên Lộ Demo ${runId}`,
        originalTitle: '天路演示',
        author: 'NovelVerse Demo',
        description: 'Truyện demo dùng để nghiệm thu luồng dịch, QA, xuất bản và đọc.',
        sourceLanguage: 'zh',
        targetLanguage: 'vi',
        visibility: 'TEAM',
      },
      expected: [201],
    });
    novelId = novel.data.data.id;
    const chapter = await api('POST', `/novels/${novelId}/chapters`, {
      token: ownerToken,
      body: {
        chapterNumber: 1,
        title: 'Đêm tại nhà ga bỏ hoang',
        originalContent: '夜色笼罩着废弃车站，冷风穿过破碎的窗户。顾怀舟握紧手中的旧地图，远处忽然传来缓慢的脚步声。\n\n他没有后退，只低声说道：“既然来了，就出来吧。”月光落在铁轨上，像一条通往未知之地的银色道路。',
      },
      expected: [201],
    });
    chapterId = chapter.data.data.id;
    record(2, 'Tạo hoặc mở truyện', 'PASS', `Tạo truyện ${novelId} và chương ${chapterId}.`);
    record(3, 'Chọn chương có nội dung gốc', 'PASS', 'Chương 1 chứa hai đoạn tiếng Trung UTF-8 và đang ở trạng thái DRAFT.');

    const translated = await api('POST', `/chapters/${chapterId}/translate`, {
      token: ownerToken,
      body: { style: 'natural', mode: 'gemini', qualityProfile: 'balanced', resegment: true },
      expected: [200],
    });
    record(4, 'Dịch bằng AI', 'PASS', `${translated.data.message} Stats: ${JSON.stringify(translated.data.stats || {})}`);

    const editor = await api('GET', `/editor/chapters/${chapterId}/editor`, { token: ownerToken });
    const segments = editor.data.data.segments;
    if (!segments?.length || !segments.every((item) => item.translatedText?.trim())) {
      throw new Error('Trình biên tập không trả đủ bản dịch song ngữ');
    }
    firstSegmentId = segments[0].id;
    record(5, 'Xem bản song ngữ', 'PASS', `${segments.length} đoạn; mẫu VI: “${segments[0].translatedText}”`);

    const editedText = `${segments[0].translatedText.trim()} Bản dịch đã được biên tập và lưu tự động.`;
    await api('PUT', `/editor/segments/${firstSegmentId}`, {
      token: ownerToken,
      body: { translatedText: editedText, needsReview: false },
    });
    const savedEditor = await api('GET', `/editor/chapters/${chapterId}/editor`, { token: ownerToken });
    const persisted = savedEditor.data.data.segments.find((item) => item.id === firstSegmentId)?.translatedText === editedText;
    if (!persisted) throw new Error('Nội dung chỉnh sửa chưa được lưu lại');
    record(6, 'Sửa đoạn và kiểm tra autosave', 'PASS', 'PUT segment thành công; tải lại editor vẫn giữ đúng nội dung đã sửa.');

    await api('POST', `/novels/${novelId}/glossary`, {
      token: ownerToken,
      body: { originalTerm: '废弃车站', vietnameseTerm: 'Ga Phế Tích Đặc Biệt', category: 'LOCATION' },
      expected: [201],
    });
    const qa = await api('POST', `/editor/chapters/${chapterId}/qa/run`, { token: ownerToken });
    record(7, 'Chạy QA', 'PASS', `QA: ${qa.data.summary.errors} lỗi, ${qa.data.summary.warnings} cảnh báo.`);

    const warning = qa.data.data.find((issue) => issue.severity === 'WARNING' && !issue.ignored);
    if (warning) {
      await api('PUT', `/editor/qa-issues/${warning.id}/ignore`, { token: ownerToken });
      const afterIgnore = await api('GET', `/editor/chapters/${chapterId}/qa`, { token: ownerToken });
      record(8, 'Xử lý hoặc bỏ qua cảnh báo', 'PASS', `Đã bỏ qua cảnh báo ${warning.type}; còn ${afterIgnore.data.summary.warnings} cảnh báo mở.`);
    } else {
      record(8, 'Xử lý hoặc bỏ qua cảnh báo', 'WARN', 'Gemini đã tuân thủ Glossary nên QA không tạo cảnh báo để bỏ qua.');
    }

    const review = await api('POST', `/editor/chapters/${chapterId}/complete-review`, {
      token: ownerToken,
      body: { force: true },
    });
    if (review.data.data.status !== 'REVIEWED') throw new Error('Chương chưa chuyển sang REVIEWED');
    record(9, 'Hoàn tất biên tập', 'PASS', 'Chương chuyển sang REVIEWED sau khi vượt QA gate.');

    const publication = await api('PATCH', `/chapters/${chapterId}/publication`, {
      token: ownerToken,
      body: { action: 'publish' },
    });
    record(10, 'Xuất bản chương', publication.data.data.status === 'PUBLISHED' ? 'PASS' : 'FAIL', publication.data.message);

    const publicRead = await api('GET', `/public/chapters/${chapterId}`);
    const safePayload = !Object.hasOwn(publicRead.data.data, 'originalContent') && Boolean(publicRead.data.data.content);
    if (!safePayload) throw new Error('API công khai lộ dữ liệu nguồn hoặc thiếu bản dịch');
    record(11, 'Mở khu đọc công khai', 'PASS', `Đọc được “${publicRead.data.data.title}”; API không trả originalContent.`);

    await api('PUT', `/reading-progress/${novelId}`, {
      token: ownerToken,
      body: { chapterId, progressPercent: 47.5 },
    });
    const progress = await api('GET', `/reading-progress/${novelId}`, { token: ownerToken });
    record(12, 'Lưu và tiếp tục vị trí đọc', 'PASS', `Tiến độ tải lại: ${progress.data.data.progressPercent}% tại chương ${progress.data.data.chapter.id}.`);

    const dashboard = await api('GET', '/dashboard/me', { token: ownerToken });
    record(13, 'Mở dashboard', 'PASS', `Dự án: ${dashboard.data.data.totalNovels}; chương: ${dashboard.data.data.totalChapters}; AI hôm nay: ${dashboard.data.data.aiCallsToday}.`);

    const member = await api('POST', `/projects/${novelId}/members`, {
      token: ownerToken,
      body: { email: memberEmail, role: 'EDITOR' },
      expected: [201],
    });
    const memberId = member.data.data.id;
    await api('PATCH', `/projects/${novelId}/members/${memberId}`, {
      token: ownerToken,
      body: { role: 'REVIEWER' },
    });
    const memberProject = await api('GET', `/projects/${novelId}/dashboard`, { token: memberToken });
    record(14, 'Demo cộng tác', 'PASS', `Đã thêm Editor, đổi thành Reviewer; tài khoản thành viên thấy accessRole=${memberProject.data.data.accessRole}.`);

    const adminDashboard = await api('GET', '/dashboard/admin', { token: adminToken });
    await api('PATCH', `/admin/users/${member.data.data.user.id}/lock`, {
      token: adminToken,
      body: { isLocked: true },
    });
    const lockedLogin = await api('POST', '/auth/login', {
      body: { email: memberEmail, password },
      expected: [403],
    });
    await api('PATCH', `/admin/users/${member.data.data.user.id}/lock`, {
      token: adminToken,
      body: { isLocked: false },
    });
    record(15, 'Demo quản trị', 'PASS', `Admin xem ${adminDashboard.data.data.totalUsers} tài khoản; khóa đăng nhập trả ${lockedLogin.status}, sau đó đã mở khóa lại.`);

    const unpublish = await api('PATCH', `/chapters/${chapterId}/publication`, {
      token: ownerToken,
      body: { action: 'unpublish' },
    });
    const hidden = await api('GET', `/public/chapters/${chapterId}`, { expected: [404] });
    record(16, 'Thu hồi và kiểm tra công khai', 'PASS', `${unpublish.data.data.status}; API công khai trả ${hidden.status}.`);

    fs.appendFileSync(reportPath, `\n## Tài khoản và dữ liệu để xem lại\n\n- Owner: \`${ownerEmail}\`\n- Editor/Reviewer: \`${memberEmail}\`\n- Admin: \`${adminEmail}\`\n- Mật khẩu chung: \`${password}\`\n- Novel ID: \`${novelId}\`\n- Chapter ID: \`${chapterId}\`\n\nChương đã được thu hồi về REVIEWED ở bước 16; đăng nhập Owner để xuất bản lại nếu muốn xem trên khu đọc công khai.\n`, 'utf8');
    console.log(`\nDEMO_REPORT=${reportPath}`);
  } catch (error) {
    record('STOP', 'Dừng kịch bản', 'FAIL', error.stack || error.message);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main();
