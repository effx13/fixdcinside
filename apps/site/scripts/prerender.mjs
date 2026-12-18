// Renders the React app into dist/index.html so the deployed page is plain
// HTML that crawlers can read; the client bundle then hydrates it.
import { readFile, rm, writeFile } from 'node:fs/promises';

const PLACEHOLDER = '<!--app-->';
const ssrDir = new URL('../node_modules/.prerender/', import.meta.url);
const page = new URL('../dist/index.html', import.meta.url);

const { render } = await import(new URL('entry-server.js', ssrDir).href);
const html = await readFile(page, 'utf8');
if (!html.includes(PLACEHOLDER)) throw new Error(`dist/index.html has no ${PLACEHOLDER} placeholder`);

await writeFile(
  page,
  html.replace(PLACEHOLDER, () => render()),
);
await rm(ssrDir, { recursive: true });
