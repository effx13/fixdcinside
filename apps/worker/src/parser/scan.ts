import { decodeHTML, decodeHTMLAttribute } from 'entities';

/**
 * Small building blocks over HTMLRewriter.
 *
 * HTMLRewriter streams events in document order and hands over text and
 * attributes exactly as written, entities included, so everything here decodes
 * on the way out.
 */

// Elements with no end tag; calling onEndTag on one throws.
const VOID = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);

export const hasEndTag = (el: Element) => !VOID.has(el.tagName);

export function attributes(el: Element): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name = '', value = ''] of el.attributes) out[name] = decodeHTMLAttribute(value);
  return out;
}

/** The first element matching a selector: its attributes and its text. */
export class First {
  attrs: Record<string, string> | undefined;
  private raw = '';
  private open = false;
  private skipDepth = 0;

  constructor(
    readonly selector: string,
    /** Descendants whose text does not count, e.g. screen-reader labels. */
    readonly skip: string[] = [],
  ) {}

  get found(): boolean {
    return this.attrs !== undefined;
  }

  get text(): string {
    return decodeHTML(this.raw);
  }

  attr(name: string): string | undefined {
    return this.attrs?.[name];
  }

  readonly element = (el: Element): void => {
    if (this.attrs) return;
    this.attrs = attributes(el);
    if (!hasEndTag(el)) return;
    this.open = true;
    el.onEndTag(() => {
      this.open = false;
    });
  };

  readonly content = (chunk: Text): void => {
    if (this.open && this.skipDepth === 0) this.raw += chunk.text;
  };

  register(rewriter: HTMLRewriter): HTMLRewriter {
    rewriter.on(this.selector, { element: this.element, text: this.content });
    for (const inner of this.skip) {
      rewriter.on(`${this.selector} ${inner}`, {
        element: (el) => {
          if (!this.open || !hasEndTag(el)) return;
          this.skipDepth++;
          el.onEndTag(() => {
            this.skipDepth--;
          });
        },
      });
    }
    return rewriter;
  }
}

/** The text of every element matching a selector, in document order. */
export class Every {
  private raw: string[] = [];
  private depth = 0;

  constructor(readonly selector: string) {}

  get texts(): string[] {
    return this.raw.map((raw) => decodeHTML(raw));
  }

  readonly element = (el: Element): void => {
    this.raw.push('');
    if (!hasEndTag(el)) return;
    this.depth++;
    el.onEndTag(() => {
      this.depth--;
    });
  };

  readonly content = (chunk: Text): void => {
    if (this.depth > 0) this.raw[this.raw.length - 1] += chunk.text;
  };

  register(rewriter: HTMLRewriter): HTMLRewriter {
    return rewriter.on(this.selector, { element: this.element, text: this.content });
  }
}

export interface Part {
  register(rewriter: HTMLRewriter): HTMLRewriter;
}

export async function scan(html: string, ...parts: Part[]): Promise<void> {
  const rewriter = parts.reduce((acc, part) => part.register(acc), new HTMLRewriter());
  await rewriter.transform(new Response(html)).arrayBuffer();
}
