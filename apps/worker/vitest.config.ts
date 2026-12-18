import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// Tests run inside workerd, so HTMLRewriter and the rest of the Workers APIs
// are the real ones, configured from wrangler.jsonc.
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        // LIVE=1 runs the smoke tests against the real dcinside.
        bindings: { LIVE: process.env.LIVE ?? '' },
      },
    }),
  ],
  test: {
    include: ['test/**/*.test.ts'],
  },
});
