import assert from 'node:assert/strict';
import {test} from 'node:test';

import {TuiAltScreen, type TUI, type OverlayHandle} from '@earendil-works/pi-tui';

import {limitSelection} from '../../app/lib/selection.ts';

test('clips transcript and draft independently, ignores unrelated selections and restores the screen', t => {
  const original = {start: {row: 0, col: 0}, end: {row: 20, col: 90}};

  const prototype = Object.assign(Object.create(TuiAltScreen.prototype), {
    getSelectionBounds: () => original,
    getSelectionColumns: (_: string, _r: number, _s: unknown, left: number, right: number) => [
      left,
      right,
    ],
  });

  const screen = Object.create(prototype);
  screen.resetTextSelection = t.mock.fn();

  const overlay = {
    isFocused: () => true,
    getBounds: () => ({row: 2, col: 3, width: 40, height: 12}),
  } as OverlayHandle;

  const divider = t.mock.fn(() => 7);
  assert.equal(limitSelection({} as TUI, overlay, divider), undefined);
  const restore = limitSelection(screen, overlay, divider);
  assert.ok(restore);
  assert.equal(limitSelection(screen, overlay, divider), undefined);
  assert.equal(screen.getSelectionBounds(), original);

  for (const [row, col] of [
    [1, 5],
    [14, 5],
    [4, 2],
    [4, 44],
  ]) {
    screen.selectionAnchor = {row, col};
    assert.equal(screen.getSelectionBounds(), original);
  }

  screen.selectionAnchor = {row: 4, col: 0};
  screen.selectionGranularity = 'line';
  const selection = screen.getSelectionBounds();

  assert.deepEqual(selection, {
    start: {row: 3, col: 5},
    end: {row: 8, col: 40},
    clip: {left: 5, right: 41},
  });

  assert.deepEqual(screen.getSelectionColumns('', 4, selection), [5, 41]);
  assert.deepEqual(screen.getSelectionColumns('', 4, original, 1, 7), [1, 7]);

  for (const row of [2, 9, 13]) {
    screen.selectionAnchor = {row, col: 6};
    assert.equal(screen.getSelectionBounds(), undefined);
  }

  screen.selectionAnchor = {row: 11, col: 8};
  original.start.row = 10;
  original.end.row = 12;
  assert.deepEqual(screen.getSelectionBounds(), {...original, clip: {left: 7, right: 41}});
  restore();
  assert.equal(screen.getSelectionBounds(), original);
  assert.equal(screen.resetTextSelection.mock.callCount(), 1);
});
