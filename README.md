# Nano Energy Materials Lab 홈페이지

고려대학교 신소재공학부 강윤찬 교수 연구실 홈페이지입니다.

- 홈페이지 내용(구성원, 소식, 수상, 갤러리, 팝업, 논문 그림·IF)은 `/admin` 관리 페이지에서 고칩니다. 사용법은 **[ADMIN_GUIDE.md](ADMIN_GUIDE.md)**에 있습니다.
- 논문 목록은 교수님 ORCID로 OpenAlex에서 자동으로 받아 옵니다.

## 폴더
| 위치 | 내용 |
|---|---|
| `index.html` | 홈페이지 화면 (디자인, 연구 소개 글) |
| `admin/` | 관리 페이지 (Decap CMS) |
| `content/` | 관리 페이지에서 고친 내용 (항목 1개 = 파일 1개) |
| `data/` | 홈페이지가 읽는 데이터 (자동 생성 + 옛 홈페이지 논문 게시판) |
| `assets/` | 사진, 논문 그림, 연구 소개 그림 |
| `tools/build_site.mjs` | 저장할 때마다 content를 모아 `data/site_data.js`를 만들고 논문 목록을 새로 받음 |
| `tools/prepare_todo.mjs` | 관리 페이지에 논문 그림·IF 빈칸을 미리 만들어 둠 |
| `.github/workflows/prepare.yml` | 매주 월요일 논문 갱신과 빈칸 준비 |
| `.github/workflows/pages.yml` | 저장할 때마다 홈페이지를 다시 만들어 GitHub Pages에 올림 |
| `netlify.toml` | 관리 페이지(`/admin`)만 Netlify에 두는 설정 |
