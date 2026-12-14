import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

/**
 * Injects the list of built files into dist/sw.js so the service worker can
 * precache the whole app shell. The cache version is a hash of all files, so
 * every new build produces a new cache and old caches are removed.
 */
function serviceWorkerPrecache(): Plugin {
  let outDir = 'dist';
  return {
    name: 'routine-sw-precache',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
          const full = join(dir, name);
          if (statSync(full).isDirectory()) walk(full);
          else files.push(full);
        }
      };
      walk(outDir);
      const hash = createHash('sha256');
      const urls: string[] = ['./'];
      for (const file of files.sort()) {
        const rel = relative(outDir, file).split('\\').join('/');
        if (rel === 'sw.js' || rel.endsWith('.map')) continue;
        hash.update(rel).update(readFileSync(file));
        urls.push('./' + rel);
      }
      const swPath = join(outDir, 'sw.js');
      const sw = readFileSync(swPath, 'utf8')
        .replace("'__PRECACHE_MANIFEST__'", JSON.stringify(urls))
        .replace('__BUILD_VERSION__', hash.digest('hex').slice(0, 12));
      writeFileSync(swPath, sw);
    },
  };
}

/** Strict Content-Security-Policy for the production build: the app may only load its own files. */
function contentSecurityPolicy(): Plugin {
  const csp = [
    "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
    "connect-src 'self'", "font-src 'self'", "manifest-src 'self'", "worker-src 'self'",
    "object-src 'none'", "base-uri 'self'", "form-action 'none'",
  ].join('; ');
  return {
    name: 'routine-csp',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`),
  };
}

export default defineConfig({
  // Relative base: the build works from any static host path (e.g. GitHub Pages sub-folder).
  base: './',
  plugins: [react(), contentSecurityPolicy(), serviceWorkerPrecache()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { target: 'es2020', sourcemap: false },
});
