import { chooseMove } from "./ai.js";

self.onmessage = (event) => {
  const { id, board, color, options } = event.data;
  const move = chooseMove(board, color, options);
  self.postMessage({ id, move });
};
