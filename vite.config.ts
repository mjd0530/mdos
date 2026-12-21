import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import { contentPlugin } from './build/content-plugin.ts';
import { cspPlugin } from './build/csp-plugin.ts';

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string };

// https://vite.dev/config/
export default defineConfig({
  // Where the site is served from: '/' at os.mikedemar.com (D-013). BASE_PATH stays as an
  // escape hatch for serving from a subpath, e.g. a fork's username.github.io/mdos/.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), contentPlugin(), cspPlugin()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'build/**/*.test.ts'],
    passWithNoTests: true,
  },
});
