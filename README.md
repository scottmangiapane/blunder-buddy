# No Takebacks

Free chess game review. Share a game from Chess.com or Lichess, pick one from a list of yours, or paste a PGN, and
Stockfish analyzes it on your own device. You can also paste a FEN or set up a position to explore. There is no server:
the web build is a folder of static files. The Android app and the site both work offline, except for looking up games.

## Commands

| | |
| --- | --- |
| `npm run web` | Dev server |
| `npm run android` | Build the Android app and run it on a phone or emulator. See Android below |
| `npm test` / `npm run typecheck` / `npm run lint` | Checks |
| `npm run build:web` | Static site in `dist/` |
| `npm run test:browser` | Try the site in `dist/` in Chrome, with the real engine and photo reader. Add `-- "part of a name"` to run only some checks |
| `npm run build:openings` | Rebuild `src/core/openings.json` from `data/openings` |
| `node scripts/build-pieces.mjs <folder of SVGs>` | Rebuild `src/components/pieces.ts` |

## Hosting

Pushing to `main` runs the checks and deploys to GitHub Pages (`.github/workflows/deploy.yml`). In the
repo settings, set **Pages > Source** to **GitHub Actions**.

The site is served from `https://scottmangiapane.com/no-takebacks/`. The path is set by
`experiments.baseUrl` in `app.json`; to serve it from the root of a domain, remove that.

## Offline

`npm run build:web` ends by adding a service worker, `scripts/sw.js`, with a list of the site's files. The first visit
saves everything but the photo reader (about 4 MB), which is saved when it's first used. Pages still come from the
network when there is one, so a new version shows up straight away. The dev server has no service worker.

## Layout

- `src/core`: PGN parsing, move labels, accuracy, openings. Plain TypeScript, no UI.
- `src/engine`: the `Engine` interface and UCI client. `createEngines.web.ts` runs WASM Stockfish in workers.
  `Searcher.ts` decides what to search next while moves are being tried.
- `src/photo`: finds a board in a photo and reads its pieces. See Photos below.
- `src/host`: the mobile app's hidden web view, which runs the engine and the photo reader. See Android below.
- `src/state`: React hooks and storage that connect the above to the UI.
- `src/app`: one small file per page. `src/screens` has the bigger pages, and `src/components` the parts
  they're made of. Shared by web and native. Sizes and text styles used in more than one place are in `src/theme.ts`.

Every position gets a quick search. Positions whose evaluation contradicts the next one are searched
again with 8x the nodes.

## Games

`src/state/games.ts` keeps the last 50 games and their reviews on the device, and forgets the oldest sooner if the
browser runs out of room. The home page lists those, and a player's latest games on each site
(`src/components/GamesPanel.tsx`). Only sites with a connected account get a tab. Connecting takes a username, which is
only kept on the device.

`src/core/chesscom.ts` and `src/core/lichess.ts` use the sites' public APIs. Lichess answers "Not found" to anything it
takes for a crawler, including `curl`, headless Chrome and Android's usual user agent, so `src/state/request.ts` gives
the app a name of its own.

## Practice

Turns the mistakes in someone's latest 20 games into puzzles. `src/engine/findMistakes.ts` skims each game, then checks what it
finds. A mistake only becomes a puzzle if just one or two moves weren't mistakes. Any move about as good as the best one solves it, and
an inaccuracy counts as neither right nor wrong. The home page finds a few puzzles ahead of time while it's open, and the
practice page finds the rest. Each game is only looked through once.

## Positions

`/analyze#fen=<FEN, with "_" for spaces>` explores one position, searching deeper while it stays on the
board. `/setup` is the position editor, and takes the same `#fen=`. Impossible positions are refused in
`src/core/position.ts`, because they can crash the engine.

## Photos

`/photo` reads a position from a photo of a board or a screenshot, on the device. `src/photo` finds the corners, cuts out
each square and turns the model's scores into a legal position. The models and ONNX Runtime are in
`public/photo-reader`, and only download when someone uses them. `training/` has the scripts that made them.

## Android

The screens are native. Stockfish and the photo reader need WebAssembly and a canvas, so they run in a hidden web
view (`src/host/WebHost.tsx`), using the same code and files as the site. Files ending in `.web.ts` are used by the
site and inside that web view, and the ones next to them without it by the app, mostly to pass requests to the web view.

`android/` is generated from `app.json`, so don't edit it. To build an APK, with Android Studio installed:

    export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ANDROID_HOME=~/Library/Android/sdk
    npx expo prebuild -p android --no-install
    cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a

It ends up in `android/app/build/outputs/apk/release/`, signed with a debug key that anyone could sign with. To release it:

1. Raise `version` and `android.versionCode` in `app.json`. Android won't install a lower `versionCode` over a higher one.
2. Build it as above, then sign it with the release key using `apksigner`. Every release needs the same key, or people have to
   uninstall the old one first, which deletes their reviews.
3. Attach it to a GitHub release as `no-takebacks.apk`. `/android` links to the newest file with that name.

Other apps can share games and pictures of boards straight to the app: `src/app/+native-intent.ts` passes pictures
to `/photo` and text to `/import`, like the iPhone shortcut below.

## iPhone shortcut

`/iphone` explains how to add the site to the Home Screen, and links to a shortcut that adds No
Takebacks to the iOS share menu. It opens `https://scottmangiapane.com/no-takebacks/import#game=<percent-encoded text>`, where the
text is a PGN, a FEN or anything containing a Chess.com or Lichess game link, such as the app's share message:

    Check out this #chess game:
    white vs black - https://www.chess.com/live/game/123456789

Chess.com's public API only lists games by player, so the site tries the players named in the link or text,
then the ones seen most in games opened on this device, and otherwise asks for a username.

To rebuild it:

1. **Receive** Text and URLs from the Share Sheet. If there's no input: Get Clipboard.
2. **URL Encode** the Shortcut Input.
3. **Text**: `https://scottmangiapane.com/no-takebacks/import#game=` followed by the URL
   Encoded Text.
4. **Open URLs**: the Text.

An iCloud link is a snapshot, so after editing the shortcut, share it again and update
`src/app/iphone.tsx`. Installed copies never update, so changing the `/import` URL breaks them.

## License

No Takebacks's own code is [MIT](LICENSE). It bundles third-party parts under other licenses:

- Stockfish, in `public/engine`: GPLv3 ([text](public/engine/COPYING.txt))
- Cburnett pieces, in `src/components/pieces.ts`: GPLv2 or later
- Opening names, in `data/openings`, from
  [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings): CC0

Because of the GPL parts, the built app as a whole is distributed under GPLv3.
