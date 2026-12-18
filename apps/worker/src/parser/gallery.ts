import { First } from './scan';
import { normalizeWhitespace } from './text';

// The minor/mini/person badge carries a screen-reader label ("마이너") inside the
// heading link, so the raw text reads "SFF 갤러리마이너".
const BADGE = '.pagehead_titicon .blind';
const NOT_NAME = ['.blind', '.pagehead_titicon', '.sp_img', 'script', 'style'];

/**
 * The gallery name from a page header, with the badge folded back in: "SFF 마이너 갤러리".
 * The mobile header drops the trailing "갤러리" and keeps the badge beside the link.
 */
export class GalleryName {
  private heading = new First('.page_head h2 a', NOT_NAME);
  private headingBadge = new First(`.page_head h2 a ${BADGE}`);
  private fallback = new First('.fs_gallname', NOT_NAME);
  private fallbackBadge = new First(`.fs_gallname ${BADGE}`);
  private mobile = new First('.gall-tit-box .gall-tit-lnk');
  private mobileBadge = new First('.gall-tit-box .mgall-tit .blind');

  register(rewriter: HTMLRewriter): HTMLRewriter {
    for (const part of [
      this.heading,
      this.headingBadge,
      this.fallback,
      this.fallbackBadge,
      this.mobile,
      this.mobileBadge,
    ])
      part.register(rewriter);
    return rewriter;
  }

  read(fallback: string): string {
    const [source, badgeSource] = this.heading.found
      ? [this.heading, this.headingBadge]
      : this.fallback.found
        ? [this.fallback, this.fallbackBadge]
        : [this.mobile, this.mobileBadge];
    let name = normalizeWhitespace(source.text);
    if (!name) return fallback;
    if (!name.endsWith('갤러리')) name += ' 갤러리';
    const badge = normalizeWhitespace(badgeSource.text);
    return badge && !name.includes(badge) ? name.replace(/갤러리$/, `${badge} 갤러리`) : name;
  }
}
