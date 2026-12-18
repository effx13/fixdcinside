import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import { fetchPage } from '../src/fetcher/dcinside';
import { parseList } from '../src/parser/list';
import { parsePost } from '../src/parser/post';
import { buildDcUrl, parseTarget } from '../src/parser/url';
import type { ListTarget, PostTarget } from '../src/types';

/**
 * Smoke tests against the real site, run with `LIVE=1 pnpm test`. The fixtures
 * are synthetic and cannot notice dcinside changing its markup; these can.
 * Skipped by default so CI stays offline.
 */
const live = env.LIVE === '1' ? describe : describe.skip;

const at = (path: string) => parseTarget(new URL(`https://fixdcinside.com${path}`))!;

live('live dcinside', () => {
  it('parses a notice post from a main gallery', { timeout: 30_000 }, async () => {
    const target = at('/board/view/?id=cat&no=1958907') as PostTarget;
    const { html, layout } = await fetchPage(target, buildDcUrl(target));
    const post = await parsePost(html, target, buildDcUrl(target), layout);

    expect(post.title.length).toBeGreaterThan(0);
    expect(post.galleryName).not.toMatch(/마이너|미니/); // badge text must not leak in
    expect(post.author.nick.length).toBeGreaterThan(0);
    expect(post.views).toBeGreaterThan(0);
    expect(post.text.length).toBeGreaterThan(0);
    expect(post.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('reads the same post the same way from the mobile layout', { timeout: 30_000 }, async () => {
    const target = at('/board/view/?id=cat&no=1958907') as PostTarget;
    const desktop = await fetchPage(target, buildDcUrl(target));
    const mobileHtml = await (
      await fetch(`https://m.dcinside.com/board/${target.id}/${target.no}`, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
        },
      })
    ).text();

    const fromDesktop = await parsePost(desktop.html, target, buildDcUrl(target), desktop.layout);
    const fromMobile = await parsePost(mobileHtml, target, buildDcUrl(target), 'mobile');

    expect(fromMobile.title).toBe(fromDesktop.title);
    expect(fromMobile.author.nick).toBe(fromDesktop.author.nick);
    expect(fromMobile.views).toBeGreaterThan(0);
    expect(fromMobile.text.length).toBeGreaterThan(0);
  });

  it('parses a minor gallery listing', { timeout: 30_000 }, async () => {
    const target = at('/mgallery/board/lists/?id=sff') as ListTarget;
    const { html } = await fetchPage(target, buildDcUrl(target));
    const list = await parseList(html, target, buildDcUrl(target));

    expect(list.posts.length).toBeGreaterThan(10);
    expect(list.galleryName.length).toBeGreaterThan(0);
    expect(list.posts.every((entry) => /^\d+$/.test(entry.no))).toBe(true);
  });
});
