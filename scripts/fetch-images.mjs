// image.source_url → 가로 640px webp → public/images/{id}.webp
// 사용: node scripts/fetch-images.mjs [--sample] [--data {경로}] [--only {id}] [--force]
//       node scripts/fetch-images.mjs --prune [--dry-run]   (sites.json 에 없는 id 의 이미지 삭제)
import { existsSync } from 'node:fs';
import { mkdir, readdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { ROOT, loadData, resolveDataPath } from './lib/data.mjs';
import { validateSites } from './lib/validate.mjs';

const IMAGES = path.join(ROOT, 'public', 'images');
const WIDTH = 640;
const TIMEOUT_MS = 15_000;
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_PIXELS = 50_000_000; // 압축 폭탄 방지
const USER_AGENT = 'good-oss-bot';
const INPUT_FORMATS = ['jpeg', 'png', 'webp', 'gif', 'avif', 'heif', 'tiff', 'svg'];

class Skip extends Error {}

function argValue(argv, name) {
  const i = argv.indexOf(name);
  if (i === -1) return null;
  const v = argv[i + 1];
  if (!v || v.startsWith('--')) throw new Error(`${name} 뒤에 값 필요`);
  return v;
}

async function download(url) {
  let res;
  try {
    res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'image/*' },
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') throw new Skip(`시간 초과 (${TIMEOUT_MS / 1000}초)`);
    const code = e.cause?.code || '';
    if (code.includes('TIMEOUT')) throw new Skip(`시간 초과 (${code})`);
    throw new Skip(`요청 실패: ${code || e.message}`);
  }
  if (!res.ok) throw new Skip(`HTTP ${res.status}`);
  if (new URL(res.url).protocol !== 'https:') throw new Skip(`https 아닌 주소로 이동됨: ${res.url}`);

  const type = (res.headers.get('content-type') || '').toLowerCase();
  if (!type.startsWith('image/')) {
    await res.body?.cancel();
    throw new Skip(`이미지 아님 (content-type: ${type || '없음'})`);
  }
  const len = Number(res.headers.get('content-length'));
  if (len > MAX_BYTES) {
    await res.body?.cancel();
    throw new Skip(`5MB 초과 (${(len / 1048576).toFixed(1)}MB)`);
  }

  // content-length 가 없거나 틀릴 수 있어 받으면서도 잼
  const chunks = [];
  let size = 0;
  try {
    for await (const chunk of res.body) {
      size += chunk.length;
      if (size > MAX_BYTES) throw new Skip('5MB 초과 (받는 중 확인)');
      chunks.push(chunk);
    }
  } catch (e) {
    if (e instanceof Skip) throw e;
    if (e.name === 'TimeoutError' || e.name === 'AbortError') throw new Skip(`시간 초과 (${TIMEOUT_MS / 1000}초)`);
    throw new Skip(`받는 중 실패: ${e.message}`);
  }
  return Buffer.concat(chunks);
}

async function toWebp(buf, outFile) {
  let meta;
  try {
    meta = await sharp(buf, { limitInputPixels: MAX_PIXELS }).metadata();
  } catch (e) {
    throw new Skip(`이미지 해석 실패: ${e.message}`);
  }
  if (!INPUT_FORMATS.includes(meta.format)) throw new Skip(`지원 안 하는 형식: ${meta.format}`);

  const tmp = `${outFile}.tmp`;
  try {
    const info = await sharp(buf, { limitInputPixels: MAX_PIXELS, autoOrient: true })
      .resize({ width: WIDTH, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(tmp);
    await rename(tmp, outFile);
    return { meta, info };
  } catch (e) {
    await rm(tmp, { force: true });
    throw new Skip(`변환 실패: ${e.message}`);
  }
}

async function prune(sites, dryRun) {
  const ids = new Set(sites.map((s) => s.id));
  if (!existsSync(IMAGES)) return console.log('public/images 없음 — 지울 것 없음');
  const removed = [];
  for (const name of await readdir(IMAGES)) {
    if (!name.endsWith('.webp')) continue;
    const id = name.slice(0, -'.webp'.length);
    if (ids.has(id)) continue;
    if (!dryRun) await rm(path.join(IMAGES, name));
    removed.push(name);
  }
  const verb = dryRun ? '지울 대상 (dry-run)' : '삭제';
  console.log(removed.length ? `${verb}: ${removed.join(', ')}` : '지울 이미지 없음');
}

async function main() {
  const argv = process.argv.slice(2);
  const file = resolveDataPath(argv);
  const data = await loadData(file);

  const { errors } = validateSites(data);
  if (errors.length) {
    for (const e of errors) console.error(`  오류  ${e}`);
    throw new Error(`데이터 검사 오류 ${errors.length}건 — npm run build 로 확인`);
  }
  const sites = data.sites;

  if (argv.includes('--prune')) {
    // 지우는 일이라 실제 수록 데이터(sites.json) 기준으로만 함
    if (argv.includes('--sample') || argv.includes('--data')) {
      throw new Error('--prune 은 data/sites.json 기준으로만 실행함 (--sample·--data 와 같이 못 씀)');
    }
    return prune(sites, argv.includes('--dry-run'));
  }

  const only = argValue(argv, '--only');
  const force = argv.includes('--force');
  let targets = sites;
  if (only) {
    targets = sites.filter((s) => s.id === only);
    if (!targets.length) throw new Error(`--only ${only}: 그런 id 없음`);
  }

  await mkdir(IMAGES, { recursive: true });
  const count = { ok: 0, exist: 0, skip: 0, none: 0 };

  for (const s of targets) {
    const url = s.image?.source_url;
    if (!url || s.image?.type === 'none') {
      count.none++;
      if (only) console.log(`${s.id}: source_url 없음 — 받을 것 없음`);
      continue;
    }
    const out = path.join(IMAGES, `${s.id}.webp`);
    if (existsSync(out) && !force) {
      count.exist++;
      console.log(`${s.id}: 이미 있음 — 건너뜀 (--force 로 다시 받음)`);
      continue;
    }
    try {
      const buf = await download(url);
      const { meta, info } = await toWebp(buf, out);
      count.ok++;
      console.log(
        `${s.id}: 저장 ${meta.format} ${meta.width}x${meta.height} → webp ${info.width}x${info.height}, ` +
          `${(info.size / 1024).toFixed(0)}KB`,
      );
    } catch (e) {
      if (!(e instanceof Skip)) throw e;
      count.skip++;
      console.warn(`${s.id}: 건너뜀 — ${e.message} (${url})`);
    }
  }

  console.log(`끝: 저장 ${count.ok}, 이미 있음 ${count.exist}, 건너뜀 ${count.skip}, 주소 없음 ${count.none}`);
}

main().catch((e) => {
  console.error(`images 실패: ${e.message}`);
  process.exit(1);
});
