// Checks the built site in real Chrome: npm run build:web && npm run test:browser
// To run only some: npm run test:browser -- "part of a name"
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Chess } from 'chess.js';
import { launch } from 'puppeteer-core';

const ROOT = path.join(import.meta.dirname, '../../dist');
const BASE = '/no-takebacks';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };
const CHESSCOM = 'https://api.chess.com/pub/player';
const LICHESS = 'https://lichess.org';
const CHROME =
  process.env.CHROME ??
  ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find((file) => fs.existsSync(file));

/** Like GitHub Pages: a folder wins over a page with the same name, and the site is under a path. */
let down = false;
const server = http.createServer((request, response) => {
  if (down) return request.socket.destroy();
  const { pathname } = new URL(request.url, 'http://localhost');
  const file = path.join(ROOT, decodeURIComponent(pathname.slice(BASE.length)) || 'index.html');
  const found = [file, `${file}.html`, path.join(file, 'index.html')].find((f) => fs.existsSync(f));
  const target = found && fs.statSync(found).isDirectory() ? path.join(found, 'index.html') : found;
  if (!pathname.startsWith(BASE) || !target || !fs.existsSync(target)) {
    response.writeHead(404, { 'content-type': 'text/html' });
    return fs.createReadStream(path.join(ROOT, '+not-found.html')).pipe(response);
  }
  response.writeHead(200, { 'content-type': TYPES[path.extname(target)] ?? 'application/octet-stream' });
  fs.createReadStream(target).pipe(response);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const site = `http://127.0.0.1:${server.address().port}${BASE}`;
const browser = await launch({ executablePath: CHROME, headless: true, args: process.env.CI ? ['--no-sandbox'] : [] });

/** Opens a page in a fresh profile. Anything that goes wrong in it fails the check. */
async function check(name, route, steps, { fake, missing, offline } = {}) {
  if (!name.includes(process.argv[2] ?? '')) return;
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  // Its requests can't be watched or faked, so only the check that needs it has it.
  if (!offline) await page.setBypassServiceWorker(true);
  const problems = [];
  const isFake = (url) => fake && (url.startsWith(CHESSCOM) || url.startsWith(LICHESS));
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on('response', (r) => r.status() >= 400 && !r.url().endsWith('favicon.ico') && !(missing && r.url() === `${site}${route}`) && problems.push(`${r.status()} ${r.url()}`));
  page.on('request', (r) => !/^(blob|data):/.test(r.url()) && !r.url().startsWith(site) && !isFake(r.url()) && problems.push(`Outside request: ${r.url()}`));
  if (fake) {
    await page.setRequestInterception(true);
    page.on('request', (r) => {
      if (!isFake(r.url())) return r.continue();
      const body = fake[r.url().replace(CHESSCOM, '').replace(/\?.*/, '')];
      r.respond({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: typeof body === 'string' ? body : JSON.stringify(body ?? {}) });
      if (!body) problems.push(`Unexpected request: ${r.url()}`);
    });
  }
  await page.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true });
  /** The one on the page being shown. Pages underneath stay in the document, hidden. */
  const shown = async (selector, text = '') =>
    (await page.waitForFunction(
      (s, t) => [...document.querySelectorAll(s)].find((e) => e.checkVisibility() && (!t || e.innerText === t)), {}, selector, text,
    )).asElement();
  const see = (text) => page.waitForFunction((t) => document.body.innerText.includes(t), {}, text);
  const press = async (title) => (await page.waitForSelector(`[role=button][aria-label="${title}"]:not([aria-disabled=true])`)).click();
  /** All at once, like a real paste. Typing a new line would send it. */
  const paste = async (text) => {
    await (await page.waitForSelector('[aria-label="Game"]')).focus();
    await page.keyboard.sendCharacter(text);
  };
  const type = async (label, text) => (await page.waitForSelector(`[aria-label="${label}"]`)).type(text);
  const drag = async (label, from, to) => {
    const box = await (await page.waitForSelector(`[aria-label^="${label}"]`)).boundingBox();
    const at = ([x, y]) => [box.x + x * box.width, box.y + y * box.height];
    const [[x0, y0], [x1, y1]] = [at(from), at(to)];
    await page.touchscreen.touchStart(x0, y0);
    for (let i = 1; i <= 4; i++) await page.touchscreen.touchMove(x0 + ((x1 - x0) * i) / 4, y0 + ((y1 - y0) * i) / 4);
    await page.touchscreen.touchEnd();
  };
  try {
    await page.goto(`${site}${route}`);
    await steps({ page, shown, see, press, type, drag, paste });
    assert.deepEqual(problems, []);
    console.log('ok  ', name);
  } catch (error) {
    process.exitCode = 1;
    // Shows on the run's page on GitHub, where the log needs a login.
    if (process.env.GITHUB_ACTIONS) console.log(`::error title=${name}::${[error.message, ...problems].join(' | ').replace(/\s+/g, ' ')}`);
    console.log('FAIL', name, '\n', error.message, problems, '\n', await page.evaluate(() => document.body.innerText.slice(0, 500)));
  }
  await context.close();
}

