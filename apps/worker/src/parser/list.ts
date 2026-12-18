import { DC_ORIGIN } from '../constants';
import type { GalleryList, ListEntry, ListTarget } from '../types';
import { GalleryName } from './gallery';
import { ParseError } from './post';
import { attributes, Every, First, type Part, scan } from './scan';
import { normalizeWhitespace, parseCount } from './text';
import { canonicalDcUrl } from './url';

// Real posts are rows with a `data-no`. The survey, interview and ad rows
// dcinside mixes into the same table have none, so this drops them.
const DESKTOP_ROW = '.gall_list tbody tr.ub-content[data-no]';

// On mobile, posts are the items of ul.gall-detail-lst. Notices, surveys and
// ads live in #notice_list instead, and the ad item inside the list has no
// a.lt, so neither turns into an entry.
const MOBILE_ROW = 'ul.gall-detail-lst > li';

interface Field {
  readonly selector: string;
  readonly element: (el: Element) => void;
  readonly content: (chunk: Text) => void;
}

type Fields = Record<string, Field>;

const desktopFields = (cell: (selector: string) => string) => ({
  link: new First(cell('.gall_tit a')),
  bold: new Every(cell('.gall_tit a b')),
  writer: new First(cell('.gall_writer')),
  views: new First(cell('.gall_count')),
  upvotes: new First(cell('.gall_recommend')),
  comments: new First(cell('.reply_num')),
  date: new First(cell('.gall_date')),
});

const mobileFields = (cell: (selector: string) => string) => ({
  link: new First(cell('a.lt')),
  title: new First(cell('.subjectin')),
  // 말머리 (when the gallery has them), nick, time, "조회 N", "추천 N".
  info: new Every(cell('.ginfo li')),
  nick: new First(cell('.list-nick span')),
  writer: new First(cell('.blockInfo')),
  comments: new First(cell('a.rt .ct')),
});

/** Every post row. Each field handler forwards to the row that is open. */
class Rows<F extends Fields> implements Part {
  readonly rows: { attrs: Record<string, string>; fields: F }[] = [];

  constructor(
    private readonly row: string,
    private readonly fields: (cell: (selector: string) => string) => F,
  ) {}

  register(rewriter: HTMLRewriter): HTMLRewriter {
    const cell = (selector: string) => `${this.row} ${selector}`;
    rewriter.on(this.row, {
      element: (el) => void this.rows.push({ attrs: attributes(el), fields: this.fields(cell) }),
    });
    for (const [name, field] of Object.entries(this.fields(cell))) {
      rewriter.on(field.selector, {
        element: (el) => this.rows.at(-1)?.fields[name]?.element(el),
        text: (chunk) => this.rows.at(-1)?.fields[name]?.content(chunk),
      });
    }
    return rewriter;
  }
}

function desktopEntry({ attrs, fields }: Rows<ReturnType<typeof desktopFields>>['rows'][number]) {
  const { link, bold, writer, views, upvotes, comments, date } = fields;
  const no = attrs['data-no'];
  const href = link.attr('href');
  const title = normalizeWhitespace(bold.texts.at(-1) || link.text);
  if (!no || !href || !title) return undefined;

  const type = attrs['data-type'];
  const uid = writer.attr('data-uid');
  return {
    no,
    title,
    url: href.startsWith('http') ? href : `${DC_ORIGIN}${href}`,
    author: {
      nick: normalizeWhitespace(writer.attr('data-nick') ?? writer.text) || '익명',
      uid: uid || undefined,
      ip: writer.attr('data-ip') || undefined,
      fixed: Boolean(uid),
    },
    type,
    notice: type === 'icon_notice',
    views: parseCount(views.text),
    upvotes: parseCount(upvotes.text),
    commentCount: parseCount(comments.text),
    createdAt: date.attr('title'),
  } satisfies ListEntry;
}

const IP = /^\d{1,3}\.\d{1,3}$/;

function mobileEntry(
  target: ListTarget,
  { fields }: Rows<ReturnType<typeof mobileFields>>['rows'][number],
): ListEntry | undefined {
  const { link, title, info, nick, writer, comments } = fields;
  const no = link.attr('href')?.match(/\/(\d+)(?:[?#]|$)/)?.[1];
  const subject = normalizeWhitespace(title.text);
  if (!no || !subject) return undefined;

  // blockInfo carries the writer: data-info is a gallog id, or the IP prefix for 유동.
  const id = writer.attr('data-info')?.trim();
  const ip = id && IP.test(id) ? id : undefined;
  const uid = id && !ip ? id : undefined;
  const count = (label: string) => parseCount(info.texts.find((item) => item.includes(label)));
  return {
    no,
    title: subject,
    url: canonicalDcUrl({ kind: 'post', board: target.board, id: target.id, no, extra: {} }),
    author: {
      nick: normalizeWhitespace(writer.attr('data-name') ?? nick.text) || '익명',
      uid,
      ip,
      fixed: Boolean(uid),
    },
    notice: false,
    views: count('조회'),
    upvotes: count('추천'),
    commentCount: parseCount(comments.text),
  };
}

export async function parseList(
  html: string,
  target: ListTarget,
  url: string,
  layout: 'desktop' | 'mobile',
): Promise<GalleryList> {
  const gallery = new GalleryName();
  let posts: ListEntry[];
  if (layout === 'mobile') {
    const rows = new Rows(MOBILE_ROW, mobileFields);
    await scan(html, rows, gallery);
    posts = rows.rows.map((row) => mobileEntry(target, row)).filter((entry) => entry !== undefined);
  } else {
    const rows = new Rows(DESKTOP_ROW, desktopFields);
    await scan(html, rows, gallery);
    posts = rows.rows.map(desktopEntry).filter((entry) => entry !== undefined);
  }

  if (posts.length === 0) {
    throw new ParseError('gallery list not found; the layout changed or the gallery is private');
  }

  return {
    board: target.board,
    galleryId: target.id,
    galleryName: gallery.read(target.id),
    posts,
    url,
  };
}
