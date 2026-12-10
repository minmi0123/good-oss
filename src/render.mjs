// renderPage({ sites, hasImage, builtAt }) → 완성된 index.html 문자열
// - Node·브라우저 의존성 없는 순수 함수. scripts/build.mjs 가 import 해서 씀
// - 카드는 전부 미리 그려 둠(검색엔진 색인용). 검색·조건은 app.js 가 카드를 숨기고 보이기만 함
// - 데이터 값은 전부 HTML 이스케이프 (신청서 내용이 그대로 들어올 수 있음)
// - 경로는 상대 경로만 (사이트가 minlabnote.com/good-oss/ 아래에 놓임)

/** 등록 신청 창구 주소. null 이면 「신청 창구 준비 중」 표시 */
export const SUBMIT_URL = null;

const SITE_URL = 'https://minlabnote.com/good-oss/';
const OPERATOR_URL = 'https://minlabnote.com/';
const TAKEDOWN_MAIL = 'keigallery379@gmail.com';
const TITLE = 'Good 오픈소스';
const DESCRIPTION = '직접 실행해 동작을 확인한 오픈소스만 모은 한국어 목록. 수행하려는 작업(PDF 병합, 실수령액 계산 등)으로 검색함. 별 수 기준 정렬 없음.';
const TOP_TAG_COUNT = 6;

const KIND_LABEL = { web: '웹 서비스', cli: '설치형·CLI', library: '라이브러리' };
// 큰 분류 = 하고 싶은 일 기준, 프로젝트당 하나 (12-10 결정). 순서 = 화면 칩 순서
const CATEGORY_LABEL = { docs: '문서·파일', util: '유틸', video: '영상편집', dev: '개발·디자인', ai: 'AI', learn: '공부', life: '생활·재미' };

const CRITERIA = [
  'GitHub 공개 저장소. 오픈소스 라이선스가 없으면 「소스 공개 · 라이선스 없음」으로 표시',
  '종류별 실행 가능. 웹 서비스는 접속 가능, 설치형·CLI·라이브러리는 README 절차대로 설치·실행 가능',
  '명시한 기능의 실제 동작 확인',
  '해결하는 문제 하나가 첫 화면에서 식별 가능',
  '과도한 개인정보 요구 없음',
];

// ---------- 이스케이프·검증 ----------

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** 텍스트·속성 값 공용 HTML 이스케이프 */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
}

/** http(s) 주소만 통과. 그 외(javascript: 등)는 null */
function safeUrl(value) {
  if (typeof value !== 'string') return null;
  const v = value.trim();
  return /^https?:\/\/[^\s]+$/i.test(v) ? v : null;
}

/** <script type="application/json"> 안에 넣을 JSON. </script> 탈출 방지 */
function jsonForScript(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

const arr = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim() !== '') : []);

function toDateText(builtAt) {
  if (builtAt instanceof Date && !Number.isNaN(builtAt.getTime())) return builtAt.toISOString().slice(0, 10);
  if (typeof builtAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(builtAt)) return builtAt.slice(0, 10);
  return null;
}

// ---------- 목록에서 뽑는 값 ----------

/** 수록일 최신 순, 같은 날은 이름 순 */
function sortSites(sites) {
  return [...sites].sort((a, b) => {
    const d = String(b.added ?? '').localeCompare(String(a.added ?? ''));
    return d !== 0 ? d : String(a.name ?? '').localeCompare(String(b.name ?? ''), 'ko');
  });
}

/** 많이 나온 순(같으면 먼저 나온 순)으로 값 목록 */
function countValues(sites, pick) {
  const counts = new Map();
  for (const s of sites) {
    for (const v of new Set(pick(s))) counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v);
}

// ---------- 조각 ----------

const ICON_SEARCH =
  '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-4-4"></path></svg>';

function submitControl(className) {
  const url = safeUrl(SUBMIT_URL);
  if (url) {
    return `<a class="btn btn-accent ${className}" href="${esc(url)}" rel="noopener" target="_blank">내 프로젝트 등록 신청</a>`;
  }
  return `<span class="btn btn-pending ${className}">신청 창구 준비 중</span>`;
}

