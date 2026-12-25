// Draws random boards: node draw.mjs <positions.json> <folder> <first number> <count> [folder of piece sets]
// With piece sets, it draws chess apps instead of real boards.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
/** A new chess set, board and room after this many pictures. */
const PER_SET = 4;
const [, , positionsFile, out, first, count, sets] = process.argv;
fs.mkdirSync(out, { recursive: true });

const three = path.join(import.meta.dirname, '../node_modules/three');
const local = path.join(import.meta.dirname, '../local');
const list = (folder) => fs.readdirSync(path.join(local, folder)).filter((name) => !name.startsWith('.'));
const server = http.createServer(({ url }, response) => {
  if (url === '/assets') return response.end(JSON.stringify({ rooms: list('polyhaven/hdri'), woods: list('polyhaven/wood'), sets: list('sets') }));
  if (url === '/sets') return response.end(JSON.stringify(fs.readdirSync(sets).filter((name) => fs.existsSync(path.join(sets, name, 'wK.svg')))));
  const file =
    url === '/' ? path.join(import.meta.dirname, sets ? 'digital.html' : 'page.html')
    : url.startsWith('/polyhaven/') ? path.join(local, url)
    : url.startsWith('/sets3d/') ? path.join(local, 'sets', url.slice(8))
    : url.startsWith('/sets/') ? path.join(sets, url.slice(6))
    : path.join(three, url.startsWith('/jsm/') ? 'examples' : 'build', url);
  if (!fs.existsSync(file)) return response.writeHead(404).end();
  response.writeHead(200, { 'content-type': file.endsWith('html') ? 'text/html' : 'text/javascript' });
  response.end(fs.readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

let seed = Number(first) * 31 + 7;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const upTo = (n) => Math.floor(random() * n);
const positions = JSON.parse(fs.readFileSync(positionsFile));
const toRows = (placement) => placement.split('/').map((row) => row.replace(/\d/g, (n) => '.'.repeat(n)));
const halfTurn = (rows) => rows.map((row) => [...row].reverse().join('')).reverse();
const quarterTurn = (rows) => rows.map((_, i) => rows.map((row) => row[i]).reverse().join(''));

/** Mostly real positions, some shuffled so that the model can't lean on how games usually look. */
function pickRows() {
  let rows = toRows(positions[upTo(positions.length)]);
  const kind = random();
  if (kind < 0.3) {
    const squares = [...rows.join('')];
    for (let i = 0; i < 40; i++) {
      const [a, b] = [upTo(64), upTo(64)];
      [squares[a], squares[b]] = [squares[b], squares[a]];
    }
    rows = Array.from({ length: 8 }, (_, i) => squares.slice(i * 8, i * 8 + 8).join(''));
  } else if (kind < 0.42) {
    const swap = (piece) => (random() < (piece === '.' ? 0.1 : 0.4) ? 'kqrbnpKQRBNP'[upTo(12)] : piece);
    rows = rows.map((row) => [...row].map(swap).join(''));
  }
  const side = random();
  if (side < 0.45) return rows;
  if (side < 0.92) return halfTurn(rows);
  return side < 0.96 ? quarterTurn(rows) : halfTurn(quarterTurn(rows));
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage();
page.on('pageerror', (error) => console.error(String(error)));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction('window.ready');

const labels = [];
for (let i = 0; i < Number(count); i++) {
  const id = Number(first) + i;
  const { img, ...label } = await page.evaluate(
    (id, rows, newSet) => {
      window.roll();
      return window.make(id, rows, newSet);
    },
    id,
    pickRows(),
    i % PER_SET === 0,
  );
  fs.writeFileSync(path.join(out, `${id}.jpg`), Buffer.from(img.split(',')[1], 'base64'));
  labels.push(JSON.stringify({ ...label, id }));
}
fs.writeFileSync(path.join(out, `labels_${first}.jsonl`), labels.join('\n') + '\n');
await browser.close();
server.close();
