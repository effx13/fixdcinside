import { describe, expect, it } from 'vitest';

import { parseList } from '../src/parser/list';
import { parsePost } from '../src/parser/post';
import type { ListTarget, PostTarget } from '../src/types';
import desktopList from './fixtures/desktop-list.html?raw';
import anonymousPost from './fixtures/desktop-post-anonymous.html?raw';
import desktopPost from './fixtures/desktop-post.html?raw';
import mobileList from './fixtures/mobile-list.html?raw';
import mobilePost from './fixtures/mobile-post.html?raw';

const guide: PostTarget = { kind: 'post', board: 'mgallery', id: 'itxbuild', no: '464460', extra: {} };
const walk: PostTarget = { kind: 'post', board: 'gall', id: 'walking', no: '9001', extra: {} };
const list: ListTarget = { kind: 'list', board: 'mgallery', id: 'itxbuild', extra: {} };

const desktop = await parsePost(desktopPost, guide, 'https://example.test/post', 'desktop');
const anonymous = await parsePost(anonymousPost, walk, 'https://example.test/post', 'desktop');
const mobile = await parsePost(mobilePost, guide, 'https://example.test/post', 'mobile');
const gallery = await parseList(desktopList, list, 'https://example.test/list', 'desktop');

describe('parsePost - desktop layout', () => {
  const post = desktop;

  it('separates the 말머리 from the title', () => {
    expect(post.title).toBe('ITX 케이스 입문 가이드');
    expect(post.headText).toBe('[정보]');
  });

  it('folds the minor-gallery badge into the name', () => {
    expect(post.galleryName).toBe('조립 마이너 갤러리');
  });

  it('reads a logged-in (고정닉) author', () => {
    expect(post.author).toMatchObject({ nick: '쿨링덕후', uid: 'coolduck', fixed: true });
    expect(post.author.ip).toBeUndefined();
  });

  it('reads counters, including thousands separators', () => {
    expect(post.views).toBe(12048);
    expect(post.upvotes).toBe(132);
    expect(post.downvotes).toBe(4);
    expect(post.commentCount).toBe(47);
  });

  it('reads the timestamp as a real instant in KST', () => {
    expect(post.createdAt).toBe('2026-08-14T09:12:05+09:00');
  });

  it('flattens the body to plain text and drops inline scripts', () => {
    expect(post.text).toContain('쿨러 높이 제한');
    expect(post.text).toContain('SFX와 SFX-L');
    expect(post.text).not.toContain('var tracking');
    expect(post.text).not.toContain('<');
  });

  it('collects attachments in document order and classifies dccons', () => {
    expect(post.media.map((item) => item.kind)).toEqual(['image', 'image', 'dccon']);
    expect(post.media[0]?.url).toContain('viewimage.php');
    expect(post.media[1]).toMatchObject({ width: 800, height: 600 });
  });

  it('ignores the page chrome served from nstatic', () => {
    expect(post.media.some((item) => item.url.includes('nstatic.dcinside.com'))).toBe(false);
  });
});

describe('parsePost - anonymous writer', () => {
  const post = anonymous;

  it('keeps the IP fragment instead of a uid', () => {
    expect(post.author).toMatchObject({ nick: 'ㅇㅇ', ip: '211.246', fixed: false });
    expect(post.author.uid).toBeUndefined();
  });

  it('leaves 말머리 unset when the post has none', () => {
    expect(post.headText).toBeUndefined();
    expect(post.title).toBe('오늘 날씨 좋다');
  });

  it('handles a post with no attachments', () => {
    expect(post.media).toEqual([]);
    expect(post.text).toContain('강변 한 바퀴');
  });
});

describe('parsePost - mobile layout', () => {
  const post = mobile;

  it('agrees with the desktop parser on title, 말머리 and author', () => {
    expect(post.title).toBe('ITX 케이스 입문 가이드');
    expect(post.headText).toBe('[정보]');
    expect(post.author).toMatchObject({ nick: '쿨링덕후', uid: 'coolduck', fixed: true });
  });

  it('resolves lazy-loaded images from data-original', () => {
    expect(post.media.map((item) => item.kind)).toEqual(['image', 'dccon']);
    expect(post.media[0]?.url).toContain('viewimage.php');
    expect(post.media.some((item) => item.url.includes('nstatic.dcinside.com'))).toBe(false);
  });

  it('reads the counters from the mobile markup', () => {
    expect(post.views).toBe(12048);
    expect(post.upvotes).toBe(132);
    expect(post.commentCount).toBe(47);
  });
});

