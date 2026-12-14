import { hasPlayerWon, generateRandomPairs, getSurroundingPairs, revealEmptyCells } from '../mines';
import { Board, SquareState } from '../../redux/reducers/state_types';

function board(size: number, mines: [number, number][], open: [number, number][] = [], flags: [number, number][] = []): Board {
  const b: Board = Array.from({ length: size }, (_, x) =>
    Array.from({ length: size }, (_, y) => ({ x, y, hasMine: false, nearMines: 0, state: SquareState.UNOPENED })));
  mines.forEach(([x, y]) => {
    b[x][y].hasMine = true;
    getSurroundingPairs(x, y, size, size).forEach(([nx, ny]) => b[nx][ny].nearMines++);
  });
  open.forEach(([x, y]) => (b[x][y].state = SquareState.OPENED));
  flags.forEach(([x, y]) => (b[x][y].state = SquareState.FLAGGED));
  return b;
}

describe('getSurroundingPairs (takes board width and height)', () => {
  it.each([
    ['corner', 0, 0, 3],
    ['edge', 0, 4, 5],
    ['centre', 4, 4, 8],
    ['far corner', 8, 8, 3],
  ])('%s has the right neighbour count', (_n, x, y, n) => {
    expect(getSurroundingPairs(x, y, 9, 9)).toHaveLength(n);
  });

  it('excludes coordinates equal to the width or height', () => {
    expect(getSurroundingPairs(2, 2, 3, 3)).toEqual(expect.arrayContaining([[1, 1], [1, 2], [2, 1]]));
    expect(getSurroundingPairs(2, 2, 3, 3)).toHaveLength(3);
  });

  it('handles non-square boards', () => {
    expect(getSurroundingPairs(1, 0, 3, 1)).toEqual(expect.arrayContaining([[0, 0], [2, 0]]));
    expect(getSurroundingPairs(1, 0, 3, 1)).toHaveLength(2);
  });

  it('never returns the cell itself or out-of-range cells', () => {
    const r = getSurroundingPairs(0, 0, 3, 3);
    expect(r).toEqual(expect.arrayContaining([[1, 0], [0, 1], [1, 1]]));
    expect(r).not.toContainEqual([0, 0]);
  });
});

describe('generateRandomPairs', () => {
  it('returns n pairs inside [0,x) x [0,y)', () => {
    const r = generateRandomPairs(9, 5, 10);
    expect(r).toHaveLength(10);
    r.forEach(([a, b]) => {
      expect(a).toBeGreaterThanOrEqual(0); expect(a).toBeLessThan(9);
      expect(b).toBeGreaterThanOrEqual(0); expect(b).toBeLessThan(5);
    });
  });

  it('returns unique pairs', () => {
    const spy = jest.spyOn(Math, 'random').mockReturnValue(0);
    const r = generateRandomPairs(9, 9, 3);
    spy.mockRestore();
    expect(new Set(r.map(p => p.join())).size).toBe(3);
  });
});

describe('revealEmptyCells', () => {
  it('returns only the start cell when it is numbered', () => {
    expect(revealEmptyCells(board(3, [[0, 0]]), 1, 1, 3, 3)).toEqual([[1, 1]]);
  });

  it('returns every non-mine cell for a single corner mine', () => {
    const r = revealEmptyCells(board(4, [[0, 0]]), 3, 3, 4, 4);
    expect(r).toHaveLength(15);
    expect(r).not.toContainEqual([0, 0]);
  });

  it('returns no duplicates', () => {
    const r = revealEmptyCells(board(9, []), 4, 4, 9, 9);
    expect(new Set(r.map(p => p.join())).size).toBe(r.length);
    expect(r).toHaveLength(81);
  });
});

describe('hasPlayerWon', () => {
  it('false while safe cells are still unopened', () => {
    expect(hasPlayerWon(board(2, [[0, 0]], [[0, 1]]))).toBe(false);
  });
  it('true when every safe cell is open, mines unflagged', () => {
    expect(hasPlayerWon(board(2, [[0, 0]], [[0, 1], [1, 0], [1, 1]]))).toBe(true);
  });
  it('true when every safe cell is open, mines flagged', () => {
    expect(hasPlayerWon(board(2, [[0, 0]], [[0, 1], [1, 0], [1, 1]], [[0, 0]]))).toBe(true);
  });
  it('false when a mine has been opened, even with every safe square open', () => {
    expect(hasPlayerWon(board(2, [[0, 0]], [[0, 0], [0, 1], [1, 0], [1, 1]]))).toBe(false);
  });
  it('false when only the mines are flagged', () => {
    expect(hasPlayerWon(board(2, [[0, 0]], [], [[0, 0]]))).toBe(false);
  });
});
