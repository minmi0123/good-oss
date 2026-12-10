# Good 오픈소스

숨어있는 빛나는 레포를 찾아서... star 가 없지만 빛나는 프로젝트를 모은 한국어 목록.

- 사이트: https://minlabnote.com/good-oss/
- 대상: GitHub 공개 저장소. 웹 서비스·설치형 도구(CLI)·라이브러리. 오픈소스 라이선스가 없으면 「소스 공개 · 라이선스 없음」으로 표시
- 별 수 기준 정렬 없음. 판단 글은 AI가 직접 실행해 보고 작성, 운영자 검수

## 등록 신청

[이슈 양식](https://github.com/minmi0123/good-oss/issues/new?template=submit.yml)으로 신청. 검토 후 라벨(실림 / 안 실림)로 결과 안내.

## 내리기 요청

실린 프로젝트의 소유자는 keigallery379@gmail.com 으로 카드·대표 이미지 삭제 요청 가능. 확인 즉시 삭제.

## 대표 이미지

각 프로젝트의 og:image 또는 저장소 README 스크린샷을 줄여 사용(`public/images/`). 저작권은 각 프로젝트 소유자에게 있음.

## 개발

```bash
npm install
npm run build:sample   # 가짜 데이터로 빌드
npm run build          # data/sites.json 으로 빌드 → dist/
npm run images         # 대표 이미지 받기 → public/images/
npm run preview        # dist/ 로컬 확인
```

데이터 형식은 [data/SCHEMA.md](data/SCHEMA.md). main 에 push 하면 GitHub Pages 로 배포됨.

## 라이선스

코드와 수록 데이터(`data/`)는 [MIT](LICENSE). 단 `public/images/` 의 대표 이미지는 제외 — 저작권은 각 프로젝트 소유자에게 있음.
