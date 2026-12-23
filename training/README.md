# Training the photo reader

These scripts made the two models in `public/photo-reader/`. The site doesn't use them; they are only
for improving the models.

- `finder`: guesses a board's four corners. Trained on drawn boards.
- `pieces`: says what is on each of the 64 squares. Trained on drawn boards and about 1,400 real photos.

They are written for a Mac with Apple silicon (`mps`) and Google Chrome. Training both takes about an
hour and a quarter on one that stays awake.

## Setup

    cd training && npm install
    python3 -m venv local/venv && local/venv/bin/pip install -r requirements.txt

Everything below runs from an empty work folder outside the project, because it makes thousands of files.
`$T` is this folder and `python` is the one in `local/venv`.

## Steps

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
7. **Export.** `python $T/export.py small pieces2.pt finder.pt <project>/public/photo-reader`

`crops.py` and `snap.py` must do the same as `src/photo/geometry.ts` and `src/photo/snap.ts`.

## Testing

Test photos are never trained on. `prepare_test.py <folder>` resizes them into `img/`, and `test.json` holds
the answers: `{"01": {"corners": [[x, y], ...], "rows": ["rnbqkbnr", ...]}}`, with corners clockwise from
the top left and rows as seen in the photo. When both are in the work folder, training prints the number of
mistakes per board. The current models average 4.0 in the app on 16 boards.

## `local/`

Not in git. It holds the latest checkpoints (`finder.pt`, `pieces.pt`), which are what to continue training
from, and the `test.json` and `positions.json` used so far.

## Photos

Credits are in `public/licenses.txt`. Add any new set there, and check that its license allows this.
