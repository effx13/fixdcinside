import { encodeMediaUrl, isAllowedMediaUrl } from '../fetcher/media';
import { isContentMedia } from '../parser/media';
import type { Media, Post } from '../types';

export function authorLabel(post: Post): string {
  const { nick, ip, fixed } = post.author;
  return !fixed && ip ? `${nick} (${ip})` : nick;
}

/** The title as the gallery shows it, 말머리 first: "[성과🎉] 제목". */
export function fullTitle(post: Post): string {
  return post.headText ? `${post.headText} ${post.title}` : post.title;
}

const count = (n: number) => n.toLocaleString('ko-KR');

export function statsLine(post: Post): string {
  const parts = [`👁️ ${count(post.views)}`, `👍 ${count(post.upvotes)}`];
  if (post.downvotes > 0) parts.push(`👎 ${count(post.downvotes)}`);
  parts.push(`💬 ${count(post.commentCount)}`);
  return parts.join('   ');
}

/**
 * Attachments worth putting in an embed. Old posts sometimes hotlink images
 * from other sites, which the media proxy refuses to fetch.
 */
export function embeddableMedia(post: Post): Media[] {
  return post.media.filter((item) => isContentMedia(item) && isAllowedMediaUrl(item.url));
}

export function proxiedUrl(origin: string, url: string): string {
  return `${origin}/media/${encodeMediaUrl(url)}`;
}
