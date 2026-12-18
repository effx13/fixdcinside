import type { Media } from '../types';

export function absoluteUrl(url: string | undefined): string | null {
  const trimmed = url?.trim();
  if (!trimmed || trimmed.startsWith('data:')) return null;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.startsWith('http://')) return `https://${trimmed.slice(7)}`;
  return trimmed.startsWith('https://') ? trimmed : null;
}

export function dimension(value: string | undefined): number | undefined {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

/** dcinside hides the real mp4 in `mp4_overlay_dccon(this, 'https://...mp4')`. */
export function mp4FromHandler(handler: string | undefined): string | null {
  const match = handler?.match(/https?:\/\/[^'"\s)]+/);
  return match ? absoluteUrl(match[0]) : null;
}

export function embedFrom(url: string | null): Media | null {
  if (!url || !/youtube\.com|youtu\.be|dailymotion|vimeo|tv\.naver|dcinside/.test(url)) return null;
  return { kind: 'embed', url };
}

/**
 * Whether this is an attachment rather than page furniture. Uploads always go
 * through `viewimage.php` (photos) or `dccon.php` (stickers). Anything else on
 * a dcinside host is chrome, most notably `_upload/img/noimage.gif`, the
 * placeholder dcinside shows for an attachment it can no longer serve.
 */
export function isContentMedia(media: Media): boolean {
  return /\/(viewimage|dccon)\.php/.test(media.url);
}

const area = (media: Media) => (media.width && media.height ? media.width * media.height : 0);

/**
 * The image an embed should lead with: a real photo beats a sticker, and a
 * photo known to be large beats a banner that happens to come first.
 */
export function pickCover(media: Media[]): Media | undefined {
  const content = media.filter(isContentMedia);
  const photos = content.filter((item) => item.kind === 'image');
  const largest = photos.toSorted((a, b) => area(b) - area(a))[0];
  if (largest && area(largest) > 0) return largest;
  return photos[0] ?? content.find((item) => item.kind === 'video') ?? content[0];
}
