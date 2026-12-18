import { DC_ORIGIN } from '../constants';
import type { GalleryList, ListEntry, ListTarget } from '../types';
import { GalleryName } from './gallery';
import { ParseError } from './post';
import { attributes, Every, First, type Part, scan } from './scan';
import { normalizeWhitespace, parseCount } from './text';

// Real posts are rows with a `data-no`. The survey, interview and ad rows
// dcinside mixes into the same table have none, so this drops them.
const ROW = '.gall_list tbody tr.ub-content[data-no]';

const cell = (selector: string) => `${ROW} ${selector}`;

class Row {
  readonly fields = {
    link: new First(cell('.gall_tit a')),
    bold: new Every(cell('.gall_tit a b')),
    writer: new First(cell('.gall_writer')),
    views: new First(cell('.gall_count')),
    upvotes: new First(cell('.gall_recommend')),
    comments: new First(cell('.reply_num')),
    date: new First(cell('.gall_date')),
  };

  constructor(readonly attrs: Record<string, string>) {}

  entry(): ListEntry | undefined {
    const { link, bold, writer, views, upvotes, comments, date } = this.fields;
    const no = this.attrs['data-no'];
    const href = link.attr('href');
    const title = normalizeWhitespace(bold.texts.at(-1) || link.text);
    if (!no || !href || !title) return undefined;

    const type = this.attrs['data-type'];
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
    };
  }
}

const FIELD_NAMES = [
  'link',
  'bold',
  'writer',
  'views',
  'upvotes',
  'comments',
  'date',
] as const satisfies (keyof Row['fields'])[];

/** Every post row. Each field handler forwards to the row that is open. */
class Rows implements Part {
  readonly rows: Row[] = [];

  register(rewriter: HTMLRewriter): HTMLRewriter {
    rewriter.on(ROW, { element: (el) => void this.rows.push(new Row(attributes(el))) });
    const blank = new Row({});
    for (const name of FIELD_NAMES) {
      rewriter.on(blank.fields[name].selector, {
        element: (el) => this.rows.at(-1)?.fields[name].element(el),
        text: (chunk) => this.rows.at(-1)?.fields[name].content(chunk),
      });
    }
    return rewriter;
  }
}

export async function parseList(html: string, target: ListTarget, url: string): Promise<GalleryList> {
  const rows = new Rows();
  const gallery = new GalleryName();
  await scan(html, rows, gallery);

  if (rows.rows.length === 0) {
    throw new ParseError('gallery list not found; the layout changed or the gallery is private');
  }

  return {
    board: target.board,
    galleryId: target.id,
    galleryName: gallery.read(target.id),
    posts: rows.rows.map((row) => row.entry()).filter((entry) => entry !== undefined),
    url,
  };
}
