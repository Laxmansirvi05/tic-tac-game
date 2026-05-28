const WINNING_COMBINATIONS = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

const HUMAN_PLAYER = "X";
const COMPUTER_PLAYER = "O";

const cells = Array.from(document.querySelectorAll(".cell"));
const boardElement = document.querySelector("#board");
const winningLine = document.querySelector("#winning-line");
const statusText = document.querySelector("#status-text");
const pulseDot = document.querySelector(".pulse-dot");
const modeButtons = Array.from(document.querySelectorAll("[data-mode]"));
const difficultyButtons = Array.from(document.querySelectorAll("[data-difficulty]"));
const difficultyControl = document.querySelector(".difficulty-control");
const resetGameButton = document.querySelector("#reset-game");
const resetScoresButton = document.querySelector("#reset-scores");
const scoreXElement = document.querySelector("#score-x");
const scoreOElement = document.querySelector("#score-o");
const scoreDrawElement = document.querySelector("#score-draw");
const scoreXLabel = document.querySelector("#score-x-label");
const scoreOLabel = document.querySelector("#score-o-label");

let board = Array(9).fill("");
let currentPlayer = HUMAN_PLAYER;
let gameActive = true;
let mode = "pvp";
let difficulty = "hard";
let scores = {
  pvp: {
    x: 0,
    o: 0,
    draws: 0,
  },
  pvc: {
    x: 0,
    o: 0,
    draws: 0,
  },
};
let winningCombo = null;

/**
 * Paints the complete UI from state.
 * Keeping rendering centralized makes mode changes, resets, and AI moves predictable.
 */
function render() {
  const activeScores = scores[mode];
  const computerMode = mode === "pvc";

  cells.forEach((cell, index) => {
    const value = board[index];
    const isWinningCell = winningCombo?.includes(index);

    if ((cell.dataset.value || "") !== value) {
      cell.innerHTML = value ? `<span class="mark ${value.toLowerCase()}">${value}</span>` : "";
      cell.dataset.value = value;
    }

    cell.disabled = !gameActive || Boolean(value) || isComputerTurn();
    cell.classList.toggle("is-winning", Boolean(isWinningCell));
    cell.setAttribute("aria-label", `Cell ${index + 1}${value ? `, ${value}` : ""}`);
  });

  scoreXElement.textContent = activeScores.x;
  scoreOElement.textContent = activeScores.o;
  scoreDrawElement.textContent = activeScores.draws;

  scoreXLabel.textContent = computerMode ? "Human Wins" : "Player 1 Wins";
  scoreOLabel.textContent = computerMode ? "Computer Wins" : "Player 2 Wins";

  difficultyControl.classList.toggle("is-visible", computerMode);
  difficultyControl.setAttribute("aria-hidden", String(!computerMode));
  difficultyButtons.forEach((button) => {
    button.disabled = !computerMode;
  });
  setStatusMessage();
  setWinningLine();
}

/**
 * Gives the user immediate, compact feedback about whose move is next or who won.
 */
function setStatusMessage() {
  pulseDot.classList.remove("o-turn", "draw-turn");

  if (!gameActive && winningCombo) {
    const winner = board[winningCombo[0]];
    const label = getPlayerLabel(winner);
    statusText.textContent = `${label} wins`;
    pulseDot.classList.toggle("o-turn", winner === COMPUTER_PLAYER);
    return;
  }

  if (!gameActive) {
    statusText.textContent = "Draw";
    pulseDot.classList.add("draw-turn");
    return;
  }

  statusText.textContent = `${getPlayerLabel(currentPlayer)} turn`;
  pulseDot.classList.toggle("o-turn", currentPlayer === COMPUTER_PLAYER);
}

/**
 * Converts X/O into labels that match the selected game mode.
 */
function getPlayerLabel(player) {
  if (mode === "pvc") {
    return player === HUMAN_PLAYER ? "Human" : "Computer";
  }

  return player === HUMAN_PLAYER ? "Player 1" : "Player 2";
}

/**
 * Handles a cell click, then lets the computer answer when required.
 */
function handleCellClick(event) {
  const index = Number(event.currentTarget.dataset.index);

  if (!gameActive || board[index] || isComputerTurn()) {
    return;
  }

  makeMove(index, currentPlayer);

  if (gameActive && isComputerTurn()) {
    queueComputerMove();
  }
}

/**
 * Places one marker, checks for an ending, and swaps the turn when play continues.
 */
function makeMove(index, player) {
  board[index] = player;
  const result = evaluateBoard(board);

  if (result.winner) {
    winningCombo = result.combo;
    gameActive = false;
    incrementScore(result.winner);
    render();
    return;
  }

  if (result.draw) {
    gameActive = false;
    scores[mode].draws += 1;
    render();
    return;
  }

  currentPlayer = player === HUMAN_PLAYER ? COMPUTER_PLAYER : HUMAN_PLAYER;
  render();
}

/**
 * Returns the current winner or draw status for any board array.
 * Minimax uses this same function so the UI and AI agree on game rules.
 */
function evaluateBoard(boardState) {
  for (const combo of WINNING_COMBINATIONS) {
    const [a, b, c] = combo;

    if (boardState[a] && boardState[a] === boardState[b] && boardState[a] === boardState[c]) {
      return {
        winner: boardState[a],
        combo,
        draw: false,
      };
    }
  }

  return {
    winner: null,
    combo: null,
    draw: boardState.every(Boolean),
  };
}

function incrementScore(winner) {
  if (winner === HUMAN_PLAYER) {
    scores[mode].x += 1;
  } else {
    scores[mode].o += 1;
  }
}

