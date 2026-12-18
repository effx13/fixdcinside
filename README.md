<img src="apps/site/public/icon.svg" alt="" width="88" align="left" hspace="12">

# FixDcinside

디시인사이드 링크를 디스코드·텔레그램·슬랙에서 제대로 미리보기 되게 해 주는 프록시입니다.
[FxEmbed](https://github.com/FxEmbed/FxEmbed)의 디시인사이드 버전이라고 보면 됩니다.

Cloudflare Worker 하나로 돌아가고, 헤드리스 브라우저 없이 HTTP 요청과 HTML 파싱만 씁니다.

<br clear="left">

## 쓰는 법

링크의 `dcinside` 앞에 `fix`만 붙여서 붙여넣으면 됩니다.

```
https://gall.dcinside.com/mgallery/board/view/?id=sff&no=1719767
https://gall.fixdcinside.com/mgallery/board/view/?id=sff&no=1719767
```

`m.dcinside.com/board/<갤러리>/<글번호>` 형식과 `fixdcinside.com/<갤러리>/<글번호>` 짧은 주소, 예전
`list.php?id=&no=` 주소도 받습니다. 사람이 열면 원래 글로 넘어가고, 크롤러에게만 임베드용 HTML을 줍니다.

서브도메인도 그대로 바꿔 쓰면 됩니다. `gall.`과 `m.`은 임베드가 뜨고, 나머지(`search.`, `gallog.`,
`dccon.` 등)는 디시의 같은 주소로 넘겨 줍니다.

## 왜 필요한가

디시 글에도 `og:` 태그는 있지만 이미지 서버가 Referer로 핫링크를 막아서, 디스코드 크롤러는 `403`을
받습니다. 이미지가 와도 `Content-Type`이 `application/octet-stream`이라 렌더링되지 않습니다.

이 워커는 글을 파싱해 임베드 태그를 직접 만들고, 이미지는 `/media/...`로 프록시하면서 Referer를 붙이고
실제 형식을 매직 바이트로 판별해 돌려줍니다. 디스코드에는 마스토돈 글 형식으로 응답해서 작성자, 여러 장의
이미지, 시각이 붙은 푸터까지 보이게 합니다.

## 구조

pnpm 워크스페이스입니다. 의존성 버전은 `pnpm-workspace.yaml`의 catalog 한 곳에서 관리합니다.

```
apps/worker   Cloudflare Worker (Hono, HTMLRewriter). 임베드, 이미지 프록시, JSON API
apps/site     React + Vite + Tailwind. fixdcinside.com 랜딩 페이지, 빌드 때 정적 HTML로 프리렌더
```

워커는 `apps/site/dist`를 정적 에셋으로 같이 서빙합니다. 파일과 일치하는 요청은 에셋이 받고,
나머지는 전부 워커로 갑니다.

## 개발

Node 24와 pnpm 12가 필요합니다.

```bash
pnpm install
pnpm dev          # 사이트 빌드 후 wrangler dev
pnpm dev:site     # 사이트만 vite dev 서버로
pnpm check        # oxlint, oxfmt, tsc, vitest
pnpm format       # oxfmt
```

임베드 HTML은 크롤러 UA로 요청해야 보입니다.

```bash
curl -A "Discordbot/2.0" "http://127.0.0.1:8787/mgallery/board/view/?id=sff&no=1719767"
```

`apps/worker/test/fixtures/`의 HTML은 디시 마크업 구조만 따라 만든 합성 픽스처입니다. 실제 사이트
마크업이 바뀐 건 잡지 못하므로, 실사이트 대상 스모크 테스트를 따로 둡니다.

```bash
LIVE=1 pnpm --filter @fixdcinside/worker test
```

## 배포

```bash
pnpm wrangler login
pnpm run deploy   # 사이트 빌드 후 wrangler deploy
```

`pnpm deploy`는 pnpm 내장 명령이라 `run`을 붙여야 합니다. 처음 배포한다면 KV 네임스페이스를 만들고
`apps/worker/wrangler.jsonc`의 `kv_namespaces`와 `vars`를 자기 도메인에 맞게 고치세요.
`main`에 푸시하면 GitHub Actions가 같은 명령으로 배포하며, 저장소 시크릿에 `CLOUDFLARE_API_TOKEN`과
`CLOUDFLARE_ACCOUNT_ID`가 있어야 합니다.

## 한계

- 댓글은 가져오지 않고 개수만 보여줍니다.
- 성인 인증이나 로그인이 필요한 갤러리는 파싱하지 못합니다.
- 디시가 Cloudflare 대역을 막으면 모바일 폴백까지 실패할 수 있습니다.

## 라이선스

MIT. 디시인사이드와 무관한 비공식 프로젝트이며, 원문의 저작권은 각 작성자에게 있습니다.