describe('parsePost - mobile layout, December 2026 markup', () => {
  // Trimmed from m.dcinside.com/board/djmaxrespect/2280966: the counters moved
  // out of .recomm-list into .ginfo2 and the #recomm_btn / #nonrecomm_btn boxes.
  const html = `<div class="gall-tit-box"><h3 class="gall-tit"><a href="/board/djmaxrespect" class="gall-tit-lnk"> 디제이맥스 리스펙트 V </a></h3>
      <span class="mgall-tit"><span class="micon"><em class="blind">마이너</em></span></span></div>
    <div class="gallview-tit-box"><span class="tit">[성과🎉] 나도 이제 5키 프로</span></div>
    <ul class="ginfo2">
      <li>조회수 513</li>
      <li class="up-add">추천 <span>12</span></li>
      <li><a href="#comment_box" class="btn-commentgo">댓글 <span class="point-red">16</span></a></li>
    </ul>
    <div class="thum-txtin"><p>본문</p>
      <span class="ct" id="recomm_btn">12</span>
      <span class="num" id="recomm_btn_member">11</span>
      <span class="no-ct" id="nonrecomm_btn">3</span>
    </div>
    <div class="all-comment-tit"><a class="tit">댓글<span class="ct">[16]</span></a></div>`;
  const target: PostTarget = {
    kind: 'post',
    board: 'mgallery',
    id: 'djmaxrespect',
    no: '2280966',
    extra: {},
  };

  it('reads the counters', async () => {
    const post = await parsePost(html, target, 'https://example.test/post', 'mobile');
    expect(post).toMatchObject({
      galleryName: '디제이맥스 리스펙트 V 마이너 갤러리',
      headText: '[성과🎉]',
      views: 513,
      upvotes: 12,
      downvotes: 3,
      commentCount: 16,
    });
  });
});

describe('parseList', () => {
  it('folds the minor-gallery badge into the name', () => {
    expect(gallery.galleryName).toBe('조립 마이너 갤러리');
  });

  it('drops the survey and ad rows dcinside injects', () => {
    expect(gallery.posts).toHaveLength(3);
    expect(gallery.posts.some((entry) => entry.title.includes('광고'))).toBe(false);
    expect(gallery.posts.some((entry) => entry.title.includes('설문'))).toBe(false);
  });

  it('flags notices separately from ordinary posts', () => {
    expect(gallery.posts.filter((entry) => entry.notice)).toHaveLength(1);
    expect(gallery.posts.filter((entry) => !entry.notice)).toHaveLength(2);
  });

  it('absolutises row links', () => {
    expect(gallery.posts.every((entry) => entry.url.startsWith('https://gall.dcinside.com/'))).toBe(true);
  });

  it('reads per-row author and counters', () => {
    const entry = gallery.posts.find((post) => post.no === '1042')!;
    expect(entry.title).toBe('ITX 케이스 입문 가이드');
    expect(entry.author).toMatchObject({ nick: '쿨링덕후', uid: 'coolduck', fixed: true });
    expect(entry).toMatchObject({ views: 12048, upvotes: 132, commentCount: 47, type: 'icon_pic' });
  });

  it('reads anonymous row authors', () => {
    const entry = gallery.posts.find((post) => post.no === '1041')!;
    expect(entry.author).toMatchObject({ nick: 'ㅇㅇ', ip: '118.235', fixed: false });
    expect(entry.commentCount).toBe(0);
  });
});

describe('parseList - mobile layout', () => {
  const target: ListTarget = { kind: 'list', board: 'mgallery', id: 'djmaxrespect', extra: {} };
  const parsed = parseList(mobileList, target, 'https://example.test/list', 'mobile');

  it('names the gallery with its badge', async () => {
    expect((await parsed).galleryName).toBe('디제이맥스 리스펙트 V 마이너 갤러리');
  });

  it('keeps posts and skips notices, surveys and ads', async () => {
    expect((await parsed).posts.map((entry) => entry.no)).toEqual(['2281911', '2280958']);
  });

  it('reads each row', async () => {
    const [fixed, guest] = (await parsed).posts;
    expect(fixed).toMatchObject({
      title: '오늘의 성과',
      url: 'https://gall.dcinside.com/mgallery/board/view/?id=djmaxrespect&no=2281911',
      author: { nick: 'GloryMax', uid: 'glory3075', fixed: true },
      views: 1204,
      upvotes: 12,
      commentCount: 7,
      notice: false,
    });
    expect(guest?.author).toMatchObject({ nick: 'ㅇㅇ', ip: '220.67', fixed: false });
  });
});
