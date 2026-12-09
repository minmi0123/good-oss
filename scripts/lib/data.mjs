import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export function dataPath(argv) {
  return path.join(ROOT, 'data', argv.includes('--sample') ? 'sites.sample.json' : 'sites.json');
}

// --data {경로} 가 있으면 그 파일 (검사 시험·임시 사본용), 없으면 --sample 여부로 정함
export function resolveDataPath(argv) {
  const i = argv.indexOf('--data');
  if (i !== -1) {
    const p = argv[i + 1];
    if (!p || p.startsWith('--')) throw new Error('--data 뒤에 파일 경로 필요');
    return path.resolve(p);
  }
  return dataPath(argv);
}

export async function loadData(file) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (e) {
    throw new Error(`데이터 파일 읽기 실패: ${file} (${e.code || e.message})`);
  }
  try {
    return JSON.parse(text.replace(/^﻿/, ''));
  } catch (e) {
    throw new Error(`JSON 파싱 실패: ${file} — ${e.message}`);
  }
}
