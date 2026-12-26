import assert from 'node:assert/strict';
import {test} from 'node:test';

import {
  type OverlayHandle,
  type Terminal,
  TuiAltScreen,
  TuiMainScreen,
} from '@earendil-works/pi-tui';

import {limitSelection} from '../../app/lib/selection.ts';

const divider = (): number => 7;

test('leaves the main screen unmodified', () => {
  const terminal = {rows: 24, columns: 100} as Terminal;

  const overlay = {
    isFocused: () => true,
    getBounds: () => ({row: 2, col: 3, width: 40, height: 12}),
  } as OverlayHandle;

  assert.equal(limitSelection(new TuiMainScreen(terminal), overlay, divider), undefined);
});

const setup = (): {
  screen: TuiAltScreen;
  original: TuiAltScreen['getSelectionBounds'];
  columns: TuiAltScreen['getSelectionColumns'];
  restore: () => void;
  overlay: OverlayHandle;
} => {
  const terminal = {rows: 24, columns: 100} as Terminal;
  const screen = new TuiAltScreen(terminal);
  const original = screen['getSelectionBounds'];
  const columns = screen['getSelectionColumns'];

  const overlay = {
    isFocused: () => true,
    getBounds: () => ({row: 2, col: 3, width: 40, height: 12}),
  } as OverlayHandle;

  const restore = limitSelection(screen, overlay, divider);

  assert.ok(restore);

  return {screen, original, columns, restore, overlay};
};

test('does not install a second selection limiter', () => {
  const {screen, overlay} = setup();

  assert.equal(limitSelection(screen, overlay, divider), undefined);
  assert.equal(screen['getSelectionBounds'](), undefined);
});

for (const [row, col] of [
  [1, 5],
  [14, 5],
  [4, 2],
  [4, 44],
]) {
  test(`leaves selections outside the overlay unchanged at ${row},${col}`, () => {
    const {screen} = setup();
    const end = {row: 20, col: 90};
    screen['selectionFocus'] = end;

    const start = {row, col};
    screen['selectionAnchor'] = start;
    assert.deepEqual(screen['getSelectionBounds'](), {start, end});
  });
}

test('clips a line selection to the transcript', () => {
  const {screen, original} = setup();
  const end = {row: 20, col: 90};
  screen['selectionFocus'] = end;
  screen['selectionAnchor'] = {row: 4, col: 0};
  screen['selectionGranularity'] = 'line';

  const selection = screen['getSelectionBounds']();

  assert.deepEqual(selection, {
    start: {row: 4, col: 0},
    end: {row: 8, col: 40},
    clip: {left: 5, right: 41},
  });

  const line = 'x'.repeat(100);

  assert.deepEqual(screen['getSelectionColumns'](line, 4, selection), {start: 5, end: 41});

  assert.deepEqual(screen['getSelectionColumns'](line, 5, original.call(screen), 1, 7), {
    start: 1,
    end: 7,
  });
});

for (const row of [2, 9, 13]) {
  test(`ignores the overlay border at row ${row}`, () => {
    const {screen} = setup();
    const end = {row: 20, col: 90};
    screen['selectionFocus'] = end;

    screen['selectionAnchor'] = {row, col: 6};
    assert.equal(screen['getSelectionBounds'](), undefined);
  });
}

test('clips a backwards selection to the draft', () => {
  const {screen} = setup();
  screen['selectionAnchor'] = {row: 11, col: 8};

  screen['selectionFocus'] = {row: 0, col: 0};

  assert.deepEqual(screen['getSelectionBounds'](), {
    start: {row: 10, col: 7},
    end: {row: 11, col: 8},
    clip: {left: 7, right: 41},
  });
});

test('restores the original selection handlers', () => {
  const {screen, original, columns, restore} = setup();

  restore();

  assert.equal(screen['getSelectionBounds'], original);
  assert.equal(screen['getSelectionColumns'], columns);
  assert.equal(screen['getSelectionBounds'](), undefined);
});
