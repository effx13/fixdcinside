import { MAX_EMBED_DESCRIPTION } from '../constants';
import { pickCover } from '../parser/media';
import { truncate } from '../parser/text';
import type { GalleryList, Post } from '../types';
import { encodeSnowcode } from '../util/snowcode';
import { authorLabel, embeddableMedia, fullTitle, proxiedUrl, statsLine } from './format';
import { listPage, postPage } from './templates';

// The coloured bar on the left of a Discord embed.
const THEME_COLOR = '#3b4890';

export interface EmbedContext {
  env: Env;
  origin: string;
  /** Serve Discord the activity link instead of Open Graph media. See isDiscord. */
  activity: boolean;
}

/**
 * Discord turns the oEmbed `author_name` into the line above the title and
 * `provider_name` into the footer. og:site_name alone gets neither.
 */
function oembedUrl(origin: string, author: string, title: string, url: string): string {
  return `${origin}/oembed?${new URLSearchParams({ author, title, url }).toString()}`;
}

/** The image a crawler will ask for right after the page. See prefetchMedia. */
export function embedCoverUrl(post: Post): string | undefined {
  return pickCover(embeddableMedia(post))?.url;
}

export async function renderPostEmbed(post: Post, ctx: EmbedContext): Promise<string> {
  const media = embeddableMedia(post);
  const cover = pickCover(media);
  const video = cover?.kind === 'video' ? cover : undefined;
  // A video card replaces the image card, so only one of them is emitted.
  const lead = video ? undefined : media.find((item) => item.kind === 'image' || item.kind === 'dccon');

  // Discord gets no media tags at all: given an og:image it stops at its own
  // link embed and never follows the activity link.
  if (ctx.activity) {
    return String(
      await postPage({
        ...common(post, ctx),
        twitterCard: 'summary',
        // Discord only reads the id off the end of this path and then calls
        // /api/v1/statuses/{id}, so the id has to say which post to load.
        activityUrl: `${ctx.origin}/users/${post.galleryId}/statuses/${encodeSnowcode({
          b: post.board,
          g: post.galleryId,
          n: post.no,
        })}`,
      }),
    );
  }

  return String(
    await postPage({
      ...common(post, ctx),
      twitterCard: video ? 'player' : lead ? 'summary_large_image' : 'summary',
      video: video && {
        url: proxiedUrl(ctx.origin, video.url),
        width: video.width ?? 1280,
        height: video.height ?? 720,
      },
      image: lead && { url: proxiedUrl(ctx.origin, lead.url), width: lead.width, height: lead.height },
    }),
  );
}

function common(post: Post, ctx: EmbedContext) {
  return {
    origin: ctx.origin,
    url: post.url,
    title: fullTitle(post),
    description: truncate(post.text, MAX_EMBED_DESCRIPTION) || statsLine(post),
    siteName: ctx.env.BRAND_NAME,
    themeColor: THEME_COLOR,
    oembedUrl: oembedUrl(
      ctx.origin,
      `${authorLabel(post)} · ${post.galleryName} · ${statsLine(post)}`,
      fullTitle(post),
      post.url,
    ),
  };
}

export async function renderListEmbed(list: GalleryList, ctx: EmbedContext): Promise<string> {
  const posts = list.posts.filter((entry) => !entry.notice).slice(0, 6);
  const lines = posts.map(
    (entry) => `· ${truncate(entry.title, 46)}  💬${entry.commentCount} 👍${entry.upvotes}`,
  );
  const noticeCount = list.posts.filter((entry) => entry.notice).length;

  return String(
    await listPage({
      origin: ctx.origin,
      url: list.url,
      title: list.galleryName,
      description: truncate(lines.join('\n'), 600) || `${list.galleryName}에 표시할 글이 없습니다.`,
      siteName: ctx.env.BRAND_NAME,
      themeColor: THEME_COLOR,
      oembedUrl: oembedUrl(
        ctx.origin,
        `${list.galleryName} · 글 ${posts.length}개 · 공지 ${noticeCount}개`,
        list.galleryName,
        list.url,
      ),
    }),
  );
}

export function renderOembed(params: URLSearchParams, env: Env) {
  return {
    version: '1.0',
    // "rich" is what makes Discord render the provider as a footer.
    type: 'rich',
    title: params.get('title') ?? env.BRAND_NAME,
    author_name: params.get('author') ?? '',
    author_url: params.get('url') ?? `https://${env.BRAND_HOST}`,
    provider_name: env.BRAND_NAME,
    provider_url: env.REPO_URL,
  };
}
