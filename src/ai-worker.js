import { chooseMove } from "./ai.js";
import { chooseMove as chooseGomoku } from "./gomoku.js";

self.onmessage = (event) => {
  const { id, board, color, options, mode } = event.data;
  const move = mode === "gomoku" ? chooseGomoku(board, color, options) : chooseMove(board, color, options);
  self.postMessage({ id, move });
};
