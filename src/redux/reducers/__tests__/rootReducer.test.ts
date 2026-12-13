import rootReducer from '../index';
import { GameAction } from '../action_types';
import { CurrentGameState, GameState, SquareState } from '../state_types';
import { generateRandomPairs } from '../../../utils/mines';

// Make mine placement deterministic; keep the other helpers real.
jest.mock('../../../utils/mines', () => ({
  ...jest.requireActual('../../../utils/mines'),
  generateRandomPairs: jest.fn(),
}));
const mockPairs = generateRandomPairs as jest.MockedFunction<typeof generateRandomPairs>;

type Pair = [number, number];

function newGame(size: number, mines: Pair[]): GameState {
  mockPairs.mockReturnValueOnce(mines);
  return rootReducer(undefined, { type: 'NEW_GAME', board_size: size });
}
const click = (s: GameState, x: number, y: number) => rootReducer(s, { type: 'CLICK', index_x: x, index_y: y });
const flag = (s: GameState, x: number, y: number) => rootReducer(s, { type: 'FLAG', index_x: x, index_y: y });
const unflag = (s: GameState, x: number, y: number) => rootReducer(s, { type: 'UNFLAG', index_x: x, index_y: y });
const cells = (s: GameState) => s.board.flat();
const opened = (s: GameState) => cells(s).filter(c => c.state === SquareState.OPENED).map(c => [c.x, c.y]);

beforeEach(() => mockPairs.mockReset());

describe('initial state', () => {
  it('returns an empty WIP game for an unknown action', () => {
    const s = rootReducer(undefined, { type: '@@INIT' } as unknown as GameAction);
    expect(s).toEqual({ board: [], gridSize: 0, gameState: CurrentGameState.WIP });
  });

  it('returns the same reference for an unknown action', () => {
    const s = newGame(3, [[0, 0]]);
    expect(rootReducer(s, { type: 'SOMETHING_ELSE' } as unknown as GameAction)).toBe(s);
  });
});

describe('NEW_GAME', () => {
  it('builds a size x size board of unopened squares with their own coordinates', () => {
    const s = newGame(4, []);
    expect(s.gridSize).toBe(4);
    expect(s.board).toHaveLength(4);
    s.board.forEach((row, x) => {
      expect(row).toHaveLength(4);
      row.forEach((c, y) => expect(c).toMatchObject({ x, y, state: SquareState.UNOPENED }));
    });
  });

  it('squares are distinct objects (no shared references)', () => {
    const s = newGame(3, []);
    s.board[0][0].hasMine = true;
    expect(s.board[0][1].hasMine).toBe(false);
    expect(s.board[1][0].hasMine).toBe(false);
  });

  it('asks for 10 mines within the board bounds', () => {
    newGame(9, []);
    expect(mockPairs).toHaveBeenCalledWith(9, 9, 10);
  });

  it('places mines exactly where generated', () => {
    const s = newGame(5, [[0, 0], [2, 3], [4, 4]]);
    const mines = cells(s).filter(c => c.hasMine).map(c => [c.x, c.y]);
    expect(mines).toEqual([[0, 0], [2, 3], [4, 4]]);
  });

  it('computes nearMines for corner, edge and centre mines', () => {
    const s = newGame(5, [[0, 0], [2, 2]]);
    // neighbours of (0,0): (0,1)(1,0)(1,1); (1,1) is also next to (2,2)
    expect(s.board[0][1].nearMines).toBe(1);
    expect(s.board[1][0].nearMines).toBe(1);
    expect(s.board[1][1].nearMines).toBe(2);
    expect(s.board[3][3].nearMines).toBe(1);
    expect(s.board[4][4].nearMines).toBe(0);
    expect(s.board[0][4].nearMines).toBe(0);
  });

  it('resets a finished game back to WIP', () => {
    const lost = click(newGame(3, [[0, 0]]), 0, 0);
    expect(lost.gameState).toBe(CurrentGameState.LOST);
    mockPairs.mockReturnValueOnce([[1, 1]]);
    const fresh = rootReducer(lost, { type: 'NEW_GAME', board_size: 3 });
    expect(fresh.gameState).toBe(CurrentGameState.WIP);
    expect(cells(fresh).every(c => c.state === SquareState.UNOPENED)).toBe(true);
  });

  it('does not double-count when the generator returns the same pair twice', () => {
    const s = newGame(3, [[0, 0], [0, 0]]);
    expect(s.board[1][1].nearMines).toBe(1);
  });

  it('handles a zero-sized board without crashing', () => {
    mockPairs.mockImplementation(jest.requireActual('../../../utils/mines').generateRandomPairs);
    const s = rootReducer(undefined, { type: 'NEW_GAME', board_size: 0 });
    expect(s).toEqual({ board: [], gridSize: 0, gameState: CurrentGameState.WIP });
  });

  it('always places exactly 10 distinct mines (real generator)', () => {
    mockPairs.mockImplementation(jest.requireActual('../../../utils/mines').generateRandomPairs);
    for (let i = 0; i < 50; i++) {
      const s = rootReducer(undefined, { type: 'NEW_GAME', board_size: 9 });
      expect(cells(s).filter(c => c.hasMine)).toHaveLength(10);
    }
  });
});

