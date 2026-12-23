# Blunder Buddy

Free chess game review. Share a game from chess.com or paste a PGN, and Stockfish analyzes it on your own device.
You can also paste a FEN or set up a position to explore. There is no server: the web build is a folder of static files.

## Commands

| | |
| --- | --- |
| `npm run web` | Dev server |
| `npm test` / `npm run typecheck` / `npm run lint` | Checks |
| `npm run build:web` | Static site in `dist/` |
| `npm run test:browser` | Try the site in `dist/` in Chrome, with the real engine and photo reader |
| `npm run build:openings` | Rebuild `src/core/openings.json` from `data/openings` |

## Hosting

Pushing to `main` runs the checks and deploys to GitHub Pages (`.github/workflows/deploy.yml`). In the
repo settings, set **Pages > Source** to **GitHub Actions**.

The site is served from `https://scottmangiapane.com/blunder-buddy/`. The path is set by
`experiments.baseUrl` in `app.json`; to serve it from the root of a domain, remove that.

## Layout

- `src/core`: PGN parsing, move labels, accuracy, openings. Plain TypeScript, no UI.
- `src/engine`: the `Engine` interface and UCI client. `createEngines.web.ts` runs WASM Stockfish in
  workers; `createEngines.ts` is the placeholder for native Stockfish.
  `Searcher.ts` decides what to search next while moves are being tried.
- `src/photo`: finds a board in a photo and reads its pieces. See Photos below.
- `src/state`: React hooks and storage that connect the above to the UI.
- `src/app`: one small file per page. `src/screens` has the bigger pages, and `src/components` the parts
  they're made of. Shared by web and native.

Every position gets a quick search. Positions whose evaluation contradicts the next one are searched
again with 8x the nodes.

## Positions

`/analyze#fen=<FEN, with "_" for spaces>` explores one position, searching deeper while it stays on the
board. `/setup` is the position editor, and takes the same `#fen=`. Impossible positions are refused in
`src/core/position.ts`, because they can crash the engine.

## Photos

`/photo` reads a position from a photo of a real board, on the device. `src/photo` finds the corners, cuts out
each square and turns the model's scores into a legal position. The models and ONNX Runtime are in
`public/photo-reader`, and only download when someone uses them. `training/` has the scripts that made them.

## iPhone shortcut

`/iphone` links to a shortcut that adds Blunder Buddy to the iOS share menu. It opens
`https://scottmangiapane.com/blunder-buddy/import#game=<percent-encoded text>`, where the
text is a PGN, a FEN or anything containing a chess.com game link, such as the app's share message:

    Check out this #chess game:
    white vs black - https://www.chess.com/live/game/123456789

chess.com's public API only lists games by player, so the site tries the players named in the link or text,
then the ones seen most in games opened on this device, and otherwise asks for a username.
The first version of the shortcut used `/import?v=1#pgn=`, which still works.

To rebuild it:

1. **Receive** Text and URLs from the Share Sheet. If there's no input: Get Clipboard.
2. **URL Encode** the Shortcut Input.
3. **Text**: `https://scottmangiapane.com/blunder-buddy/import#game=` followed by the URL
   Encoded Text.
4. **Open URLs**: the Text.

An iCloud link is a snapshot, so after editing the shortcut, share it again and update
`src/app/iphone.tsx`. Installed copies never update, so the `/import` URL has to keep working.

## License

Blunder Buddy's own code is [MIT](LICENSE). It bundles third-party parts under other licenses:

- Stockfish, in `public/engine`: GPLv3 ([text](public/engine/COPYING.txt))
- Cburnett pieces, in `src/components/pieces.ts`: GPLv2 or later
- Opening names, in `data/openings`, from
  [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings): CC0

Because of the GPL parts, the built app as a whole is distributed under GPLv3.
