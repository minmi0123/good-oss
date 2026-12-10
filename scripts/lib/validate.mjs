// sites.json 검사. 규칙 정본 = data/SCHEMA.md
// validateSites(data) → { errors: string[], warnings: string[] }

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const GITHUB_ID_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

const KINDS = ['web', 'cli', 'library'];
const CATEGORIES = ['docs', 'util', 'video', 'dev', 'ai', 'learn', 'life'];
const IMAGE_TYPES = ['og', 'readme', 'none'];
const CHANNELS = ['show-gn', 'github-search', 'submission', 'other'];

const ITEM_KEYS = [
  'id', 'name', 'kind', 'summary', 'pros', 'cons', 'tags', 'links', 'author',
  'category', 'author_note', 'license', 'stack', 'login_required', 'added', 'image', 'review', 'source',
];
const SUB_KEYS = {
  links: ['site', 'repo', 'package'],
  author: ['github'],
  image: ['type', 'source_url', 'credit'],
  review: ['needed', 'reason'],
  source: ['channel', 'url'],
};

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.trim() !== '';
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function isHttpsUrl(v) {
  if (typeof v !== 'string') return false;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && u.hostname !== '';
  } catch {
    return false;
  }
}

function isRealDate(v) {
  if (typeof v !== 'string' || !DATE_RE.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function validateSites(data) {
  const errors = [];
  const warnings = [];

  if (!isObj(data) || !Array.isArray(data.sites)) {
    errors.push('최상위: { "sites": [ ... ] } 형식 아님');
    return { errors, warnings };
  }

  const seen = new Map();

  data.sites.forEach((s, i) => {
    const where = `sites[${i}]${s && typeof s.id === 'string' ? ` (id=${s.id})` : ''}`;
    const err = (key, msg) => errors.push(`${where} .${key}: ${msg}`);
    const warn = (key, msg) => warnings.push(`${where} .${key}: ${msg}`);

    if (!isObj(s)) {
      errors.push(`${where}: 객체 아님`);
      return;
    }

    // 키 누락·모르는 키
    for (const k of ITEM_KEYS) if (!has(s, k)) err(k, '필수 키 없음');
    for (const k of Object.keys(s)) if (!ITEM_KEYS.includes(k)) warn(k, 'SCHEMA.md 에 없는 키');
    for (const [parent, keys] of Object.entries(SUB_KEYS)) {
      if (!has(s, parent)) continue;
      if (!isObj(s[parent])) {
        err(parent, '객체여야 함');
        continue;
      }
      for (const k of keys) if (!has(s[parent], k)) err(`${parent}.${k}`, '필수 키 없음');
      for (const k of Object.keys(s[parent])) {
        if (!keys.includes(k)) warn(`${parent}.${k}`, 'SCHEMA.md 에 없는 키');
      }
    }

    // id
    if (has(s, 'id')) {
      if (typeof s.id !== 'string' || !ID_RE.test(s.id)) {
        err('id', `형식 틀림 (소문자·숫자·- 만, 앞뒤 - 불가): ${JSON.stringify(s.id)}`);
      } else if (seen.has(s.id)) {
        err('id', `중복 (sites[${seen.get(s.id)}] 와 같음)`);
      } else {
        seen.set(s.id, i);
      }
    }

    // 문자열 필수
    for (const k of ['name', 'summary']) {
      if (has(s, k) && !isStr(s[k])) err(k, '빈 값 아닌 문자열이어야 함');
    }
    // license = SPDX 문자열 또는 null(라이선스 없음 → 「소스 공개」)
    if (has(s, 'license') && s.license !== null && !isStr(s.license)) err('license', 'SPDX 문자열 또는 null(라이선스 없음)이어야 함');

    if (has(s, 'category') && !CATEGORIES.includes(s.category)) {
      err('category', `${JSON.stringify(s.category)} — ${CATEGORIES.join(' | ')} 중 하나여야 함`);
    }

    if (has(s, 'kind') && !KINDS.includes(s.kind)) {
      err('kind', `${JSON.stringify(s.kind)} — ${KINDS.join(' | ')} 중 하나여야 함`);
    }

    // 문자열 배열
    const arr = (k, min, max) => {
      if (!has(s, k)) return;
      const v = s[k];
      if (!Array.isArray(v)) return err(k, '배열이어야 함');
      if (v.length < min || v.length > max) err(k, `${min}~${max}개여야 함 (지금 ${v.length}개)`);
      v.forEach((x, j) => {
        if (!isStr(x)) err(`${k}[${j}]`, '빈 값 아닌 문자열이어야 함');
      });
    };
    arr('pros', 1, 3);
    arr('cons', 1, 3);
    arr('tags', 1, Infinity);
    arr('stack', 1, 3);

    // links
    if (isObj(s.links)) {
      const L = s.links;
      if (has(L, 'site') && L.site !== null && !isHttpsUrl(L.site)) err('links.site', 'https 주소 또는 null 이어야 함');
      if (has(L, 'repo')) {
        if (!isHttpsUrl(L.repo)) err('links.repo', 'https 주소여야 함');
        else if (new URL(L.repo).hostname !== 'github.com') err('links.repo', 'github.com 주소여야 함');
      }
      if (has(L, 'package') && L.package !== null && !isHttpsUrl(L.package)) {
        err('links.package', 'https 주소 또는 null 이어야 함');
      }
      if (s.kind === 'web' && has(L, 'site') && L.site === null) warn('links.site', 'kind=web 인데 site 없음');
    }

    // author
    if (isObj(s.author) && has(s.author, 'github')) {
      if (typeof s.author.github !== 'string' || !GITHUB_ID_RE.test(s.author.github)) {
        err('author.github', `GitHub 아이디 형식 아님: ${JSON.stringify(s.author.github)}`);
      }
    }
    if (has(s, 'author_note') && s.author_note !== null && !isStr(s.author_note)) {
      err('author_note', '문자열 또는 null 이어야 함');
    }

    // login_required
    if (has(s, 'login_required')) {
      const v = s.login_required;
      if (v !== null && typeof v !== 'boolean') err('login_required', 'true | false | null 이어야 함');
      else if ((s.kind === 'cli' || s.kind === 'library') && v !== null) {
        err('login_required', `kind=${s.kind} 는 null 이어야 함 (해당 없음)`);
      } else if (s.kind === 'web' && v === null) {
        warn('login_required', 'kind=web 인데 null — 로그인 조건 필터에서 빠짐');
      }
    }

    // added
    if (has(s, 'added') && !isRealDate(s.added)) {
      err('added', `YYYY-MM-DD 형식의 실제 날짜여야 함: ${JSON.stringify(s.added)}`);
    }

    // image
    if (isObj(s.image)) {
      const I = s.image;
      if (has(I, 'type') && !IMAGE_TYPES.includes(I.type)) {
        err('image.type', `${JSON.stringify(I.type)} — ${IMAGE_TYPES.join(' | ')} 중 하나여야 함`);
      }
      if (has(I, 'source_url') && I.source_url !== null && !isHttpsUrl(I.source_url)) {
        err('image.source_url', 'https 주소 또는 null 이어야 함');
      }
      if (I.type === 'none' && I.source_url != null) err('image.source_url', 'type=none 이면 null 이어야 함');
      if (has(I, 'credit') && I.credit !== null && !isStr(I.credit)) err('image.credit', '문자열 또는 null 이어야 함');
      if (I.type !== 'none' && I.source_url && !isStr(I.credit)) warn('image.credit', '이미지 주소가 있는데 표기 문구 없음');
    }

    // review
    if (isObj(s.review)) {
      const R = s.review;
      if (has(R, 'needed') && typeof R.needed !== 'boolean') err('review.needed', 'true | false 여야 함');
      if (R.needed === true && !isStr(R.reason)) err('review.reason', 'review.needed=true 면 이유 필수');
      if (has(R, 'reason') && R.reason !== null && typeof R.reason !== 'string') err('review.reason', '문자열 또는 null 이어야 함');
    }

    // source
    if (isObj(s.source)) {
      const S = s.source;
      if (has(S, 'channel') && !CHANNELS.includes(S.channel)) {
        err('source.channel', `${JSON.stringify(S.channel)} — ${CHANNELS.join(' | ')} 중 하나여야 함`);
      }
      if (has(S, 'url') && S.url !== null && !isHttpsUrl(S.url)) err('source.url', 'https 주소 또는 null 이어야 함');
    }
  });

  return { errors, warnings };
}

// 수록일 최신순, 같으면 이름순 (별 수 안 씀)
export function sortSites(sites) {
  return [...sites].sort((a, b) => {
    if (a.added !== b.added) return a.added < b.added ? 1 : -1;
    return a.name.localeCompare(b.name, 'ko');
  });
}
