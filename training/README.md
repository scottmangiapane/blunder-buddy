# Training the photo reader

These scripts made the two models in `public/photo-reader/`. The site doesn't use them; they are only
for improving the models.

- `finder`: guesses a board's four corners. Trained on drawn boards.
- `pieces`: says what is on each of the 64 squares. Trained on drawn boards, about 1,400 real photos
  and drawn chess apps.

They are written for a Mac with Apple silicon (`mps`) and Google Chrome. Training both takes a few
hours on one that stays awake.

## Setup

    cd training && npm install
    python3 -m venv local/venv && local/venv/bin/pip install -r requirements.txt

Everything below runs from an empty work folder outside the project, because it makes thousands of files.
`$T` is this folder and `python` is the one in `local/venv`.

## Steps

0. **Get 3D sets, rooms and wood.** From [Poly Haven](https://polyhaven.com), put the glTF chess set in
   `local/polyhaven/chess_set/`, about 40 mostly indoor HDRIs (1K `.hdr`) in `local/polyhaven/hdri/`, and about 30
   wood color textures (`.jpg`) in `local/polyhaven/wood/`. Download the Sketchfab sets credited in
   `public/licenses.txt` as `.glb`, named as in `models.py`, then run `python $T/models.py <their folder>`.
1. **Draw boards.** `node $T/render/positions.mjs games.pgn positions.json`, with any few dozen games. Then
   `node $T/render/draw.mjs positions.json syn 0 4000`, and again from 4000 and 8000. These can run together.
2. **Train the finder.** `python $T/find.py 10`
3. **Train on drawn boards.** `python $T/train.py --ep 5 --out pieces.pt`
4. **Get real photos.** `python $T/download.py` (1.5 GB). Download
   [Fenit](https://data.mendeley.com/datasets/wpp9xnbcp6/1) (3.3 GB) in a browser.
5. **Label them.** Run each `label_*.py` for parts 0 to 5, which can run together. `label_fenit.py` takes the
   zip first. Then `python $T/check_labels.py real real_sam real_felix real_fenit`, and look at some with
   `show_labels.py`. Don't skip this: bad labels are easy to miss and do real harm.
6. **Train on both.** `python $T/train.py --init pieces.pt --ep 2 --lr 4e-4 --real 3 --out pieces2.pt`
7. **Draw chess apps.** Put piece sets in `sets/<name>/wK.svg` and so on, such as the ones from Lichess credited
   in `public/licenses.txt`. Then `node $T/render/draw.mjs positions.json digital 0 2500 sets`, and again from
   2500.
8. **Train on everything.** `python $T/train.py --init pieces2.pt --ep 2 --lr 4e-4 --real 3 --digital 4500 --out pieces3.pt`.
   The real photos and drawn boards are there so that it doesn't forget them.
9. **Export.** `python $T/export.py small pieces3.pt finder.pt <project>/public/photo-reader`

To improve the current models instead, draw 9,000 new boards and continue from `local/pieces.pt`, with everything in
place from steps 4 to 7: `python $T/train.py --init pieces.pt --ep 3 --lr 4e-4 --real 3 --digital 4500 --out new.pt`.
That is how the current one was made.

`crops.py` and `snap.py` must do the same as `src/photo/geometry.ts` and `src/photo/snap.ts`.

## Testing

Test pictures are never trained on. `prepare_test.py <folder>` resizes them into `img/`, and `img/test.json`
holds the answers: `{"01": {"corners": [[x, y], ...], "rows": ["rnbqkbnr", ...]}}`, with corners clockwise from
the top left and rows as seen in the photo. Training prints the number of mistakes per board for every folder
in the work folder that has a `test.json`, so photos and screenshots can be kept apart.

The current models average 2.7 mistakes in the app on 16 photos of real boards, and none on 11 screenshots of
Chess.com and Lichess. On 60 boards from [Chess Positions](https://www.kaggle.com/datasets/koryakinp/chess-positions),
in styles it never saw, they average 0.6. Those use Chess.com's pieces, so test on them but don't train on them.

## `local/`

Not in git. It holds the latest checkpoints (`finder.pt`, `pieces.pt`), which are what to continue training
from, the answers for the test pictures (`test-*.json`), and the `positions.json` used so far.

## Photos and pieces

Credits are in `public/licenses.txt`. Add any new set there, and check that its license allows this. Don't use Sketchfab
models tagged "NoAI".
