import { decodeHTML } from 'entities';

import type { Media } from '../types';
import { absoluteUrl, dimension, embedFrom, mp4FromHandler } from './media';
import { attributes, hasEndTag } from './scan';
import { normalizeWhitespace } from './text';

// Tags whose boundaries become line breaks in the flattened text.
const BLOCK_TAGS = new Set(['div', 'p', 'li', 'tr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote']);
// Tags whose contents are never post text.
const SKIP_TAGS = new Set(['script', 'style', 'noscript', 'iframe']);

/**
 * A post body, flattened to plain text with its media pulled out in document
 * order. dcinside writes posts as a soup of <div>s and <br>s, so block
 * boundaries are the only structure worth keeping.
 *
 * Media comes in four shapes:
 *   - photos: <img src="//dcimgN.dcinside.co.kr/viewimage.php?...">
 *   - dccons: <img class="written_dccon"> or <video class="written_dccon">
 *   - videos: <video><source src="...mp4"></video>, sometimes only in an
 *     inline onmousedown handler
 *   - embeds: <iframe src="youtube/...">
 */
export class PostBody {
  readonly media: Media[] = [];
  private raw: string[] = [];
  private seen = new Set<string>();
  private state: 'before' | 'inside' | 'after' = 'before';
  private skipDepth = 0;
  private video: { attrs: Record<string, string>; source?: string } | undefined;

  constructor(readonly selector: string) {}

  get found(): boolean {
    return this.state !== 'before';
  }

  get text(): string {
    return normalizeWhitespace(decodeHTML(this.raw.join('')));
  }

  register(rewriter: HTMLRewriter): HTMLRewriter {
    const inside = () => this.state === 'inside';
    return rewriter
      .on(this.selector, {
        element: (el) => {
          if (this.state !== 'before') return;
          this.state = 'inside';
          el.onEndTag(() => {
            this.state = 'after';
          });
        },
        text: (chunk) => {
          if (inside() && this.skipDepth === 0) this.raw.push(chunk.text);
        },
      })
      .on(`${this.selector} *`, {
        element: (el) => {
          if (inside()) this.structure(el);
        },
      })
      .on(`${this.selector} img`, {
        element: (el) => {
          if (inside()) this.image(attributes(el));
        },
      })
      .on(`${this.selector} iframe`, {
        element: (el) => {
          if (inside()) this.push(embedFrom(absoluteUrl(el.getAttribute('src') ?? undefined)));
        },
      })
      .on(`${this.selector} video`, {
        element: (el) => {
          if (!inside()) return;
          this.video = { attrs: attributes(el) };
          el.onEndTag(() => this.endVideo());
        },
      })
      .on(`${this.selector} video source`, {
        element: (el) => {
          if (inside() && this.video) this.video.source ??= attributes(el).src;
        },
      });
  }

  private structure(el: Element): void {
    const name = el.tagName;
    if (name === 'br') {
      this.raw.push('\n');
    } else if (SKIP_TAGS.has(name) && hasEndTag(el)) {
      this.skipDepth++;
      el.onEndTag(() => {
        this.skipDepth--;
      });
    } else if (BLOCK_TAGS.has(name)) {
      this.raw.push('\n');
      el.onEndTag(() => {
        this.raw.push('\n');
      });
    }
  }

  private push(item: Media | null): void {
    if (!item || this.seen.has(item.url)) return;
    this.seen.add(item.url);
    this.media.push(item);
  }

  private image(attrs: Record<string, string>): void {
    // The mobile layout lazy-loads: `src` is a placeholder on nstatic and the
    // real URL sits in `data-original`.
    const src =
      absoluteUrl(attrs['data-original']) ?? absoluteUrl(attrs['data-src']) ?? absoluteUrl(attrs.src);
    // Spacers and UI sprites live on nstatic and are never post content.
    if (!src || src.includes('nstatic.dcinside.com')) return;
    this.push({
      kind: isDccon(attrs) ? 'dccon' : 'image',
      url: src,
      width: dimension(attrs.width),
      height: dimension(attrs.height),
      alt: attrs.alt || undefined,
    });
  }

  private endVideo(): void {
    const video = this.video;
    this.video = undefined;
    if (!video) return;
    const { attrs } = video;
    const src =
      absoluteUrl(attrs['data-original']) ??
      absoluteUrl(attrs.src) ??
      absoluteUrl(video.source) ??
      mp4FromHandler(attrs.onmousedown);
    if (!src) return;
    this.push({
      kind: isDccon(attrs) ? 'dccon' : 'video',
      url: src,
      thumbnail: absoluteUrl(attrs.poster) ?? undefined,
      width: dimension(attrs.width),
      height: dimension(attrs.height),
    });
  }
}

const isDccon = (attrs: Record<string, string>) =>
  (attrs.class ?? '').includes('dccon') || (attrs.src ?? '').includes('dccon.php');
