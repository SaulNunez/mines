import { Board, Square, SquareState } from "../redux/reducers/state_types";

export type Coordinate = [number, number];

// Returns min(n, x * y) distinct coordinates in [0, x) x [0, y).
// Uses a partial Fisher-Yates shuffle of the cell indices so no pair repeats.
export function generateRandomPairs(x: number, y: number, n: number): [number, number][] {
    const cellCount = x * y;
    const count = Math.max(0, Math.min(n, cellCount));
    const indices = Array.from({ length: cellCount }, (_, i) => i);

    for (let i = 0; i < count; i++) {
        const j = i + Math.floor(Math.random() * (cellCount - i));
        [indices[i], indices[j]] = [indices[j], indices[i]];
    }

    return indices.slice(0, count).map(i => [Math.floor(i / y), i % y]);
}

// All helpers take the board's width and height (its size), so valid
// coordinates are 0 <= x < width and 0 <= y < height.

export function revealEmptyCells(board: Board, x: number, y: number, width: number, height: number, visited: Set<string> = new Set()): Coordinate[] {
    if (x < 0 || y < 0 || x >= width || y >= height) return [];
    if (visited.has(`${x},${y}`)) return [];
    if (board[x][y].state === SquareState.FLAGGED) return [];

    visited.add(`${x},${y}`);
    let result: Coordinate[] = [[x, y]];

    if (board[x][y].nearMines === 0) {
        for (const [nx, ny] of getSurroundingPairs(x, y, width, height)) {
            result = result.concat(revealEmptyCells(board, nx, ny, width, height, visited));
        }
    }

    return result;
}

export function getSurroundingPairs(x: number, y: number, width: number, height: number): Coordinate[] {
    const directions = [
        [-1, -1], [0, -1], [1, -1],
        [-1, 0],          [1, 0],
        [-1, 1], [0, 1], [1, 1]
    ];

    const result: Coordinate[] = [];

    for (const [dx, dy] of directions) {
        const newX = x + dx;
        const newY = y + dy;

        if (newX >= 0 && newX < width && newY >= 0 && newY < height) {
            result.push([newX, newY]);
        }
    }

    return result;
}

// The player has won when every safe square is open and no mine has been opened.
// Flags don't affect the result.
export function hasPlayerWon(board: Board): boolean {
    return board.every(row =>
        row.every(cell => cell.hasMine ? cell.state !== SquareState.OPENED : cell.state === SquareState.OPENED)
    );
}
