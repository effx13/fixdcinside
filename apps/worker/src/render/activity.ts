import type { Post } from '../types';
import { escapeHtml } from '../util/html';
import { authorLabel, embeddableMedia, fullTitle, proxiedUrl, statsLine } from './format';

/**
 * A Mastodon API v1 status. Discord fetches one when a page offers an
 * `application/activity+json` alternate link, and its Mastodon renderer is the
 * only embed layout with an author avatar, several attachments and a footer
 * carrying the site icon and timestamp. FxEmbed relies on the same trick.
 */

interface Attachment {
  id: string;
  type: 'image' | 'video';
  url: string;
  preview_url: string | null;
  remote_url: null;
  preview_remote_url: null;
  text_url: null;
  // dcinside stores a file hash in alt, so there is never a real caption.
  description: null;
  meta?: { original: { width: number; height: number } };
}

function attachments(post: Post, origin: string): Attachment[] {
  return embeddableMedia(post)
    .slice(0, 4)
    .map((item, index) => ({
      id: `${post.no}${index}`,
      type: item.kind === 'video' ? 'video' : 'image',
      url: proxiedUrl(origin, item.url),
      preview_url: item.thumbnail ? proxiedUrl(origin, item.thumbnail) : null,
      remote_url: null,
      preview_remote_url: null,
      text_url: null,
      description: null,
      ...(item.width && item.height
        ? { meta: { original: { width: item.width, height: item.height } } }
        : {}),
    }));
}

// Mastodon has no field for view counts, so the counters go in the content.
function content(post: Post): string {
  const paragraphs = post.text
    .split('\n\n')
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeHtml(block).replaceAll('\n', '<br>')}</p>`);

  return [`<p><b>${escapeHtml(fullTitle(post))}</b></p>`, ...paragraphs, `<p>${statsLine(post)}</p>`].join(
    '',
  );
}

// Mastodon usernames are handles. A Korean nickname with spaces belongs in
// display_name only.
function handle(post: Post): string {
  const raw = post.author.uid ?? post.galleryId;
  return raw.replace(/[^A-Za-z0-9_.-]/g, '') || post.galleryId;
}

export function renderActivity(post: Post, origin: string, brand: string) {
  // Mastodon clients expect UTC with a trailing Z, not a +09:00 offset.
  const created = new Date(post.createdAt ?? Date.now()).toISOString();
  const galleryUrl = post.url.replace(/\/board\/view\/.*$/, `/board/lists/?id=${post.galleryId}`);
  const avatar = `${origin}/icon-64.png`;

  return {
    id: post.no,
    url: post.url,
    uri: post.url,
    created_at: created,
    edited_at: null,
    reblog: null,
    in_reply_to_id: null,
    in_reply_to_account_id: null,
    language: 'ko',
    content: content(post),
    spoiler_text: '',
    visibility: 'public',
    application: { name: brand, website: null },
    media_attachments: attachments(post, origin),
    account: {
      id: post.author.uid ?? post.galleryId,
      display_name: authorLabel(post),
      username: handle(post),
      acct: handle(post),
      url: galleryUrl,
      uri: galleryUrl,
      created_at: created,
      locked: false,
      bot: false,
      discoverable: true,
      indexable: false,
      group: false,
      avatar,
      avatar_static: avatar,
      header: avatar,
      header_static: avatar,
      followers_count: 0,
      following_count: 0,
      statuses_count: 0,
      hide_collections: false,
      noindex: false,
      emojis: [],
      roles: [],
      fields: [],
    },
    mentions: [],
    tags: [],
    emojis: [],
    card: null,
    poll: null,
    // Discord renders these as its own Replies and Favorites rows, which would
    // repeat the counters already in the content.
    replies_count: 0,
    reblogs_count: 0,
    favourites_count: 0,
  };
}
