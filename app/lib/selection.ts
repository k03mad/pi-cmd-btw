import {type OverlayHandle, type TUI, TuiAltScreen} from '@earendil-works/pi-tui';

interface Point {
  row: number;
  col: number;
  scrollView?: unknown;
}

interface Selection {
  start: Point;
  end: Point;
  clip?: {left: number; right: number};
}

interface Screen {
  selectionAnchor?: Point;
  selectionGranularity: string;
  getSelectionBounds: () => Selection | undefined;
  getSelectionColumns: (
    line: string,
    row: number,
    selection: Selection,
    min?: number,
    max?: number,
  ) => {start: number; end: number};
}

// Pi uses the same two private methods for highlighting and copying the composited screen
export const limitSelection = (
  tui: TUI,
  overlay: OverlayHandle,
  separatorRow: () => number,
): (() => void) | undefined => {
  if (!(tui instanceof TuiAltScreen)) {
    return;
  }

  const screen = tui as unknown as Screen;
  const {getSelectionBounds, getSelectionColumns} = screen;

  if (
    typeof getSelectionBounds !== 'function' ||
    typeof getSelectionColumns !== 'function' ||
    Object.hasOwn(screen, 'getSelectionBounds') ||
    Object.hasOwn(screen, 'getSelectionColumns')
  ) {
    return;
  }

  const bounds = (): Selection | undefined => {
    const selection = getSelectionBounds.call(screen);
    const anchor = screen.selectionAnchor;
    const box = overlay.isFocused() && overlay.getBounds();

    if (!selection || !anchor || anchor.scrollView || !box) {
      return selection;
    }

    // a triple click expands the anchor to the edge of the terminal
    const outside = anchor.col < box.col || anchor.col >= box.col + box.width;

    if (
      anchor.row < box.row ||
      anchor.row >= box.row + box.height ||
      (outside && screen.selectionGranularity !== 'line')
    ) {
      return selection;
    }

    const divider = box.row + separatorRow();
    const draft = anchor.row > divider;
    const top = draft ? divider + 1 : box.row + 1;
    const bottom = draft ? box.row + box.height - 2 : divider - 1;
    const left = box.col + (draft ? 4 : 2);
    const right = box.col + box.width - 2;

    if (anchor.row < top || anchor.row > bottom || right <= left) {
      return;
    }

    const {start, end} = selection;

    return {
      start: start.row < top ? {row: top, col: left} : start,
      end: end.row > bottom ? {row: bottom, col: right - 1} : end,
      clip: {left, right},
    };
  };

  const columns: Screen['getSelectionColumns'] = (line, row, selection, min, max) => {
    const {clip} = selection;

    return getSelectionColumns.call(
      screen,
      line,
      row,
      selection,
      clip?.left ?? min,
      clip?.right ?? max,
    );
  };

  screen.getSelectionBounds = bounds;
  screen.getSelectionColumns = columns;

  return () => {
    if (screen.getSelectionBounds === bounds) {
      Reflect.deleteProperty(screen, 'getSelectionBounds');
    }

    if (screen.getSelectionColumns === columns) {
      Reflect.deleteProperty(screen, 'getSelectionColumns');
    }

    tui.resetTextSelection();
  };
};
