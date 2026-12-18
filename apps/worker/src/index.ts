import { type Context, Hono } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

import { withCache } from './cache';
import { DESKTOP_UA, LIST_CACHE_TTL, POST_CACHE_TTL } from './constants';
import { DcFetchError, fetchPage } from './fetcher/dcinside';
import { decodeMediaUrl, prefetchMedia, proxyMedia } from './fetcher/media';
import { parseList } from './parser/list';
import { ParseError, parsePost } from './parser/post';
import { buildDcUrl, canonicalDcUrl, mirrorOf, parseTarget } from './parser/url';
import { renderActivity } from './render/activity';
import { embedCoverUrl, renderListEmbed, renderOembed, renderPostEmbed } from './render/embed';
import type { ListTarget, PostTarget, Target } from './types';
import { isBot, isDiscord } from './util/bots';
import { decodeSnowcode } from './util/snowcode';

type App = { Bindings: Env };
type Ctx = Context<App>;

const app = new Hono<App>();

const waitUntil = (c: Ctx) => c.executionCtx.waitUntil.bind(c.executionCtx);

function loadPost(c: Ctx, target: PostTarget) {
  const dcUrl = buildDcUrl(target);
  return withCache(c.env, 'post', dcUrl, { ttl: POST_CACHE_TTL, waitUntil: waitUntil(c) }, async () => {
    const { html, layout } = await fetchPage(target, dcUrl);
    return parsePost(html, target, canonicalDcUrl(target), layout);
  });
}

function loadList(c: Ctx, target: ListTarget) {
  const dcUrl = buildDcUrl(target);
  return withCache(c.env, 'list', dcUrl, { ttl: LIST_CACHE_TTL, waitUntil: waitUntil(c) }, async () => {
    const { html } = await fetchPage(target, dcUrl);
    return parseList(html, target, dcUrl);
  });
}

const load = (c: Ctx, target: Target) => (target.kind === 'post' ? loadPost(c, target) : loadList(c, target));

function describeError(error: unknown): { status: ContentfulStatusCode; message: string } {
  if (error instanceof DcFetchError) {
    return {
      status: error.status === 404 ? 404 : 502,
      message: `디시인사이드에서 글을 가져오지 못했습니다 (${error.status}).`,
    };
  }
  if (error instanceof ParseError) {
    return { status: 404, message: '글을 해석하지 못했습니다. 삭제되었거나 접근이 제한된 글일 수 있습니다.' };
  }
  if (error instanceof DOMException && error.name === 'TimeoutError') {
    return { status: 504, message: '디시인사이드 응답이 너무 느립니다.' };
  }
  return { status: 500, message: '알 수 없는 오류가 발생했습니다.' };
}

// Static assets answer / with the landing page, and serve the icons. This
// only runs when the Worker is up without a site build.
app.get('/', (c) => c.redirect(c.env.REPO_URL, 302));

app.get('/robots.txt', (c) => c.text('User-agent: *\nDisallow: /media/\nAllow: /\n'));

app.get('/oembed', (c) =>
  c.json(renderOembed(new URL(c.req.url).searchParams, c.env), 200, {
    'Cache-Control': 'public, max-age=3600',
  }),
);

// Discord never fetches the activity+json link on a post page. It takes the id
// off the end and calls the Mastodon API on this host, so the route has to be
// the Mastodon one. The id is a snowcode naming the post; see util/snowcode.ts.
app.get('/api/v1/statuses/:snowcode', async (c) => {
  const ref = decodeSnowcode(c.req.param('snowcode'));
  if (!ref?.g || !ref.n) return c.notFound();

  const url = new URL(c.req.url);
  const prefix = ref.b && ref.b !== 'gall' ? `/${ref.b}` : '';
  const query = new URLSearchParams({ id: ref.g, no: ref.n });
  const target = parseTarget(new URL(`${prefix}/board/view/?${query.toString()}`, url.origin));
  if (target?.kind !== 'post') return c.notFound();

  try {
    const { value } = await loadPost(c, target);
    return c.json(renderActivity(value, url.origin, c.env.BRAND_NAME), 200, {
      'Cache-Control': 'public, max-age=300',
      'Access-Control-Allow-Origin': '*',
    });
  } catch (error) {
    const { status, message } = describeError(error);
    return c.text(message, status);
  }
});

