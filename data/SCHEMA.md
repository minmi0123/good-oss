# sites.json 형식

`data/sites.json` = `{ "sites": [ 항목, ... ] }`. 항목 하나 = 카드 한 장.
개발용 가짜 데이터는 `data/sites.sample.json` (같은 형식, `npm run build:sample` 로 사용).

## 항목

| 키 | 형식 | 필수 | 설명 |
|---|---|---|---|
| `id` | string | O | 소문자·숫자·`-`, 전체에서 고유. 이미지 파일 이름 `public/images/{id}.webp` 에도 사용 |
| `name` | string | O | 표시 이름 (보통 저장소 이름) |
| `kind` | `"web"` \| `"cli"` \| `"library"` | O | 웹 서비스 / 설치형·CLI / 라이브러리 |
| `category` | `"docs"` \| `"util"` \| `"video"` \| `"dev"` \| `"ai"` \| `"learn"` \| `"life"` | O | 큰 분류 하나 (하고 싶은 일 기준): 문서·발표(만드는 도구) / 유틸(변환·압축 등 파일 다루는 작은 도구) / 영상편집 / 개발·디자인 / AI / 공부 / 생활·재미. 걸치는 부분은 tags 로 |
| `summary` | string | O | 한 줄 소개. 개조식 문어체(`~함·~임`), 60자 안팎 |
| `pros` | string[] | O | 장점 1~3개. 실제 실행으로 확인한 것만 |
| `cons` | string[] | O | 주의 1~3개 (화면 표기 「주의」). 실제 실행으로 확인한 것만 |
| `tags` | string[] | O | 할 수 있는 일 (한글, 검색용). 예: `"PDF 병합"` |
| `links.site` | string \| null | O | 바로 쓰는 주소. 없으면 null |
| `links.repo` | string | O | GitHub 저장소 주소 |
| `links.package` | string \| null | O | npm·PyPI·crates 등 패키지 주소. 없으면 null |
| `author.github` | string | O | 만든 사람 GitHub 아이디 (조직이면 조직 아이디) |
| `author_note` | string \| null | O | 만든 사람 한마디 (신청서). 없으면 null |
| `license` | string \| null | O | SPDX 식별자 (`MIT`, `Apache-2.0` …). 라이선스 파일 없는 공개 저장소는 null → 화면에 「소스 공개 · 라이선스 없음」. OSI 아닌 라이선스(비상업 등)는 싣지 않음 |
| `stack` | string[] | O | 주 언어·프레임워크 1~3개 |
| `login_required` | boolean \| null | O | 로그인 필요 여부. cli·library 는 null (해당 없음) |
| `added` | string | O | 수록일 `YYYY-MM-DD` |
| `image.type` | `"og"` \| `"readme"` \| `"none"` | O | 대표 이미지 출처 |
| `image.source_url` | string \| null | O | 원본 이미지 주소 (`none` 이면 null) |
| `image.credit` | string \| null | O | 표기 문구. 예: `"README 스크린샷 · MIT"`, og 는 `"og:image"` |
| `review.needed` | boolean | O | 운영자 판단 필요 여부 → 카드에 `[검토필요]` |
| `review.reason` | string \| null | O | 판단이 필요한 이유 한 줄 |
| `source.channel` | `"show-gn"` \| `"github-search"` \| `"submission"` \| `"other"` | O | 후보를 찾은 통로 |
| `source.url` | string \| null | O | 찾은 글 주소 (예: Show GN 글) |

## 예시

```json
{
  "id": "pdf-stitch",
  "name": "pdf-stitch",
  "kind": "web",
  "category": "docs",
  "summary": "브라우저 내 PDF 병합·분할. 서버 업로드 없음.",
  "pros": ["pdf-lib 기반 클라이언트 처리. 네트워크 탭 확인 결과 파일 전송 0건"],
  "cons": ["200MB 초과 파일에서 탭 메모리 부족으로 중단됨"],
  "tags": ["PDF 병합", "PDF 분할"],
  "links": { "site": "https://example.com", "repo": "https://github.com/example/pdf-stitch", "package": null },
  "author": { "github": "example" },
  "author_note": null,
  "license": "MIT",
  "stack": ["TypeScript", "React"],
  "login_required": false,
  "added": "2026-12-09",
  "image": { "type": "og", "source_url": "https://example.com/og.png", "credit": "og:image" },
  "review": { "needed": false, "reason": null },
  "source": { "channel": "show-gn", "url": "https://news.hada.io/topic?id=0" }
}
```

## 파일 담당

| 파일 | 하는 일 |
|---|---|
| `data/sites.json` | 수록 데이터 (사람·AI 가 손으로 씀) |
| `src/render.mjs` | `renderPage({ sites, hasImage, builtAt })` → 완성된 index.html 문자열. Node·브라우저 의존성 없음 |
| `src/style.css`, `src/app.js` | 화면 스타일, 브라우저 안 검색·조건 (미리 그려진 카드를 숨기고 보이기) |
| `scripts/build.mjs` | sites.json 읽고 검사 → render → `dist/` 에 index.html·style.css·app.js·images 복사 |
| `scripts/fetch-images.mjs` | `image.source_url` 을 받아 줄여 `public/images/{id}.webp` 로 저장 |

## 빌드 검사에서 추가로 막는 것 (`scripts/lib/validate.mjs`)

- `links.repo` 는 github.com 주소만, 모든 URL 은 https
- `tags` 1개 이상, `pros`·`cons`·`stack` 1~3개
- cli·library 는 `login_required` = null
- `image.type` = `"none"` 이면 `source_url` = null

## 약속

- `renderPage` 의 `builtAt` = 한국 시간 날짜 문자열 `YYYY-MM-DD`
- 대표 이미지(`public/images/*.webp`)는 git 에 커밋함. 내리기 요청 시 sites.json 에서 지우고 `npm run images -- --prune` 후 커밋