const square = (name) => ['abcdefgh'.indexOf(name[0]), 8 - Number(name[1])].map((n) => (n + 0.5) / 8);
const MATE = '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0';
const MATED = 'r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4';
const analyzed = (page) =>
  page.waitForFunction(() => document.body.innerText.includes('% accuracy') && !document.querySelector('[role=progressbar]'));

/** Stands in for Chess.com, so the checks never depend on the real one. */
const LINK = 'https://www.chess.com/game/live/190000000050';
const GAMES = {
  '/bob/games/archives': { archives: [`${CHESSCOM}/bob/games/2026/12`] },
  '/bob/games/2026/12': {
    games: [{ url: LINK, rules: 'chess', time_class: 'rapid', end_time: 1798286820, fen: MATED, white: { username: 'Alice', rating: 1200, result: 'win' }, black: { username: 'Bob', rating: 1100, result: 'checkmated' }, pgn: `[Site "Chess.com"]\n[Link "${LINK}"]\n[White "Alice"]\n[Black "Bob"]\n[Result "1-0"]\n\n${MATE}` }],
  },
};
/** Black, who is Bob, doesn't take back on move 4. */
const MISTAKES = `[Site "Chess.com"]\n[Link "${LINK}2"]\n[White "Alice"]\n[Black "Bob"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bxc6 h6 5. Ba4 b5 6. Bb3 1-0`;
const MISTAKES_GAMES = structuredClone(GAMES);
Object.assign(MISTAKES_GAMES['/bob/games/2026/12'].games[0], { url: `${LINK}2`, pgn: MISTAKES });
/** For the check that adds one. */
const NEW_GAMES = structuredClone(GAMES);
const LICHESS_PGN = `[Site "https://lichess.org/game/q7ZvsdUF"]\n[White "Alice"]\n[Black "Bob"]\n[Date "2026.12.24"]\n[Result "1-0"]\n[Variant "Standard"]\n\n${MATE}`;
const LICHESS_GAMES = {
  [`${LICHESS}/game/export/q7ZvsdUF`]: LICHESS_PGN,
  [`${LICHESS}/api/games/user/bob`]: `${JSON.stringify({
    id: 'q7ZvsdUF', speed: 'blitz', createdAt: 1798286820678, winner: 'white', moves: 'e4 e5', lastFen: MATED, pgn: LICHESS_PGN,
    players: { white: { user: { name: 'Alice' }, rating: 1500 }, black: { user: { name: 'Bob' }, rating: 1400 } },
  })}\n`,
};
/** Black's side is at the bottom when Black's name is the lower one. */
const topPlayer = (page) => page.evaluate(() => document.body.innerText.match(/Alice|Bob/)[0]);

