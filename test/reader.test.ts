import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

it('reads the last photo asked for, even if an earlier one takes longer to open', async () => {
  const finish: Record<string, () => void> = {};
  vi.stubGlobal('Image', class {
    src = '';
    naturalHeight = 900;
    get naturalWidth() {
      return this.src === 'first' ? 300 : 600;
    }
    decode = () => new Promise<void>((resolve) => (finish[this.src] = resolve));
  });
  const context = { drawImage() {}, getImageData: (_x: number, _y: number, width: number, height: number) => ({ width, height, data: [] }) };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
  const find = vi.fn();
  vi.doMock('../src/photo/readBoard', () => ({ findBoard: find, readPieces: vi.fn() }));

  const { findBoard, openPhoto } = await import('../src/photo/reader.web');
  const [first, second] = [openPhoto('first'), openPhoto('second')];
  finish.second();
  await second;
  finish.first();
  await first;
  await findBoard();
  expect(find.mock.calls[0][0].width).toBe(600);
});
