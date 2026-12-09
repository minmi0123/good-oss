// sites.json → 검사 → src/render.mjs 로 HTML → dist/
// 사용: node scripts/build.mjs [--sample] [--data {경로}]
import { existsSync, statSync } from 'node:fs';
import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadData, resolveDataPath } from './lib/data.mjs';
import { sortSites, validateSites } from './lib/validate.mjs';

const SRC = path.join(ROOT, 'src');
const PUBLIC = path.join(ROOT, 'public');
const DIST = path.join(ROOT, 'dist');
const ICON_RE = /\.(svg|ico|png|webp|jpg|jpeg|gif|webmanifest)$/i;

function fail(msg) {
  console.error(`build 실패: ${msg}`);
  process.exit(1);
}

async function main() {
  const argv = process.argv.slice(2);
  const file = resolveDataPath(argv);
  const data = await loadData(file);
  console.log(`데이터: ${path.relative(ROOT, file) || file}`);

  // 1. 검사
  const { errors, warnings } = validateSites(data);
  for (const w of warnings) console.warn(`  경고  ${w}`);
  if (errors.length) {
    for (const e of errors) console.error(`  오류  ${e}`);
    fail(`검사 오류 ${errors.length}건`);
  }
  const sites = sortSites(data.sites);
  console.log(`검사 통과: ${sites.length}건${warnings.length ? `, 경고 ${warnings.length}건` : ''}`);

  // 2. render
  const renderFile = path.join(SRC, 'render.mjs');
  if (!existsSync(renderFile)) fail('src/render.mjs 없음');
  const { renderPage } = await import(pathToFileURL(renderFile).href);
  if (typeof renderPage !== 'function') fail('src/render.mjs 에 renderPage 함수 export 없음');

  const imagesDir = path.join(PUBLIC, 'images');
  const hasImage = (id) => {
    const f = path.join(imagesDir, `${id}.webp`);
    return existsSync(f) && statSync(f).isFile();
  };
  const html = renderPage({ sites, hasImage, builtAt: new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10) });
  if (typeof html !== 'string' || !html.trim()) fail('renderPage 결과가 빈 문자열');

  // 3. dist 비우고 다시 만듦
  await rm(DIST, { recursive: true, force: true });
  await mkdir(DIST, { recursive: true });
  await writeFile(path.join(DIST, 'index.html'), html, 'utf8');

  const copied = ['index.html'];
  for (const name of ['style.css', 'app.js']) {
    const f = path.join(SRC, name);
    if (!existsSync(f)) fail(`src/${name} 없음`);
    await cp(f, path.join(DIST, name));
    copied.push(name);
  }
  for (const name of await readdir(SRC)) {
    if (ICON_RE.test(name)) {
      await cp(path.join(SRC, name), path.join(DIST, name));
      copied.push(name);
    }
  }
  if (existsSync(PUBLIC)) {
    await cp(PUBLIC, DIST, {
      recursive: true,
      filter: (p) => path.basename(p) !== '.gitkeep',
    });
    copied.push('public/*');
  }

  const imgCount = sites.filter((s) => hasImage(s.id)).length;
  console.log(`dist/ 생성: ${copied.join(', ')}`);
  console.log(`대표 이미지 있음 ${imgCount} / ${sites.length}`);
}

main().catch((e) => fail(e.message));
