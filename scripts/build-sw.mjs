// Adds the service worker to the built site in dist/. Runs as part of `npm run build:web`.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.join(import.meta.dirname, '../dist');
const files = fs.readdirSync(DIST, { recursive: true, withFileTypes: true })
  // GitHub Pages leaves out names that start with a dot.
  .filter((entry) => entry.isFile() && !entry.name.startsWith('.') && entry.name !== 'sw.js')
  .map((entry) => path.join(entry.parentPath, entry.name))
  .sort();
const hashes = Object.fromEntries(files.map((file) => [
  path.relative(DIST, file).split(path.sep).join('/'),
  createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 12),
]));
const worker = fs.readFileSync(path.join(import.meta.dirname, 'sw.js'), 'utf8');
fs.writeFileSync(path.join(DIST, 'sw.js'), `const FILES = ${JSON.stringify(hashes, null, 1)};\n${worker}`);
console.log(`Service worker: ${files.length} files`);
