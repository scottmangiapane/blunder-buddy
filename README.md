# Blunder Buddy

Free chess game review. Share or paste a PGN and Stockfish analyzes it on your own device. There is
no server: the web build is a folder of static files.

## Commands

| | |
| --- | --- |
| `npm run web` | Dev server |
| `npm test` / `npm run typecheck` | Checks |
| `npm run build:web` | Static site in `dist/` |
| `npm run build:openings` | Rebuild `src/core/openings.json` from `data/openings` |

The host must serve `/review` from `review.html` (most static hosts do this by default).

## Layout

- `src/core`: PGN parsing, move labels, accuracy, openings. Plain TypeScript, no UI.
- `src/engine`: the `Engine` interface and UCI client. `createEngines.web.ts` runs WASM Stockfish in
  workers; `createEngines.ts` is the placeholder for native Stockfish.
- `src/components`, `src/app`: UI and routes, shared by web and native.

Every position gets a quick search. Positions whose evaluation contradicts the next one are searched
again with 8x the nodes.

## iPhone shortcut

`/import?v=1#pgn=<percent-encoded PGN>` opens a game. In the Shortcuts app:

1. New shortcut, and turn on **Show in Share Sheet**, accepting **Text**.
2. **URL Encode** the Shortcut Input.
3. **Open URLs**: `https://YOUR-DOMAIN/import?v=1#pgn=` followed by the encoded text.

Installed copies never update, so choose the permanent domain first and keep this URL working.

## License

Blunder Buddy's own code is [MIT](LICENSE). It bundles third-party parts under other licenses:

- Stockfish, in `public/engine`: GPLv3 ([text](public/engine/COPYING.txt))
- Cburnett pieces, in `src/components/pieces.ts`: GPLv2 or later
- Opening names, in `data/openings`, from
  [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings): CC0

Because of the GPL parts, the built app as a whole is distributed under GPLv3.
