import { describe, expect, it } from 'vitest';

import { buildDcUrl, canonicalDcUrl, mirrorOf, parseTarget } from '../src/parser/url';

const at = (path: string) => new URL(`https://fixdcinside.com${path}`);

describe('parseTarget', () => {
  it('parses a minor gallery post with its query params', () => {
    const target = parseTarget(at('/mgallery/board/view/?id=sff&no=1719767&exception_mode=recommend&page=1'));
    expect(target).toEqual({
      kind: 'post',
      board: 'mgallery',
      id: 'sff',
      no: '1719767',
      extra: { page: '1', exception_mode: 'recommend' },
    });
  });

  it('parses a minor gallery listing', () => {
    expect(parseTarget(at('/mgallery/board/lists/?id=sff&exception_mode=recommend'))).toEqual({
      kind: 'list',
      board: 'mgallery',
      id: 'sff',
      extra: { exception_mode: 'recommend' },
    });
  });

  it('parses a main gallery post', () => {
    const target = parseTarget(at('/board/view/?id=cat&no=2525815'));
    expect(target).toMatchObject({ kind: 'post', board: 'gall', id: 'cat', no: '2525815' });
  });

  it('parses mini and person galleries', () => {
    expect(parseTarget(at('/mini/board/view/?id=x&no=5'))).toMatchObject({ board: 'mini' });
    expect(parseTarget(at('/person/board/lists/?id=y'))).toMatchObject({ board: 'person', kind: 'list' });
  });

  it('parses mobile-style and shorthand paths', () => {
    expect(parseTarget(at('/board/sff/1719767'))).toMatchObject({ kind: 'post', id: 'sff', no: '1719767' });
    expect(parseTarget(at('/board/sff'))).toMatchObject({ kind: 'list', id: 'sff' });
    expect(parseTarget(at('/sff/1719767'))).toMatchObject({ kind: 'post', id: 'sff', no: '1719767' });
    expect(parseTarget(at('/sff'))).toMatchObject({ kind: 'list', id: 'sff' });
  });

  it('ignores the spoiler pipes Discord leaves on the end', () => {
    expect(parseTarget(at('/mgallery/board/view/?id=sff&no=1719767||'))).toMatchObject({
      kind: 'post',
      id: 'sff',
      no: '1719767',
    });
    expect(parseTarget(at('/board/view/?id=cat&no=1&page=2%7C%7C'))).toMatchObject({ extra: { page: '2' } });
    expect(parseTarget(at('/sff/1719767||'))).toMatchObject({ kind: 'post', id: 'sff', no: '1719767' });
    expect(parseTarget(at('/board/sff%7C%7C'))).toMatchObject({ kind: 'list', id: 'sff' });
  });

  it('parses the old list.php addresses dcinside still redirects', () => {
    expect(parseTarget(at('/list.php?id=cat&no=1958907'))).toMatchObject({
      kind: 'post',
      id: 'cat',
      no: '1958907',
    });
    expect(parseTarget(at('/list.php?id=cat'))).toMatchObject({ kind: 'list', id: 'cat' });
    expect(parseTarget(at('/list.php?id=cat&no=x'))).toBeNull();
  });

  it('parses mobile mini and person gallery posts', () => {
    expect(parseTarget(at('/mini/x/5'))).toMatchObject({ kind: 'post', board: 'mini', id: 'x', no: '5' });
    expect(parseTarget(at('/person/y/7'))).toMatchObject({ kind: 'post', board: 'person', id: 'y', no: '7' });
  });

  it('rejects junk', () => {
    expect(parseTarget(at('/'))).toBeNull();
    expect(parseTarget(at('/board/view/?no=1'))).toBeNull();
    expect(parseTarget(at('/board/view/?id=cat&no=abc'))).toBeNull();
    expect(parseTarget(at('/sff/1/2/3'))).toBeNull();
  });

  it("refuses to read the worker's own routes as gallery names", () => {
    expect(parseTarget(at('/media/'))).toBeNull();
    expect(parseTarget(at('/media/abc'))).toBeNull();
    expect(parseTarget(at('/api'))).toBeNull();
    expect(parseTarget(at('/oembed'))).toBeNull();
    expect(parseTarget(at('/robots.txt'))).toBeNull();
    expect(parseTarget(at('/icon.svg'))).toBeNull();
  });

  it('drops params dcinside does not need', () => {
    const target = parseTarget(at('/board/view/?id=cat&no=1&utm_source=evil&page=3'));
    expect(target?.extra).toEqual({ page: '3' });
  });
});

describe('buildDcUrl', () => {
  it('round-trips a minor gallery post', () => {
    const target = parseTarget(at('/mgallery/board/view/?id=sff&no=1719767&page=1'))!;
    expect(buildDcUrl(target)).toBe(
      'https://gall.dcinside.com/mgallery/board/view/?id=sff&no=1719767&page=1',
    );
  });

  it('strips paging noise for the canonical url', () => {
    const target = parseTarget(
      at('/mgallery/board/view/?id=sff&no=1719767&page=4&exception_mode=recommend'),
    )!;
    expect(canonicalDcUrl(target)).toBe('https://gall.dcinside.com/mgallery/board/view/?id=sff&no=1719767');
  });

  it('uses no prefix for main galleries', () => {
    const target = parseTarget(at('/board/lists/?id=cat'))!;
    expect(buildDcUrl(target)).toBe('https://gall.dcinside.com/board/lists/?id=cat');
  });
});

describe('mirrorOf', () => {
  const brand = 'fixdcinside.com';
  const mirror = (href: string) => mirrorOf(new URL(href), brand);

  it('leaves the bare domain and www to the worker', () => {
    expect(mirror('https://fixdcinside.com/sff/1')).toBeNull();
    expect(mirror('https://www.fixdcinside.com/')).toBeNull();
  });

  it('ignores hosts that are not ours', () => {
    expect(mirror('http://localhost:8787/sff/1')).toBeNull();
    expect(mirror('https://fixdcinside.workers.dev/sff/1')).toBeNull();
    expect(mirror('https://evilfixdcinside.com/x')).toBeNull();
  });

  it('marks the gallery hosts as embeddable', () => {
    expect(mirror('https://m.fixdcinside.com/board/sff/1')).toEqual({
      url: 'https://m.dcinside.com/board/sff/1',
      embeddable: true,
    });
    expect(mirror('https://gall.fixdcinside.com/board/view/?id=cat&no=1')?.embeddable).toBe(true);
  });

  it('sends every other subdomain to the same address on dcinside', () => {
    expect(mirror('https://search.fixdcinside.com/combine/q/%EA%B3%A0%EC%96%91%EC%9D%B4')).toEqual({
      url: 'https://search.dcinside.com/combine/q/%EA%B3%A0%EC%96%91%EC%9D%B4',
      embeddable: false,
    });
    expect(mirror('https://gallog.fixdcinside.com/little0444/posting?p=2')?.url).toBe(
      'https://gallog.dcinside.com/little0444/posting?p=2',
    );
  });

  it('drops the spoiler pipes Discord leaves on the end', () => {
    expect(mirror('https://dccon.fixdcinside.com/hot/1||')?.url).toBe('https://dccon.dcinside.com/hot/1');
  });
});
