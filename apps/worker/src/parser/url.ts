import { BOARD_PREFIX, DC_ORIGIN, FORWARDED_PARAMS } from '../constants';
import type { BoardKind, Target } from '../types';

const PREFIXED_BOARDS = new Set<string>(['mgallery', 'mini', 'person']);

const isPrefixedBoard = (segment: string | undefined): segment is BoardKind =>
  segment !== undefined && PREFIXED_BOARDS.has(segment);

// The worker's own routes, which would otherwise read as shorthand gallery
// links (`/media` as the gallery "media"). Paths with a dot never match a
// gallery id, so files like /robots.txt need no entry.
const RESERVED_PATHS = new Set(['api', 'media', 'oembed', 'users']);

function pickExtra(params: URLSearchParams): Record<string, string> {
  const extra: Record<string, string> = {};
  for (const key of FORWARDED_PARAMS) {
    const value = params.get(key);
    if (value) extra[key] = value;
  }
  return extra;
}

// Discord requests a spoilered link with the closing `||` still attached, so
// `||https://.../sff/1||` arrives as `/sff/1||`. Nothing on dcinside ends in a
// pipe, so trailing ones can go.
function stripSpoiler(url: URL): URL {
  const href = url.href.replace(/(?:\||%7C)+$/i, '');
  return href === url.href ? url : new URL(href);
}

/**
 * Turn an incoming request URL into a dcinside target.
 *
 * Accepts every shape a user might paste after swapping the host:
 *   /board/view/?id=cat&no=1                 (gall.dcinside.com)
 *   /list.php?id=cat&no=1                    (old gall.dcinside.com)
 *   /mgallery/board/view/?id=sff&no=1        (minor gallery)
 *   /mini/board/lists/?id=x                  (mini gallery)
 *   /board/sff/1719767                       (m.dcinside.com)
 *   /board/sff                               (m.dcinside.com list)
 *   /mini/x/1                                (m.dcinside.com mini gallery)
 *   /sff/1719767                             (shorthand)
 *   /sff                                     (shorthand list)
 */
export function parseTarget(raw: URL): Target | null {
  const url = stripSpoiler(raw);
  const segments = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const first = segments[0];
  if (first === undefined || RESERVED_PATHS.has(first)) return null;

  let board: BoardKind = 'gall';
  if (isPrefixedBoard(first)) {
    board = first;
    segments.shift();
  }

  const extra = pickExtra(url.searchParams);

  // Query-string form: /board/view/?id=&no= and /board/lists/?id=
  if (segments[0] === 'board' && (segments[1] === 'view' || segments[1] === 'lists')) {
    const id = url.searchParams.get('id');
    if (!id) return null;
    if (segments[1] === 'lists') return { kind: 'list', board, id, extra };
    const no = url.searchParams.get('no');
    if (!no || !/^\d+$/.test(no)) return null;
    return { kind: 'post', board, id, no, extra };
  }

  // The pre-2018 `/list.php?id=&no=`, which dcinside still redirects.
  if (segments.length === 1 && segments[0] === 'list.php') {
    const id = url.searchParams.get('id');
    if (!id) return null;
    const no = url.searchParams.get('no');
    if (!no) return { kind: 'list', board, id, extra };
    return /^\d+$/.test(no) ? { kind: 'post', board, id, no, extra } : null;
  }

  // Path form, with or without the leading `board` segment.
  const rest = segments[0] === 'board' ? segments.slice(1) : segments;
  const [id, no] = rest;
  if (!id || !/^[A-Za-z0-9_]+$/.test(id)) return null;
  if (rest.length === 1) return { kind: 'list', board, id, extra };
  if (rest.length === 2 && no && /^\d+$/.test(no)) return { kind: 'post', board, id, no, extra };
  return null;
}

/** The dcinside URL a target points at - what we fetch and where humans get redirected. */
export function buildDcUrl(target: Target): string {
  const prefix = BOARD_PREFIX[target.board];
  const page = target.kind === 'post' ? 'view' : 'lists';
  const url = new URL(`${DC_ORIGIN}${prefix}/board/${page}/`);
  url.searchParams.set('id', target.id);
  if (target.kind === 'post') url.searchParams.set('no', target.no);
  for (const [key, value] of Object.entries(target.extra)) url.searchParams.set(key, value);
  return url.toString();
}

/** Canonical URL without paging/search noise, for og:url and cache keys. */
export function canonicalDcUrl(target: Target): string {
  return buildDcUrl({ ...target, extra: {} });
}

// Subdomains whose pages this worker turns into embeds. Swapping the domain on
// any other dcinside address (search, gallog, dccon, ...) still works: it gets
// redirected to the same address on dcinside.
const EMBEDDABLE_SUBDOMAINS = new Set(['gall', 'm']);

export interface Mirror {
  /** The same address on dcinside, e.g. https://search.dcinside.com/combine/q/x. */
  url: string;
  embeddable: boolean;
}

/**
 * For a request to `<sub>.<brandHost>`, the dcinside address it mirrors. Null
 * for the bare domain and for hosts that are not ours (workers.dev, localhost).
 */
export function mirrorOf(raw: URL, brandHost: string): Mirror | null {
  const suffix = `.${brandHost}`;
  if (!raw.hostname.endsWith(suffix)) return null;
  const sub = raw.hostname.slice(0, -suffix.length);
  if (!sub || sub === 'www') return null;
  const url = stripSpoiler(raw);
  return {
    url: `https://${sub}.dcinside.com${url.pathname}${url.search}`,
    embeddable: EMBEDDABLE_SUBDOMAINS.has(sub),
  };
}
