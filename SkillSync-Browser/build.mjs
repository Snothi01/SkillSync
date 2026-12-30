// Bundles src/ into one plain script (app.js) so index.html works when opened straight from disk.
import { build } from 'esbuild';

await build({
  entryPoints: ['src/js/main.js'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  outfile: 'app.js',
  external: ['fs', 'path', 'crypto', 'node:*'], // only referenced by sql.js inside Node-only branches
  logLevel: 'info',
  legalComments: 'none',
  charset: 'utf8',
});
