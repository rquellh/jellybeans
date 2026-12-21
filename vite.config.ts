import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';

const server = { host: '127.0.0.1', port: 8002, strictPort: true };

const WORKER = 'sw.js';
/** Files in public/ that the game never shows: this one is only for links on social media. */
const NOT_SAVED = new Set(['share.jpg']);

/** The files in public/, which Vite copies as they are, by the address each one gets. */
function publicFiles(folder: string): Array<[string, Uint8Array]> {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry): [string, string] => {
      const path = join(entry.parentPath, entry.name);
      return [relative(folder, path).replaceAll('\\', '/'), path];
    })
    .filter(([name]) => !NOT_SAVED.has(name))
    .map(([name, path]) => [name, readFileSync(path)]);
}

/** Tells the service worker which files to save, and gives it a version that changes when any of them does. */
function fillInWorker(): Plugin {
  let publicDir = '';
  return {
    name: 'fill-in-worker',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      ({ publicDir } = config);
    },
    generateBundle: {
      order: 'post', // once index.html is in the bundle
      handler(_options, bundle) {
        const worker = bundle[WORKER];
        if (worker?.type !== 'chunk' || !bundle['index.html']) {
          this.error(`The build has no ${WORKER} or no index.html`);
        }
        if (worker.imports.length || worker.dynamicImports.length || worker.exports.length) {
          this.error(`${WORKER} has to be one file, without imports or exports`);
        }

        const files = new Map<string, string | Uint8Array>(publicFiles(publicDir));
        for (const [name, file] of Object.entries(bundle)) {
          if (name !== WORKER && !name.endsWith('.map')) {
            files.set(
              name === 'index.html' ? './' : name,
              file.type === 'chunk' ? file.code : file.source,
            );
          }
        }

        const names = [...files.keys()].toSorted();
        const hash = createHash('sha256');
        for (const name of names) {
          const content = files.get(name) ?? '';
          hash.update(`${name}\n${content.length}\n`).update(content);
        }

        const values = { __FILES__: names, __VERSION__: hash.digest('hex').slice(0, 12) };
        for (const [placeholder, value] of Object.entries(values)) {
          if (!worker.code.includes(placeholder)) {
            this.error(`${WORKER} has no ${placeholder} to fill in`);
          }
          worker.code = worker.code.replaceAll(placeholder, () => JSON.stringify(value));
        }
      },
    },
  };
}

export default defineConfig({
  base: './', // so that the built site works from any folder
  build: {
    target: 'es2022',
    rolldownOptions: {
      input: { index: 'index.html', worker: 'src/worker.ts' },
      output: {
        // The service worker keeps one address for good: browsers look there for a new version.
        entryFileNames: ({ name }) => (name === 'worker' ? WORKER : 'assets/[name]-[hash].js'),
      },
    },
  },
  optimizeDeps: { entries: ['index.html'] },
  plugins: [fillInWorker()],
  server,
  preview: server,
});
