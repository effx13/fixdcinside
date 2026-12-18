import { describe, expect, it } from 'vitest';

import { parsePost } from '../src/parser/post';
import { renderActivity } from '../src/render/activity';
import type { PostTarget } from '../src/types';
import desktopPost from './fixtures/desktop-post.html?raw';

const target: PostTarget = { kind: 'post', board: 'mgallery', id: 'itxbuild', no: '464460', extra: {} };

const post = await parsePost(
  desktopPost,
  target,
  'https://gall.dcinside.com/mgallery/board/view/?id=itxbuild&no=464460',
  'desktop',
);
const activity = renderActivity(post, 'https://fixdcinside.com', 'FixDcinside');

describe('renderActivity', () => {
  it('describes the writer, not the gallery, as the account', () => {
    const { account } = activity;
    expect(account.display_name).toBe('쿨링덕후');
    // Handles are handles: a Korean nickname with spaces is not one.
    expect(account.acct).toBe('coolduck');
    expect(account.username).toBe('coolduck');
  });

  it('stamps the time as UTC, the way a Mastodon client expects', () => {
    expect(activity.created_at).toMatch(/Z$/);
  });

  it('carries the counters in the content rather than in the count fields', () => {
    // Discord renders replies_count and favourites_count as its own rows, which
    // would repeat what the content already says.
    expect(activity.replies_count).toBe(0);
    expect(activity.favourites_count).toBe(0);
    expect(activity.reblogs_count).toBe(0);
    expect(activity.content).toContain('👁️ 12,048');
    expect(activity.content).toContain('💬 47');
  });

  it('leads the content with the 말머리 and title', () => {
    expect(activity.content.startsWith('<p><b>[정보] ITX 케이스 입문 가이드</b></p>')).toBe(true);
  });

  it('proxies every attachment and never captions them', () => {
    const media = activity.media_attachments;
    expect(media.length).toBeGreaterThan(1);
    expect(media.every((item) => item.url.startsWith('https://fixdcinside.com/media/'))).toBe(true);
    // dcinside stores its own file hash in alt; it is not a caption.
    expect(media.every((item) => item.description === null)).toBe(true);
  });
});