function loginText(login) {
  if (login === false) return '로그인 불필요';
  if (login === true) return '로그인 필요';
  return null;
}

function renderMedia(site, showImage, url) {
  const name = site.name ?? site.id;
  let media;
  if (showImage) {
    const credit = site.image?.credit ? `<span class="media-credit">${esc(site.image.credit)}</span>` : '';
    media = `<div class="media"><img src="images/${encodeURIComponent(site.id)}.webp" loading="lazy" decoding="async" width="1200" height="630" alt="${esc(name)} 대표 이미지">${credit}</div>`;
  } else {
    media = `<div class="media media-text" aria-hidden="true"><span>${esc(name)}</span></div>`;
  }
  // 이미지 클릭 = 사이트(없으면 저장소). 제목 링크와 같은 곳이라 키보드·스크린리더에선 건너뜀
  return url
    ? `<a class="media-link" href="${esc(url)}" rel="noopener" target="_blank" tabindex="-1" aria-hidden="true">${media}</a>`
    : media;
}

function renderList(items, cls, label) {
  if (items.length === 0) return '';
  return `<div class="${cls}"><b>${label}</b><ul>${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
}

function renderCard(site, showImage) {
  const kind = KIND_LABEL[site.kind] ? site.kind : 'web';
  const login = typeof site.login_required === 'boolean' ? site.login_required : null;
  const stack = arr(site.stack);
  const tags = arr(site.tags);
  const pros = arr(site.pros);
  const cons = arr(site.cons);
  const siteUrl = safeUrl(site.links?.site);
  const repoUrl = safeUrl(site.links?.repo);
  const pkgUrl = safeUrl(site.links?.package);
  const mainUrl = siteUrl ?? repoUrl;
  const name = esc(site.name ?? site.id);
  const github = typeof site.author?.github === 'string' ? site.author.github.trim() : '';
  const added = typeof site.added === 'string' ? site.added : '';

  const typeText = [KIND_LABEL[kind], loginText(login)].filter(Boolean).join(' · ');
  const title = mainUrl ? `<a href="${esc(mainUrl)}" rel="noopener" target="_blank">${name}</a>` : name;

  const review = site.review?.needed
    ? `<p class="review"><b>[검토필요]</b> ${esc(site.review.reason ?? '운영자 확인 대기')}</p>`
    : '';

  const note = typeof site.author_note === 'string' && site.author_note.trim()
    ? `<figure class="note"><blockquote><p>“${esc(site.author_note.trim())}”</p></blockquote><figcaption>만든 사람 한마디</figcaption></figure>`
    : '';

  const author = github
    ? `<a href="https://github.com/${encodeURIComponent(github)}" rel="noopener" target="_blank">@${esc(github)}</a>`
    : '';
  const licensed = typeof site.license === 'string' && site.license.trim() !== '';
  const metaParts = [author, licensed ? esc(site.license) : '', stack.map(esc).join(', ')].filter(Boolean);
  const noLicense = licensed
    ? ''
    : '<p class="no-license"><b>소스 공개 · 라이선스 없음</b> 소스 열람만 가능. 코드 재사용 불가</p>';

  const links = [
    siteUrl && `<a href="${esc(siteUrl)}" rel="noopener" target="_blank">사이트</a>`,
    repoUrl && `<a href="${esc(repoUrl)}" rel="noopener" target="_blank">저장소</a>`,
    pkgUrl && `<a href="${esc(pkgUrl)}" rel="noopener" target="_blank">패키지</a>`,
  ].filter(Boolean);

  const tagList = tags.length
    ? `<ul class="tags" aria-label="할 수 있는 일">${tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`
    : '';

  return `<article class="card" id="site-${esc(site.id)}" data-id="${esc(site.id)}" data-kind="${esc(kind)}" data-category="${esc(site.category ?? '')}" data-login="${login === null ? 'na' : String(login)}" data-stack="${esc(stack.join('|'))}" data-added="${esc(added)}">
${renderMedia(site, showImage, mainUrl)}
<div class="card-body">
<div class="card-head"><h3>${title}</h3><span class="card-type">${esc(typeText)}</span></div>
<p class="summary">${esc(site.summary ?? '')}</p>
${tagList}
<div class="judge">${renderList(pros, 'pros', '장점')}${renderList(cons, 'cons', '주의')}</div>
${noLicense}${review}${note}
<div class="card-meta"><span>${metaParts.join(' · ')}</span>${added ? `<time datetime="${esc(added)}">${esc(added)} 수록</time>` : ''}</div>
${links.length ? `<p class="card-links">${links.join('')}</p>` : ''}
</div>
</article>`;
}

// ---------- 페이지 ----------

export function renderPage({ sites = [], hasImage = () => false, builtAt = null } = {}) {
  const list = sortSites(Array.isArray(sites) ? sites.filter((s) => s && typeof s.id === 'string') : []);
  const imageOf = (s) => {
    try {
      return s.image?.type !== 'none' && Boolean(hasImage(s.id));
    } catch {
      return false;
    }
  };

  const topTags = countValues(list, (s) => arr(s.tags)).slice(0, TOP_TAG_COUNT);
  const stacks = countValues(list, (s) => arr(s.stack));
  const builtText = toDateText(builtAt);

  // 검색용 데이터: app.js 가 이 값으로 카드(data-id)를 숨기고 보임
  const searchData = list.map((s) => ({
    id: s.id,
    name: s.name ?? s.id,
    kind: KIND_LABEL[s.kind] ? s.kind : 'web',
    category: CATEGORY_LABEL[s.category] ? s.category : '',
    login: typeof s.login_required === 'boolean' ? s.login_required : null,
    oss: typeof s.license === 'string' && s.license.trim() !== '',
    summary: s.summary ?? '',
    tags: arr(s.tags),
    pros: arr(s.pros),
    cons: arr(s.cons),
    stack: arr(s.stack),
    added: s.added ?? '',
  }));

  const tagChips = topTags
    .map((t) => `<button type="button" class="tag-chip" data-q="${esc(t)}">${esc(t)}</button>`)
    .join('\n');

  const kindChips = [['', '모든 종류'], ...Object.entries(KIND_LABEL)]
    .map(([v, label]) => `<button type="button" class="chip" data-kind="${v}" aria-pressed="${v === '' ? 'true' : 'false'}">${label}</button>`)
    .join('\n');

  // 분류 칩: 프로젝트가 있는 분류만, 개수 같이 표시
  const catCount = new Map();
  for (const s of list) if (CATEGORY_LABEL[s.category]) catCount.set(s.category, (catCount.get(s.category) ?? 0) + 1);
  const categoryChips = [
    `<button type="button" class="chip" data-category="" aria-pressed="true">전체 <span class="chip-n">${list.length}</span></button>`,
    ...Object.entries(CATEGORY_LABEL)
      .filter(([v]) => catCount.has(v))
      .map(([v, label]) => `<button type="button" class="chip" data-category="${v}" aria-pressed="false">${label} <span class="chip-n">${catCount.get(v)}</span></button>`),
  ].join('\n');

  const stackOptions = stacks.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('');

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE}</title>
<meta name="description" content="${esc(DESCRIPTION)}">
<link rel="canonical" href="${SITE_URL}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${esc(DESCRIPTION)}">
<meta property="og:url" content="${SITE_URL}">
<link rel="stylesheet" href="style.css">
</head>
<body>
<a class="skip" href="#results">검색 결과로 건너뛰기</a>
<header class="top">
<div class="wrap top-in">
<a class="logo" href="./"><span class="logo-mark" aria-hidden="true">G</span><span>${TITLE}</span></a>
<nav class="top-nav" aria-label="페이지 안 이동">
<a href="#criteria">수록 기준</a>
${submitControl('top-submit')}
</nav>
</div>
</header>

<main class="wrap">
<section class="hero">
<p class="eyebrow">숨어있는 빛나는 레포를 찾아서...</p>
<h1>수행하려는 작업으로 오픈소스 검색</h1>
<p class="lead"><strong>star 가 없지만 빛나는 프로젝트를 찾습니다.</strong><br>직접 실행해 동작을 확인한 프로젝트만 수록함. 별 수 기준 정렬 없음.</p>
<form class="search" role="search" action="./" method="get" id="search-form">
<label for="q" class="sr-only">수행하려는 작업</label>
<input id="q" name="q" type="search" autocomplete="off" placeholder="예: PDF 병합, 실수령액 계산, HWP 변환" aria-keyshortcuts="/">
<button type="submit" class="search-btn" aria-label="검색">${ICON_SEARCH}</button>
</form>
${topTags.length ? `<div class="tag-chips" role="group" aria-label="자주 찾는 작업">\n${tagChips}\n</div>` : ''}
</section>

<div class="chip-row categories" role="group" aria-label="분류">
${categoryChips}
</div>

<div class="filters" role="group" aria-label="검색 조건">
<div class="chip-row" role="group" aria-label="종류">
${kindChips}
</div>
<span class="divider" aria-hidden="true"></span>
<button type="button" class="chip" id="login-free" aria-pressed="false">로그인 불필요</button>
<button type="button" class="chip" id="oss-only" aria-pressed="false">오픈소스 라이선스만</button>
<label class="chip chip-select"><span class="sr-only">스택</span><select id="stack"><option value="">스택 전체</option>${stackOptions}</select></label>
<p class="count" id="result-count" aria-live="polite">${list.length}건 · 수록일 순</p>
</div>

<section id="results" aria-labelledby="results-h">
<h2 id="results-h" class="sr-only">수록 프로젝트</h2>
<div class="grid">
${list.map((s) => renderCard(s, imageOf(s))).join('\n')}
</div>
<div class="empty" id="empty"${list.length === 0 ? '' : ' hidden'}>
<div>
<p class="empty-title">해당 기능의 수록 프로젝트 없음. 직접 구현한 경우 등록 신청 바람.</p>
<button type="button" class="link-btn" id="reset">검색 조건 초기화</button>
</div>
${submitControl('empty-submit')}
</div>
</section>
</main>

<footer class="foot">
<div class="wrap foot-in">
<section id="criteria" class="foot-main">
<h2>수록 기준 (전 항목 충족 시 수록)</h2>
<ol>
${CRITERIA.map((c) => `<li>${esc(c)}</li>`).join('\n')}
</ol>
<ul class="foot-notes">
<li>AI 사용 여부 무관. 결과물로만 판단함</li>
<li>별 수·인기 순위 없음. 수록일 순 정렬</li>
<li>판단 글은 AI가 직접 실행해 보고 작성함. 운영자 검수</li>
<li><b>[검토필요]</b> 표시는 운영자 판단 대기 항목임</li>
</ul>
</section>
<section class="foot-side" id="submit">
<h2>운영</h2>
<p>운영자 <a href="${OPERATOR_URL}" rel="noopener">minlabnote.com</a></p>
<p>등록 신청 ${safeUrl(SUBMIT_URL) ? `<a href="${esc(SUBMIT_URL)}" rel="noopener" target="_blank">신청 양식</a>` : '창구 준비 중'}</p>
<p>내리기 요청 <a href="mailto:${TAKEDOWN_MAIL}">${TAKEDOWN_MAIL}</a></p>
<h2 class="foot-sub">이미지 출처</h2>
<p>대표 이미지는 각 프로젝트의 og:image 또는 README 스크린샷을 축소해 사용함. 출처는 이미지 위에 표기. 저작권자 요청 시 즉시 삭제함.</p>
${builtText ? `<p class="built">최종 갱신 <time datetime="${builtText}">${builtText}</time></p>` : ''}
</section>
</div>
</footer>

<script type="application/json" id="sites-data">${jsonForScript(searchData)}</script>
<script src="app.js" defer></script>
</body>
</html>
`;
}