describe('CLICK', () => {
  it('opens only the clicked square when it has neighbouring mines', () => {
    const s = click(newGame(3, [[0, 0]]), 1, 1);
    expect(opened(s)).toEqual([[1, 1]]);
    expect(s.gameState).toBe(CurrentGameState.WIP);
  });

  it('flood-fills empty squares and stops at numbered squares', () => {
    // mine in top-left; clicking the far corner should open everything but the mine
    const s = click(newGame(4, [[0, 0]]), 3, 3);
    expect(opened(s)).toHaveLength(15);
    expect(s.board[0][0].state).toBe(SquareState.UNOPENED);
  });

  it('flood-fill does not cross a wall of numbered squares', () => {
    // column of mines at y=2 splits a 5x5 board
    const s = click(newGame(5, [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2]]), 0, 0);
    cells(s).forEach(c => {
      expect(c.state === SquareState.OPENED).toBe(c.y <= 1);
    });
  });

  it('clicking a mine loses and reveals every mine, but no safe squares', () => {
    const s = click(newGame(4, [[0, 0], [3, 3]]), 0, 0);
    expect(s.gameState).toBe(CurrentGameState.LOST);
    expect(s.board[0][0].state).toBe(SquareState.OPENED);
    expect(s.board[3][3].state).toBe(SquareState.OPENED);
    expect(opened(s)).toHaveLength(2);
  });

  it('wins when the last safe square is opened', () => {
    let s = newGame(2, [[0, 0]]);
    s = click(s, 0, 1);
    s = click(s, 1, 0);
    expect(s.gameState).toBe(CurrentGameState.WIP);
    s = click(s, 1, 1);
    expect(s.gameState).toBe(CurrentGameState.WON);
  });

  it('does not mutate the previous state', () => {
    const before = newGame(3, [[0, 0]]);
    const snapshot = structuredClone(before);
    click(before, 2, 2);
    expect(before).toEqual(snapshot);
  });

  it('does not open flagged squares during flood-fill', () => {
    let s = newGame(4, [[0, 0]]);
    s = flag(s, 3, 2);
    s = click(s, 3, 3);
    expect(s.board[3][2].state).toBe(SquareState.FLAGGED);
  });

  it('ignores a click on a flagged square', () => {
    const s = flag(newGame(3, [[0, 0]]), 0, 0);
    expect(click(s, 0, 0).gameState).toBe(CurrentGameState.WIP);
  });

  it('ignores a click before any game has started', () => {
    const empty = rootReducer(undefined, { type: '@@INIT' } as unknown as GameAction);
    expect(click(empty, 0, 0)).toBe(empty);
  });

  it('ignores a click on an already opened square', () => {
    const s = click(newGame(3, [[0, 0]]), 1, 1);
    expect(click(s, 1, 1)).toBe(s);
  });

  it('ignores clicks once the game is over', () => {
    const lost = click(newGame(3, [[0, 0]]), 0, 0);
    expect(click(lost, 2, 2).board[2][2].state).toBe(SquareState.UNOPENED);
  });
});

describe('FLAG / UNFLAG', () => {
  it('FLAG marks the square and keeps the game in progress', () => {
    const s = flag(newGame(3, [[0, 0]]), 0, 0);
    expect(s.board[0][0].state).toBe(SquareState.FLAGGED);
    expect(s.gameState).toBe(CurrentGameState.WIP);
  });

  it('flagging every mine without opening safe squares does not win', () => {
    const s = flag(newGame(3, [[0, 0]]), 0, 0);
    expect(s.gameState).toBe(CurrentGameState.WIP);
  });

  it('UNFLAG returns the square to unopened', () => {
    const s = unflag(flag(newGame(3, [[0, 0]]), 1, 1), 1, 1);
    expect(s.board[1][1].state).toBe(SquareState.UNOPENED);
  });

  it('UNFLAG does nothing on a square that is not flagged', () => {
    const s = newGame(3, [[0, 0]]);
    expect(unflag(s, 1, 1)).toBe(s);
  });

  it('FLAG does nothing once the game is over', () => {
    const lost = click(newGame(3, [[0, 0]]), 0, 0);
    expect(flag(lost, 2, 2)).toBe(lost);
  });

  it('FLAG does nothing on an opened square', () => {
    const s = flag(click(newGame(3, [[0, 0]]), 1, 1), 1, 1);
    expect(s.board[1][1].state).toBe(SquareState.OPENED);
  });
});
