import { html } from 'hono/html';

/**
 * Embed pages. Each one is a few meta tags for crawlers plus a refresh for
 * anyone who lands on it in a browser. `html` escapes every interpolated value.
 */

export const ICON_PNG_SIZES = [16, 24, 32, 48, 64];

interface Common {
  origin: string;
  url: string;
  title: string;
  description: string;
  siteName: string;
  themeColor: string;
  oembedUrl: string;
}

export interface PostPage extends Common {
  twitterCard: 'summary' | 'summary_large_image' | 'player';
  video?: { url: string; width: number; height: number };
  image?: { url: string; width?: number; height?: number };
  activityUrl?: string;
}

const head = (page: Common) => html`
  <meta charset="utf-8">
  <title>${page.title}</title>
  <meta property="og:url" content="${page.url}">
  <meta property="og:title" content="${page.title}">
  <meta property="og:description" content="${page.description}">
  <meta property="og:site_name" content="${page.siteName}">
  <meta name="theme-color" content="${page.themeColor}">
  <link rel="icon" href="${page.origin}/icon.svg" type="image/svg+xml" sizes="any">
  ${ICON_PNG_SIZES.map(
    (size) =>
      html`<link rel="icon" href="${page.origin}/icon-${size}.png" type="image/png" sizes="${size}x${size}">`,
  )}
  <link rel="icon" href="${page.origin}/favicon.ico" type="image/x-icon" sizes="32x32">
  <link rel="apple-touch-icon" href="${page.origin}/icon-64.png">
  <link rel="alternate" type="application/json+oembed" href="${page.oembedUrl}" title="${page.title}">
`;

const tail = (page: Common) => html`
  <link rel="canonical" href="${page.url}">
  <meta http-equiv="refresh" content="0; url=${page.url}">
`;

const document = (headContent: unknown, page: Common) =>
  html`<!doctype html>
    <html lang="ko">
      <head>
        ${headContent}
      </head>
      <body>
        <a href="${page.url}">디시인사이드에서 보기</a>
      </body>
    </html>`;

// No og:type unless there is a video: with og:type="article" Discord switches
// to its article layout, which drops the footer.
const videoTags = ({ url, width, height }: NonNullable<PostPage['video']>) => html`
  <meta property="og:type" content="video.other">
  <meta property="og:video" content="${url}">
  <meta property="og:video:url" content="${url}">
  <meta property="og:video:secure_url" content="${url}">
  <meta property="og:video:type" content="video/mp4">
  <meta property="og:video:width" content="${width}">
  <meta property="og:video:height" content="${height}">
  <meta name="twitter:player" content="${url}">
  <meta name="twitter:player:stream" content="${url}">
  <meta name="twitter:player:stream:content_type" content="video/mp4">
  <meta name="twitter:player:width" content="${width}">
  <meta name="twitter:player:height" content="${height}">
`;

const imageTags = ({ url, width, height }: NonNullable<PostPage['image']>) => html`
  <meta property="og:image" content="${url}">
  ${
    width && height
      ? html`<meta property="og:image:width" content="${width}">
          <meta property="og:image:height" content="${height}">`
      : ''
  }
  <meta name="twitter:image" content="${url}">
`;

export const postPage = (page: PostPage) =>
  document(
    html`${head(page)}
      <meta name="twitter:card" content="${page.twitterCard}">
      ${page.video ? videoTags(page.video) : ''} ${page.image ? imageTags(page.image) : ''}
      ${
        page.activityUrl
          ? html`<link rel="alternate" type="application/activity+json" href="${page.activityUrl}">`
          : ''
      }
      ${tail(page)}`,
    page,
  );

export const listPage = (page: Common) =>
  document(
    html`${head(page)}
      <meta name="twitter:card" content="summary">
      ${tail(page)}`,
    page,
  );