await Promise.all([
  check('reviews a game, and moves tried from it', '/', async ({ page, see, press, drag, paste }) => {
    await paste(MATE);
    await press('Review');
    await see('% accuracy');
    await page.waitForFunction(() => !document.querySelector('[role=progressbar]'));
    await press('Next move');
    await drag('Chess board', square('c7'), square('c5'));
    await see('1... c5');
    await page.waitForFunction(() => /c5\s+is /.test(document.body.innerText) && !/being analyzed/.test(document.body.innerText));
    // It has to be on the screen without scrolling, above the controls.
    const back = await (await page.waitForSelector('[aria-label="Back to game"]')).boundingBox();
    const controls = await (await page.waitForSelector('[aria-label="Next move"]')).boundingBox();
    assert.ok(back.y + back.height < controls.y);
    await press('Back to game');
  }),
  check('plays out the engine’s lines, and comes back', '/', async ({ page, see, press, drag, paste }) => {
    await paste('1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 *');
    await press('Review');
    await analyzed(page);
    for (let i = 0; i < 6; i++) await press('Next move');
    await see('Nf6 is a blunder');
    const watch = async (lead) => (await page.waitForSelector(`[aria-label^="${lead}"]`)).click();
    // Carries on from the blunder: 4. Qxf7 is mate, so the line is one move long.
    await watch('Punished by Qxf7#');
    await see('How it’s punished');
    await page.waitForSelector('[aria-label="Replay"]');
    await press('Replay');
    await page.waitForSelector('[aria-label="Pause"]');
    await press('Back to game');
    await see('Nf6 is a blunder');
    // Takes the blunder back first, and can be stepped through.
    await watch('Best was');
    await see('The best line');
    await press('Pause');
    await press('Next move');
    await press('Next move');
    await page.waitForSelector('[aria-label="Play"]');
    await press('First move');
    // Moving a piece carries on from there instead.
    await drag('Chess board', square('a7'), square('a6'));
    await see('You’re trying 3... a6');
    await press('Back to game');
    await see('Qh5');
  }),
  check('analyzes a position, and labels moves', '/analyze#fen=4k3/8/8/8/8/8/4P3/4K2R_w_K_-_0_1', async ({ page, see, drag, press }) => {
    await see('White to move');
    await see('Best moves, depth');
    await drag('Chess board', square('h1'), square('h8'));
    await page.waitForFunction(() => /Rh8\+ is (?!being)/.test(document.body.innerText));
    await see('Black to move');
    // Watching a line leaves the moves being tried alone.
    await (await page.waitForSelector('[aria-label^="Watch the line starting"]')).click();
    await see('The engine’s line');
    await press('Pause');
    await press('Next move');
    await press('Back to your move');
    await see('Rh8+ is ');
    await see('Best moves, depth');
    await page.keyboard.press('ArrowLeft');
    await see('White to move');
    await (await page.waitForSelector('[aria-label^="Watch the line starting"]')).click();
    await press('Back to position');
    await page.keyboard.press('ArrowRight');
    await see('Rh8+ is ');
    await press('Edit position');
    await see('Set up a position');
  }),
  check('opens a PGN from the iPhone shortcut', `/import#game=${encodeURIComponent(MATE)}`, async ({ page }) => {
    await analyzed(page);
    assert.match(page.url(), /\/review$/);
  }),
  check('opens a link from the iPhone shortcut, from the right side', `/import#game=${encodeURIComponent(`Look! ${LINK}?username=bob`)}`, async ({ page, see }) => {
    await see('Alice');
    assert.equal(await topPlayer(page), 'Alice');
  }, { fake: GAMES }),
  check('asks who played, then remembers the finished review', '/', async ({ page, see, press, type, paste }) => {
    await paste(LINK);
    await press('Review');
    await type('Chess.com username', 'bob');
    await press('Find game');
    await analyzed(page);
    const accuracy = () => page.evaluate(() => document.body.innerText.match(/[\d.]+% accuracy/g)?.join());
    const before = await accuracy();
    assert.ok(before);
    let engines = 0;
    page.on('request', (r) => (engines += r.url().includes('stockfish')));
    await page.reload();
    await see('% accuracy');
    assert.equal(await accuracy(), before);
    assert.equal(engines, 0);
    assert.equal(await topPlayer(page), 'Alice');
  }, { fake: GAMES }),
  check('turns the board when a link names the other player', '/', async ({ page, see, press, paste }) => {
    await paste(GAMES['/bob/games/2026/12'].games[0].pgn);
    await press('Review');
    await analyzed(page);
    assert.equal(await topPlayer(page), 'Bob');
    await page.goto(`${site}/import#game=${encodeURIComponent(`${LINK}?username=bob`)}`);
    await see('% accuracy');
    assert.equal(await topPlayer(page), 'Alice');
  }, { fake: GAMES }),
  check('keeps each tab’s own game', '/', async ({ page, see, press, paste }) => {
    const game = (white) => `[White "${white}"]\n[Black "Rival"]\n\n${MATE}`;
    await paste(game('First'));
    await press('Review');
    await see('% accuracy');
    const other = await page.browserContext().newPage();
    await other.goto(`${site}/import#game=${encodeURIComponent(game('Second'))}`);
    await analyzed(other);
    await page.bringToFront();
    await analyzed(page);
    for (const [tab, name] of [[page, 'First'], [other, 'Second']]) {
      await tab.bringToFront();
      await tab.reload();
      await tab.waitForFunction((n) => document.body.innerText.includes(n), {}, name);
    }
  }),
  check('has the same top bar on every page', '/setup', async ({ page, shown, see, press }) => {
    const bar = async () => JSON.stringify(await (await shown('[role=banner]')).boundingBox());
    const phone = await bar();
    await press('Back'); // to the home page, though there's nothing to go back to
    await see('Your games');
    assert.equal(await bar(), phone);
    await page.setViewport({ width: 1280, height: 800 });
    const computer = await bar();
    for (const [title, text] of [['Practice', 'turn into puzzles'], ['Scan a board', 'Choose a photo'], ['Set up a position', 'White to move'], ['Games', 'Your games']]) {
      await (await shown('[role=navigation] a', title)).click();
      await see(text);
      await shown('[aria-current=page]', title);
      assert.equal(await bar(), computer);
    }
  }),
  check('shows the board and the moves side by side on a small laptop', '/', async ({ page, shown, press, paste }) => {
    await page.setViewport({ width: 1280, height: 600 });
    await paste(MATE);
    await press('Review');
    await analyzed(page);
    const board = await (await shown('[aria-label^="Chess board"]')).boundingBox();
    const next = await (await shown('[aria-label="Next move"]')).boundingBox();
    assert.ok(next.x > board.x + board.width && next.y + next.height <= 600, 'The controls aren’t beside the board.');
    const move = await (await shown('[role=button][aria-label^="e4"]')).boundingBox();
    assert.ok(move.y + move.height * 2 < next.y, 'There’s no room for the moves.');
  }),
  check('goes home by the logo and back, keeping the right game', '/', async ({ page, shown, see }) => {
    await page.setViewport({ width: 1280, height: 800 }); // phones only have the logo at home
    const box = () => shown('[aria-label="Game"]');
    const game = (white) => `[White "${white}"]\n[Black "Rival"]\n\n${MATE}`;
    const review = async (white) => {
      await (await box()).focus();
      await page.keyboard.sendCharacter(game(white));
      await (await shown('[aria-label="Review"]:not([aria-disabled=true])')).click();
      await see(white);
      await analyzed(page);
    };
    await review('First');
    await (await shown('[aria-label="No Takebacks home"]')).click();
    await review('Second');
    await page.goBack();
    await box();
    await page.goBack();
    await analyzed(page); // the home page lists its name too
    await see('First');
    await page.reload();
    await see('First');
    await see('% accuracy');
  }),
  check('lists reviewed games, and opens and removes them', '/', async ({ page, see, press, paste }) => {
    const game = (white) => `[White "${white}"]\n[Black "Rival"]\n[Date "2026.12.24"]\n[Result "1-0"]\n\n${MATE}`;
    for (const white of ['First', 'Second']) {
      await page.goto(site);
      await paste(game(white));
      await press('Review');
      await analyzed(page);
    }
    let engines = 0;
    page.on('request', (r) => (engines += r.url().includes('stockfish')));
    await page.goto(site);
    // With no username yet, these are what there is to show.
    await (await page.waitForSelector('[aria-label^="Review First vs Rival"]')).click();
    await analyzed(page);
    await see('First');
    assert.equal(engines, 0);
    await page.goBack();
    // Opening it moved it to the top.
    await page.waitForFunction(() => /First[^]*Second/.test(document.body.innerText));
    await (await page.waitForSelector('text/Edit')).click();
    await press('Remove First vs Rival');
    await page.waitForFunction(() => !document.body.innerText.includes('First'));
    await page.reload();
    await see('Second');
    assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /First/);
  }),
  check('opens a Lichess link, from the right side', `/import#game=${encodeURIComponent('Look! https://lichess.org/q7ZvsdUF/black')}`, async ({ page }) => {
    await analyzed(page);
    assert.equal(await topPlayer(page), 'Alice');
  }, { fake: LICHESS_GAMES }),
  check('connects accounts, picks from their games, and disconnects', '/', async ({ page, see, press, type }) => {
    const tab = async (name) => (await page.waitForSelector(`[role=tab][aria-label="${name}"]`)).click();
    const tabs = () => page.$$eval('[role=tab]', (all) => all.map((e) => e.ariaLabel).join());
    // Only plays on Lichess, so never sees a tab for Chess.com.
    await type('Lichess username', 'bob');
    await press('Connect Lichess');
    await see('Lost · Blitz · ');
    assert.equal(await tabs(), 'Lichess,Reviewed');
    // How it ended: every piece but the pawn that was taken.
    assert.equal(await page.$$eval('[aria-label^="Review Alice vs Bob"] svg > g', (all) => all.length), 31);
    await (await page.waitForSelector('[aria-label^="Review Alice vs Bob"]')).click();
    await analyzed(page);
    assert.equal(await topPlayer(page), 'Alice');
    // It remembers who, lists their games straight away, and knows which were reviewed.
    await page.goto(site);
    await see('Lost · Blitz · ');
    await page.waitForFunction(() => /Alice[^]*\d%[^]*Lost · Blitz/.test(document.body.innerText));
    await (await page.waitForSelector('text/Accounts')).click();
    await type('Chess.com username', 'bob');
    await press('Connect Chess.com');
    // It stays, in case there's more to change.
    await page.waitForSelector('[aria-label="Disconnect Chess.com"]');
    await press('Done');
    await see('Lost · Rapid · ');
    assert.equal(await tabs(), 'Chess.com,Lichess,Reviewed');
    await tab('Lichess');
    await (await page.waitForSelector('text/Accounts')).click();
    await press('Disconnect Lichess');
    await press('Done');
    await see('Lost · Rapid · ');
    assert.equal(await tabs(), 'Chess.com,Reviewed');
    await (await page.waitForSelector('text/Accounts')).click();
    await press('Disconnect Chess.com');
    await press('Done');
    // The review stays.
    await see('On this device');
    await page.reload();
    await see('On this device');
    await press('Connect Chess.com or Lichess');
    await page.waitForSelector('[aria-label="Lichess username"]');
  }, { fake: { ...GAMES, ...LICHESS_GAMES } }),
  check('finds new games when someone comes back from another app', '/', async ({ page, see, press, type }) => {
    await type('Chess.com username', 'bob');
    await press('Connect Chess.com');
    await see('Lost · Rapid · ');
    const rows = () => page.$$eval('[aria-label^="Review Alice vs Bob"]', (all) => all.length);
    const comeBack = () => page.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')));
    const { games } = NEW_GAMES['/bob/games/2026/12'];
    games.unshift({ ...games[0], url: `${LINK}1`, time_class: 'bullet', end_time: games[0].end_time + 600 });
    let asked = 0;
    page.on('request', (r) => { if (r.url().startsWith(CHESSCOM)) asked++; });
    await comeBack(); // too soon to ask again
    await new Promise((done) => setTimeout(done, 500));
    assert.deepEqual([asked, await rows()], [0, 1]);
    await page.evaluate(() => { const now = Date.now; Date.now = () => now() + 120_000; });
    await comeBack();
    await see('Lost · Bullet · ');
    assert.equal(await rows(), 2);
  }, { fake: NEW_GAMES }),
  check('turns someone’s own mistakes into puzzles', '/practice', async ({ page, shown, see, press, drag, type }) => {
    await type('Chess.com username', 'bob');
    await press('Connect Chess.com');
    await see('Find a better move for Black');
    const bar = async () => (await shown('[aria-label^="Evaluation"]')).evaluate((e) => e.ariaLabel);
    const before = await bar();
    // Plays the same mistake again.
    const placement = await (await shown('[aria-label^="Chess board"]')).evaluate((e) => e.ariaLabel.split(' ').at(-1));
    const game = new Chess();
    game.loadPgn(MISTAKES);
    const { from, to, san } = game.history({ verbose: true }).find((m) => m.before.startsWith(placement));
    await see('From your game against Alice');
    assert(!(await page.evaluate(() => document.body.innerText)).includes(san)); // that would be a hint
    const turned = (name) => square(name).map((n) => 1 - n); // Black is at the bottom
    await drag('Chess board', turned(from), turned(to));
    await shown('[aria-label^="Punished by"], [aria-label^="Best reply"]');
    await see('You played this in the game too');
    assert.notEqual(await bar(), before);
    assert.equal(await page.$('[aria-label^="Best was"]'), null); // that would give it away
    await press('Try again');
    await see('Find a better move for Black');
    assert.equal(await bar(), before);
    // The other way to take back isn't quite as good.
    await drag('Chess board', turned('b7'), turned('c6'));
    await see('Close, but there’s something better');
    // It's still there after leaving, because it isn't solved yet.
    await page.reload();
    await see('Find a better move for Black');
    // Asking for the answer while another line plays starts from the puzzle, not from that line.
    await drag('Chess board', turned(from), turned(to));
    await (await shown('[aria-label^="Punished by"]')).click();
    await page.waitForFunction(() => document.querySelector('[role=button][aria-label="Replay"], [aria-label="Replay"]') || document.body.innerText.includes('Replay'));
    await press('Show answer');
    await see('4... dxc6');
    await press('Back to puzzle');
    await see(`${san} is a blunder`);
    await shown('[aria-label^="Best was dxc6"]');
    await see('You played this in the game too');
    await press('Review game');
    await see('Game review');
    await see(`${san} is`);
    // It's finished, though Next was never pressed.
    await page.goto(`${site}/practice`);
    await see('Try the one you missed again');
  }, { fake: MISTAKES_GAMES }),
  check('explains how to use it on a phone', '/', async ({ page, see }) => {
    for (const [name, text, link] of [['iPhone', 'Add it to your Home Screen', /icloud\.com\/shortcuts/], ['Android', 'Install the app', /latest\/download\/no-takebacks\.apk$/]]) {
      await page.goto(site);
      await (await page.waitForSelector(`text/Use it on ${name}`)).click();
      await see(text);
      assert(await page.$$eval('a', (all) => all.map((a) => a.href)).then((all) => all.some((href) => link.test(href))));
    }
  }),
  check('explains a wrong address', '/nope', async ({ page, see }) => {
    await see('Page not found');
    assert.equal(await page.title(), 'Page not found | No Takebacks');
    await (await page.waitForSelector('a')).click();
    await page.waitForSelector('[aria-label="Game"]');
  }, { missing: true }),
  check('is dark before any JavaScript runs', '/', async ({ page }) => {
    await page.setJavaScriptEnabled(false);
    await page.reload();
    const backgrounds = await page.evaluate(() => [document.documentElement, document.body].map((e) => getComputedStyle(e).backgroundColor));
    assert.deepEqual(backgrounds, Array(2).fill('rgb(20, 24, 29)'));
  }),
  check('explains checkmate', `/analyze#fen=rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR_w_KQkq_-_1_3`, async ({ see }) => {
    await see('Checkmate. Black wins.');
  }),
  check('sets up a position by dragging', '/setup', async ({ page, see, drag, press }) => {
    const editor = ([x, y]) => [x, (y * 8 + 1.2) / 10.4];
    await drag('Position editor', editor(square('e2')), editor(square('e4')));
    await press('Analyze position');
    await see('Move either side’s pieces');
    assert.match(page.url(), /#fen=rnbqkbnr\/pppppppp\/8\/8\/4P3\/8\/PPPP1PPP\/RNBQKBNR_w/);
  }),
  check('edits a position again and again, then goes home in one step', '/', async ({ page, shown, see }) => {
    const visible = (label) => shown(`[aria-label^="${label}"]`);
    const tap = async (label) => (await visible(label)).click();
    // A busy computer can take this long to go back, and the router doesn't wait for it.
    await page.evaluate(() => {
      const go = history.go.bind(history);
      history.go = (by) => setTimeout(() => go(by), 250);
      window.wentBack = 0;
      addEventListener('popstate', () => window.wentBack++);
    });
    // The address changes a moment before the router hears of it, and it undoes anything pressed in between.
    const backAgain = (times) => page.waitForFunction((n) => window.wentBack === n, {}, times);
    await tap('Set up a position');
    await tap('Analyze position');
    await see('Move either side’s pieces');
    await page.waitForFunction(() => ![...document.querySelectorAll('[aria-label="Position editor"]')].some((e) => e.checkVisibility()));
    const board = await (await visible('Chess board')).boundingBox();
    for (const [x, y] of [square('e2'), square('e4')]) await page.touchscreen.tap(board.x + x * board.width, board.y + y * board.height);
    await see('e4 is ');
    await tap('Edit position');
    await visible('Position editor');
    await backAgain(1);
    await tap('Analyze position');
    await visible('Chess board, position rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR');
    await tap('Edit position');
    await visible('Position editor');
    await backAgain(2);
    await page.goBack();
    await visible('Game');
    assert.equal(new URL(page.url()).pathname, `${BASE}/`);
  }),
  check('keeps the board the same way round between pages', '/setup', async ({ page, see, press }) => {
    // The rank numbers run down the left edge, so the first one is the row at the top.
    const topRank = (rank) => page.waitForFunction((r) => document.body.innerText.match(/^[18]$/m)?.[0] === r, {}, rank);
    await topRank('8');
    await press('Flip');
    await press('Analyze position');
    await see('White to move');
    await see('Best moves');
    await topRank('1');
    await page.reload();
    await see('Best moves');
    await topRank('1');
    await press('Edit position');
    await see('Set up a position');
    await topRank('1');
  }),
  check('reads a photo', '/photo', async ({ page, see, press, drag }) => {
    await page.waitForSelector('[aria-label="Take a photo"]');
    const [chooser] = await Promise.all([page.waitForFileChooser(), press('Choose a photo')]);
    await chooser.accept([path.join(import.meta.dirname, 'board.jpg')]);
    const position = /#fen=r1bq1rk1\/pppp1ppp\/2n5\/2bBP3\/7P\/5N2\/PB4P1\/RN1Q1K1R_/;
    // The board is easy to find, so it goes straight to the pieces.
    await see('see it up close');
    assert.match(page.url(), position);
    await press('Corners');
    await see('The grid should line up');
    // It would be hidden under the photo if it weren't positioned too.
    assert.equal(await page.$eval('[aria-label^="Photo with"] svg', (e) => getComputedStyle(e).position), 'absolute');
    const corner = () => page.$eval('[aria-label^="Photo with"] circle', (c) => [c.getAttribute('cx'), c.getAttribute('cy')].map(Number));
    const size = await page.$eval('[aria-label^="Photo with"]', (e) => [e.clientWidth, e.clientHeight]);
    const share = ([x, y]) => [x / size[0], y / size[1]];
    const [found, away] = [await corner(), [100, 100]];
    await drag('Photo with', share(found), share(away));
    await new Promise((resolve) => setTimeout(resolve, 1000));
    (await corner()).forEach((at, i) => assert.ok(Math.abs(at - away[i]) < 2, 'A corner moved after it was let go.'));
    await drag('Photo with', share(away), share([found[0] - 6, found[1] - 6])); // roughly, as a finger would
    await press('Read the pieces');
    await page.waitForFunction(([x, y]) => {
      const c = document.querySelector('[aria-label^="Photo with"] circle');
      return c && Math.hypot(c.getAttribute('cx') - x, c.getAttribute('cy') - y) < 3; // snapped back
    }, {}, found);
    await see('see it up close');
    assert.match(page.url(), position);
    const box = await (await page.waitForSelector('[aria-label="Position editor"]')).boundingBox();
    const [x, y] = square('b2');
    await page.touchscreen.tap(box.x + x * box.width, box.y + ((y * 8 + 1.2) / 10.4) * box.height);
    await page.waitForSelector('[aria-label="What’s on b2?"] [aria-label="White bishop"][aria-pressed=true]');
    await (await page.waitForSelector('[aria-label="What’s on b2?"] [role=button]:not([aria-pressed=true])')).click();
    await page.waitForFunction(() => !document.querySelector('[aria-label="What’s on b2?"]'));
  }),
]);
// Last, because it takes the site down.
await check('works offline after one visit', '/', async ({ page, see, press, paste }) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve));
  });
  const files = await page.evaluate(async () => (await (await caches.open('no-takebacks')).keys()).map((r) => r.url));
  assert.ok(!files.some((url) => url.includes('/photo-reader/')), 'The photo reader shouldn’t be downloaded until it’s used.');
  down = true;
  await page.reload();
  await paste(MATE);
  await press('Review');
  await analyzed(page);
  await page.reload();
  await see('% accuracy');
  await page.goto(`${site}/setup`);
  await see('Set up a position');
  await page.goto(`${site}/nope`);
  await see('Page not found');
}, { offline: true });
await browser.close();
server.close();
