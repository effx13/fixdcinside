import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import { fetchLayout, fetchPage } from '../src/fetcher/dcinside';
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

  it.each(['/board/view/?id=cat&no=1958907', '/mgallery/board/view/?id=djmaxrespect&no=2280966'])(
    'reads %s the same way from both layouts',
    { timeout: 30_000 },
    async (path) => {
      const target = at(path) as PostTarget;
      // gall.dcinside.com blocks Workers in production, but not this machine.
      const desktop = await fetchLayout(target, buildDcUrl(target), 'desktop');
      const mobile = await fetchLayout(target, buildDcUrl(target), 'mobile');

      const fromDesktop = await parsePost(desktop.html, target, buildDcUrl(target), 'desktop');
      const fromMobile = await parsePost(mobile.html, target, buildDcUrl(target), 'mobile');

      expect(fromMobile.title).toBe(fromDesktop.title);
      expect(fromMobile.headText).toBe(fromDesktop.headText);
      expect(fromMobile.galleryName).toBe(fromDesktop.galleryName);
      expect(fromMobile.upvotes).toBe(fromDesktop.upvotes);
      expect(fromMobile.commentCount).toBe(fromDesktop.commentCount);
      expect(fromMobile.author.nick).toBe(fromDesktop.author.nick);
      expect(fromMobile.media.length).toBe(fromDesktop.media.length);
      expect(fromMobile.views).toBeGreaterThan(0);
    },
  );

  it('parses a minor gallery listing', { timeout: 30_000 }, async () => {
    const target = at('/mgallery/board/lists/?id=sff') as ListTarget;
    const { html, layout } = await fetchPage(target, buildDcUrl(target));
    const list = await parseList(html, target, buildDcUrl(target), layout);

    expect(list.posts.length).toBeGreaterThan(10);
    expect(list.galleryName.length).toBeGreaterThan(0);
    expect(list.posts.every((entry) => /^\d+$/.test(entry.no))).toBe(true);
  });
});