function isComputerTurn() {
  return mode === "pvc" && currentPlayer === COMPUTER_PLAYER && gameActive;
}

/**
 * A short delay makes the AI feel intentional and lets the human move animation breathe.
 */
function queueComputerMove() {
  window.setTimeout(() => {
    if (!isComputerTurn()) {
      return;
    }

    const move = getComputerMove();
    makeMove(move, COMPUTER_PLAYER);
  }, 420);
}

function getComputerMove() {
  if (difficulty === "easy") {
    return getRandomMove(board);
  }

  if (difficulty === "medium") {
    return getMediumMove();
  }

  return getBestMove(board);
}

/**
 * Medium is strong enough to feel reactive, but deliberately imperfect.
 * Half the time it plays a tactical move; otherwise it chooses randomly.
 */
function getMediumMove() {
  if (Math.random() < 0.5) {
    return getRandomMove(board);
  }

  return findImmediateMove(COMPUTER_PLAYER) ?? findImmediateMove(HUMAN_PLAYER) ?? getRandomMove(board);
}

function getRandomMove(boardState) {
  const moves = getAvailableMoves(boardState);
  return moves[Math.floor(Math.random() * moves.length)];
}

/**
 * Finds a one-turn win for the selected player.
 * The same helper lets the medium AI either win now or block the human.
 */
function findImmediateMove(player) {
  return getAvailableMoves(board).find((move) => {
    const boardCopy = [...board];
    boardCopy[move] = player;
    return evaluateBoard(boardCopy).winner === player;
  });
}

/**
 * Hard mode uses minimax, so the computer always picks the best possible outcome.
 * Scores are adjusted by depth so quicker wins and slower losses are preferred.
 */
function getBestMove(boardState) {
  let bestScore = -Infinity;
  let bestMove = null;

  for (const move of getAvailableMoves(boardState)) {
    boardState[move] = COMPUTER_PLAYER;
    const score = minimax(boardState, 0, false);
    boardState[move] = "";

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}

function minimax(boardState, depth, isMaximizing) {
  const result = evaluateBoard(boardState);

  if (result.winner === COMPUTER_PLAYER) {
    return 10 - depth;
  }

  if (result.winner === HUMAN_PLAYER) {
    return depth - 10;
  }

  if (result.draw) {
    return 0;
  }

  if (isMaximizing) {
    let bestScore = -Infinity;

    for (const move of getAvailableMoves(boardState)) {
      boardState[move] = COMPUTER_PLAYER;
      bestScore = Math.max(bestScore, minimax(boardState, depth + 1, false));
      boardState[move] = "";
    }

    return bestScore;
  }

  let bestScore = Infinity;

  for (const move of getAvailableMoves(boardState)) {
    boardState[move] = HUMAN_PLAYER;
    bestScore = Math.min(bestScore, minimax(boardState, depth + 1, true));
    boardState[move] = "";
  }

  return bestScore;
}

function getAvailableMoves(boardState) {
  return boardState
    .map((value, index) => (value ? null : index))
    .filter((index) => index !== null);
}

/**
 * Computes the exact center-to-center win line from live cell positions.
 * This keeps the animation aligned at every responsive size.
 */
function setWinningLine() {
  winningLine.classList.remove("is-visible");

  if (!winningCombo) {
    return;
  }

  const [startIndex, , endIndex] = winningCombo;
  const boardRect = boardElement.getBoundingClientRect();
  const startRect = cells[startIndex].getBoundingClientRect();
  const endRect = cells[endIndex].getBoundingClientRect();
  const startX = startRect.left + startRect.width / 2 - boardRect.left;
  const startY = startRect.top + startRect.height / 2 - boardRect.top;
  const endX = endRect.left + endRect.width / 2 - boardRect.left;
  const endY = endRect.top + endRect.height / 2 - boardRect.top;
  const deltaX = endX - startX;
  const deltaY = endY - startY;
  const length = Math.hypot(deltaX, deltaY);
  const angle = Math.atan2(deltaY, deltaX) * (180 / Math.PI);

  winningLine.style.setProperty("--line-x", `${startX}px`);
  winningLine.style.setProperty("--line-y", `${startY}px`);
  winningLine.style.setProperty("--line-length", `${length}px`);
  winningLine.style.setProperty("--line-angle", `${angle}deg`);

  requestAnimationFrame(() => {
    winningLine.classList.add("is-visible");
  });
}

function resetBoard() {
  board = Array(9).fill("");
  currentPlayer = HUMAN_PLAYER;
  gameActive = true;
  winningCombo = null;
  render();
}

function resetScores() {
  scores[mode] = {
    x: 0,
    o: 0,
    draws: 0,
  };
  resetBoard();
}

function setMode(nextMode) {
  mode = nextMode;

  modeButtons.forEach((button) => {
    const isActive = button.dataset.mode === nextMode;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });

  resetBoard();
}

function setDifficulty(nextDifficulty) {
  difficulty = nextDifficulty;

  difficultyButtons.forEach((button) => {
    const isActive = button.dataset.difficulty === nextDifficulty;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });

  resetBoard();
}

cells.forEach((cell) => cell.addEventListener("click", handleCellClick));
modeButtons.forEach((button) => {
  button.addEventListener("click", () => setMode(button.dataset.mode));
});
difficultyButtons.forEach((button) => {
  button.addEventListener("click", () => setDifficulty(button.dataset.difficulty));
});
resetGameButton.addEventListener("click", resetBoard);
resetScoresButton.addEventListener("click", resetScores);
window.addEventListener("resize", () => {
  if (winningCombo) {
    setWinningLine();
  }
});

render();
