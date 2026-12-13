import { allMinesFlagged, generateRandomPairs, getSurroundingPairs, revealEmptyCells } from '../../utils/mines';
import { GameAction } from './action_types'
import { CurrentGameState, GameState, Square, SquareState } from './state_types';

const MINE_COUNT = 10;

const initialState: GameState = {
    board: [],
    gridSize: 0,
    gameState: CurrentGameState.WIP,
  }

function squareAt(state: GameState, x: number, y: number): Square | undefined {
    return state.board[x]?.[y];
}

export default function rootReducer(state = initialState, action: GameAction): GameState {
    switch(action.type){
        case 'CLICK': {
            const square = squareAt(state, action.index_x, action.index_y);
            if (state.gameState !== CurrentGameState.WIP || square?.state !== SquareState.UNOPENED) {
                return state;
            }

            const newState = structuredClone(state);
            const clicked = newState.board[action.index_x][action.index_y];
            clicked.state = SquareState.OPENED;

            if(clicked.hasMine){
                newState.gameState = CurrentGameState.LOST;

                for(let n = 0; n < newState.gridSize; n++){
                    for (let m = 0; m < newState.gridSize; m++){
                        if(newState.board[n][m].hasMine){
                            newState.board[n][m].state = SquareState.OPENED;
                        }
                    }
                }
                return newState;
            }

            revealEmptyCells(newState.board, action.index_x, action.index_y, newState.gridSize, newState.gridSize)
                .forEach(([x, y]) => newState.board[x][y].state = SquareState.OPENED);

            if(allMinesFlagged(newState.board)){
                newState.gameState = CurrentGameState.WON;
            }

            return newState;
        }
        case 'FLAG': {
            const square = squareAt(state, action.index_x, action.index_y);
            if (state.gameState !== CurrentGameState.WIP || square?.state !== SquareState.UNOPENED) {
                return state;
            }

            // Flags never decide a win: the game is won by opening every safe square (see CLICK).
            const newState = structuredClone(state);
            newState.board[action.index_x][action.index_y].state = SquareState.FLAGGED;
            return newState;
        }
        case 'UNFLAG': {
            const square = squareAt(state, action.index_x, action.index_y);
            if (state.gameState !== CurrentGameState.WIP || square?.state !== SquareState.FLAGGED) {
                return state;
            }

            const newState = structuredClone(state);
            newState.board[action.index_x][action.index_y].state = SquareState.UNOPENED;
            return newState;
        }
        case 'NEW_GAME': {
            const gridSize = action.board_size;

            // Initializing board
            // Note that .fill() just sets an reference of the object
            const board: Square[][] = new Array(gridSize);
            for(let n = 0; n < gridSize; n++){
                board[n] = new Array(gridSize);
                for (let m = 0; m < gridSize; m++){
                    board[n][m] = {
                        state:  SquareState.UNOPENED,
                        hasMine: false,
                        nearMines: 0,
                        x: n,
                        y: m,
                    };
                }
            }
            generateRandomPairs(gridSize, gridSize, MINE_COUNT).forEach(([x, y]) => {
                if (board[x][y].hasMine) return;
                board[x][y].hasMine = true;

                getSurroundingPairs(x, y, gridSize - 1, gridSize - 1).forEach(([boardx, boardy]) => {
                    board[boardx][boardy].nearMines += 1;
                });
            });

            return { board, gridSize, gameState: CurrentGameState.WIP };
        }
        default:
            return state;
    }
}
