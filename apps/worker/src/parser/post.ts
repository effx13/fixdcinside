import type { Author, Post, PostTarget } from '../types';
import { PostBody } from './body';
import { GalleryName } from './gallery';
import { Every, First, scan } from './scan';
import { normalizeWhitespace, parseCount } from './text';

export class ParseError extends Error {
  override name = 'ParseError';
}

/** dcinside prints wall-clock Seoul time; pin the offset so it is a real instant. */
function toIso(raw: string | undefined): string | undefined {
  const match = raw?.match(/(\d{4})[.\-/](\d{2})[.\-/](\d{2})[ T]+(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return undefined;
  const [, y, mo, d, h, mi, s] = match;
  return `${y}-${mo}-${d}T${h}:${mi}:${s ?? '00'}+09:00`;
}

function author(nick: string, uid: string | undefined, ip: string | undefined): Author {
  return {
    nick: nick.trim() || '익명',
    uid: uid?.trim() || undefined,
    ip: ip?.trim() || undefined,
    fixed: Boolean(uid?.trim()),
  };
}

const text = (field: First) => normalizeWhitespace(field.text);

export function parsePost(
  html: string,
  target: PostTarget,
  url: string,
  layout: 'desktop' | 'mobile',
): Promise<Post> {
  return layout === 'mobile' ? parseMobile(html, target, url) : parseDesktop(html, target, url);
}

async function parseDesktop(html: string, target: PostTarget, url: string): Promise<Post> {
  const head = '.gallview_head';
  const title = new First(`${head} .title_subject`);
  const headText = new First(`${head} .title_headtext`);
  const writer = new First(`${head} .gall_writer`);
  const date = new First(`${head} .gall_date`);
  const views = new First(`${head} .gall_count`);
  const comments = new First(`${head} .gall_comment`);
  const upInHead = new First(`${head} .gall_reply_num`);
  const up = new First(`#recommend_view_up_${target.no}`);
  const down = new First(`#recommend_view_down_${target.no}`);
  const body = new PostBody('.write_div');
  const gallery = new GalleryName();

  await scan(html, title, headText, writer, date, views, comments, upInHead, up, down, body, gallery);

  if (!text(title)) throw new ParseError('post title not found; the layout changed or the post was deleted');

  return {
    board: target.board,
    galleryId: target.id,
    galleryName: gallery.read(target.id),
    no: target.no,
    title: text(title),
    headText: text(headText) || undefined,
    author: author(writer.attr('data-nick') ?? '', writer.attr('data-uid'), writer.attr('data-ip')),
    createdAt: toIso(date.attr('title') ?? date.text),
    views: parseCount(views.text),
    upvotes: parseCount(up.text || upInHead.text),
    downvotes: parseCount(down.text),
    commentCount: parseCount(comments.text),
    text: body.text,
    media: body.media,
    url,
  };
}

async function parseMobile(html: string, target: PostTarget, url: string): Promise<Post> {
  const head = '.gallview-tit-box';
  const title = new First(`${head} .tit`);
  const nick = new First(`${head} .nick`);
  const ip = new First(`${head} .ip`);
  const gallog = new First(`${head} a[href^="/gallog/"]`);
  const headInfo = new Every(`${head} .ginfo2 li`);
  const info = new Every('.ginfo2 li');
  const galleryName = new First('.gnb-gall-tit, .tit-gall');
  const up = new First('#recomm_btn, .recomm-list .up_num, .btn_recom_up .num');
  const down = new First('#nonrecomm_btn, .recomm-list .down_num, .btn_recom_down .num');
  const comments = new First('.ginfo2 .btn-commentgo .point-red, .comment-tit .num, .cmt-tit .num');
  const body = new PostBody('.thum-txtin');

  await scan(html, title, nick, ip, gallog, headInfo, info, galleryName, up, down, comments, body);

  const raw = text(title);
  if (!raw) throw new ParseError('post title not found; the layout changed or the post was deleted');

  // The mobile layout folds 말머리 into the title: "[일반] 제목".
  const split = raw.match(/^(\[[^\]]{1,12}\])\s*(.*)$/s);

  return {
    board: target.board,
    galleryId: target.id,
    galleryName: text(galleryName) || target.id,
    no: target.no,
    title: split?.[2]?.trim() || raw,
    headText: split?.[1],
    author: author(
      text(nick),
      gallog.attr('href')?.replace('/gallog/', ''),
      text(ip).replace(/[()]/g, '') || undefined,
    ),
    createdAt: toIso(headInfo.texts[1]),
    views: parseCount(info.texts.find((item) => item.includes('조회'))),
    upvotes: parseCount(up.text),
    downvotes: parseCount(down.text),
    commentCount: parseCount(comments.text),
    text: body.text,
    media: body.media,
    url,
  };
}
