require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const prisma = require('../src/prismaClient');
const { buildDataset } = require('../src/utils/trainingDataset');

const writeFiles = process.argv.includes('--write');
const outputArg = process.argv.find((arg) => arg.startsWith('--output='));
const outputDir = path.resolve(outputArg ? outputArg.slice('--output='.length) : 'data/training');

async function main() {
  const segments = await prisma.chapterSegment.findMany({
    where: {
      chapter: { status: { in: ['REVIEWED', 'PUBLISHED'] } },
      status: 'COMPLETED',
      needsReview: false,
      translatedText: { not: null },
    },
    include: {
      chapter: {
        select: {
          novelId: true,
          status: true,
          translationStyle: true,
          novel: { select: { sourceLanguage: true, targetLanguage: true } },
        },
      },
      qaIssues: { select: { severity: true, ignored: true } },
    },
    orderBy: [{ chapterId: 'asc' }, { orderIndex: 'asc' }],
  });

  const dataset = buildDataset(segments);
  const counts = Object.fromEntries(Object.entries(dataset.splits).map(([name, samples]) => [name, samples.length]));
  console.log(JSON.stringify({
    status: dataset.status,
    minimumRequired: dataset.minimumRequired,
    eligibleSamples: dataset.total,
    splits: counts,
    mode: writeFiles ? 'write' : 'dry-run',
  }, null, 2));

  if (!writeFiles) return;
  fs.mkdirSync(outputDir, { recursive: true });
  for (const [name, samples] of Object.entries(dataset.splits)) {
    const contents = samples.map((sample) => JSON.stringify(sample)).join('\n');
    fs.writeFileSync(path.join(outputDir, `${name}.jsonl`), contents ? `${contents}\n` : '', 'utf8');
  }
  fs.writeFileSync(path.join(outputDir, 'report.json'), JSON.stringify({
    status: dataset.status,
    minimumRequired: dataset.minimumRequired,
    eligibleSamples: dataset.total,
    splits: counts,
  }, null, 2), 'utf8');
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