app.get('/media/:token', async (c) => {
  const url = decodeMediaUrl(c.req.param('token'));
  if (!url) return c.text('bad media token', 400);
  return proxyMedia(url, c.req.raw, waitUntil(c));
});

// TEMPORARY: shows what gall.dcinside.com answers a Worker. Removed in the next commit.
app.get('/api/_probe', async (c) => {
  const url = 'https://gall.dcinside.com/mgallery/board/view/?id=djmaxrespect&no=2280966';
  const results = [];
  for (const referer of ['https://gall.dcinside.com/mgallery/board/lists/?id=djmaxrespect', '']) {
    try {
      const response = await fetch(url, {
        redirect: 'manual',
        headers: {
          'User-Agent': DESKTOP_UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'ko-KR,ko;q=0.9',
          ...(referer ? { Referer: referer } : {}),
        },
      });
      const body = await response.text();
      results.push({
        referer,
        status: response.status,
        location: response.headers.get('location'),
        server: response.headers.get('server'),
        cfMitigated: response.headers.get('cf-mitigated'),
        length: body.length,
        hasPost: body.includes('gallview_head'),
        head: body.slice(0, 300),
      });
    } catch (error) {
      results.push({ referer, error: String(error) });
    }
  }
  return c.json({ colo: c.req.raw.cf?.colo, results });
});

// JSON view of anything the embed routes can render: /api/<dcinside path>.
app.get('/api/*', async (c) => {
  const url = new URL(c.req.url);
  url.pathname = url.pathname.replace(/^\/api/, '') || '/';
  const target = parseTarget(url);
  if (!target) return c.json({ ok: false, error: 'unsupported dcinside url' }, 400);

  try {
    const { value, hit } = await load(c, target);
    return c.json({ ok: true, kind: target.kind, data: value }, 200, {
      'Cache-Control': 'public, max-age=60',
      'Access-Control-Allow-Origin': '*',
      'X-Cache': hit ? 'HIT' : 'MISS',
    });
  } catch (error) {
    const { status, message } = describeError(error);
    return c.json({ ok: false, error: message }, status);
  }
});

// Everything else is a mirrored dcinside URL. Crawlers get embed markup and
// people get redirected to the real page. Subdomains with nothing to embed
// (search.fixdcinside.com, ...) redirect straight to their dcinside twin.
app.get('*', async (c) => {
  const url = new URL(c.req.url);
  const mirror = mirrorOf(url, c.env.BRAND_HOST);
  if (mirror && !mirror.embeddable) return c.redirect(mirror.url, 302);

  const target = parseTarget(url);
  if (!target) return mirror ? c.redirect(mirror.url, 302) : c.notFound();

  const userAgent = c.req.header('User-Agent');
  // People go back to the address they shared: an m. link stays on mobile.
  if (!isBot(userAgent)) return c.redirect(mirror?.url ?? buildDcUrl(target), 302);

  const ctx = { env: c.env, origin: url.origin, activity: isDiscord(userAgent) };
  try {
    let html: string;
    let hit: boolean;
    if (target.kind === 'post') {
      const result = await loadPost(c, target);
      html = await renderPostEmbed(result.value, ctx);
      hit = result.hit;
      // The crawler asks for og:image right after this. Warm the cache now so
      // that request does not wait seconds on dcinside's image servers.
      const cover = embedCoverUrl(result.value);
      if (cover) waitUntil(c)(prefetchMedia(cover));
    } else {
      const result = await loadList(c, target);
      html = await renderListEmbed(result.value, ctx);
      hit = result.hit;
    }

    return c.html(html, 200, {
      'Cache-Control': 'public, max-age=60, s-maxage=120',
      // Crawlers get markup and browsers get a redirect from the same URL, so a
      // shared cache must not mix the two up.
      Vary: 'User-Agent',
      'X-Cache': hit ? 'HIT' : 'MISS',
    });
  } catch (error) {
    const { status, message } = describeError(error);
    return c.text(message, status);
  }
});

app.notFound((c) => c.text('지원하지 않는 주소입니다.', 404));

export default app;
