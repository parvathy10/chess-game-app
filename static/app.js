const boardElement = document.getElementById("board");
const gameStatus = document.getElementById("game-status");
const lastMoveElement = document.getElementById("last-move");
const humanColorSelect = document.getElementById("human-color");
const newGameButton = document.getElementById("new-game");
const playerSideElement = document.getElementById("player-side");
const botSideElement = document.getElementById("bot-side");

let currentFen = initialFen;
let currentTurn = initialTurn;
let humanColor = initialHumanColor;
let botColor = initialBotColor;
let currentStatus = initialStatus;
let selectedSquare = null;
let lastBotMoveSquares = [];

const pieceUnicode = {
    p: "♟",
    r: "♜",
    n: "♞",
    b: "♝",
    q: "♛",
    k: "♚",
    P: "♙",
    R: "♖",
    N: "♘",
    B: "♗",
    Q: "♕",
    K: "♔",
};

function fenToGrid(fen) {
    const [position] = fen.split(" ");
    const ranks = position.split("/");
    return ranks.map(rank => {
        const squares = [];
        for (const char of rank) {
            if (Number.isInteger(Number(char))) {
                for (let i = 0; i < Number(char); i += 1) {
                    squares.push("");
                }
            } else {
                squares.push(char);
            }
        }
        return squares;
    });
}

function getSquareName(fileIndex, rankIndex) {
    const files = ["a", "b", "c", "d", "e", "f", "g", "h"];
    return `${files[fileIndex]}${8 - rankIndex}`;
}

function renderBoard(fen) {
    boardElement.innerHTML = "";
    const grid = fenToGrid(fen);
    const flipped = humanColor === "black";
    const displayGrid = flipped ? grid.map(rank => rank.slice().reverse()).reverse() : grid;

    displayGrid.forEach((rank, displayRankIndex) => {
        rank.forEach((piece, displayFileIndex) => {
            const actualRankIndex = flipped ? 7 - displayRankIndex : displayRankIndex;
            const actualFileIndex = flipped ? 7 - displayFileIndex : displayFileIndex;
            const squareName = getSquareName(actualFileIndex, actualRankIndex);
            const square = document.createElement("div");
            const isLight = (displayFileIndex + displayRankIndex) % 2 === 0;

            square.className = `square ${isLight ? "light" : "dark"}`;
            square.dataset.square = squareName;
            square.innerText = piece ? pieceUnicode[piece] || piece : "";
            square.addEventListener("click", () => handleSquareClick(squareName, piece));
            if (selectedSquare === squareName) {
                square.classList.add("selected");
            }
            if (lastBotMoveSquares && lastBotMoveSquares.includes(squareName)) {
                square.classList.add("bot-move");
            }
            boardElement.appendChild(square);
        });
    });
}

function updateStatus(status, turn, error) {
    currentTurn = turn;
    currentStatus = status;
    selectedSquare = null;

    playerSideElement.textContent = humanColor;
    botSideElement.textContent = botColor;

    if (error) {
        gameStatus.innerText = `Error: ${error}`;
        gameStatus.style.color = "#f87171";
        return;
    }

    gameStatus.style.color = "#d1d5db";
    if (status === "playing") {
        gameStatus.innerText = `You are ${humanColor} | Bot is ${botColor} | Turn: ${turn}`;
    } else {
        gameStatus.innerText = `Game over: ${status} | You were ${humanColor}, bot was ${botColor}`;
    }

    if (currentStatus === "playing") {
        lastMoveElement.innerText = "Bot is waiting for your move.";
    }
}

function handleSquareClick(squareName, piece) {
    if (currentTurn !== humanColor) {
        return;
    }

    const isPieceOwner = piece && ((humanColor === "white" && piece === piece.toUpperCase()) || (humanColor === "black" && piece === piece.toLowerCase()));
    if (selectedSquare === null) {
        if (!isPieceOwner) {
            return;
        }
        selectedSquare = squareName;
        renderBoard(currentFen);
        return;
    }

    if (selectedSquare === squareName) {
        selectedSquare = null;
        renderBoard(currentFen);
        return;
    }

    const move = selectedSquare + squareName;
    selectedSquare = null;
    sendMove(move);
}

async function sendMove(move) {
    const response = await fetch("/move", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ move }),
    });
    const result = await response.json();

    if (!response.ok) {
        updateStatus(result.game.status || "playing", result.game.turn || currentTurn, result.error);
        currentFen = result.game.fen || currentFen;
        renderBoard(currentFen);
        return;
    }

    currentFen = result.fen;
    if (result.bot_move) {
        lastBotMoveSquares = [result.bot_move.slice(0, 2), result.bot_move.slice(2)];
        lastMoveElement.innerText = `Bot moved: ${result.bot_move}`;
    } else {
        lastBotMoveSquares = [];
        lastMoveElement.innerText = "Bot is thinking...";
    }
    updateStatus(result.status, result.turn);
    renderBoard(currentFen);
}

async function newGame() {
    humanColor = humanColorSelect.value;
    const response = await fetch("/new_game", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ human_color: humanColor }),
    });

    const result = await response.json();
    botColor = result.bot_color;
    currentFen = result.fen;
    currentTurn = result.turn;
    currentStatus = result.status;
    if (result.bot_move) {
        lastBotMoveSquares = [result.bot_move.slice(0, 2), result.bot_move.slice(2)];
        lastMoveElement.innerText = `Bot moved: ${result.bot_move}`;
    } else {
        lastBotMoveSquares = [];
        lastMoveElement.innerText = "Bot is waiting for your move.";
    }
    updateStatus(currentStatus, currentTurn);
    renderBoard(currentFen);
}

newGameButton.addEventListener("click", newGame);

window.addEventListener("load", () => {
    humanColorSelect.value = initialHumanColor;
    botColor = initialBotColor;
    currentTurn = initialTurn;
    currentStatus = initialStatus;
    playerSideElement.textContent = humanColor;
    botSideElement.textContent = botColor;

    renderBoard(currentFen);
    updateStatus(currentStatus, currentTurn);
    lastMoveElement.innerText = initialStatus === "playing" ? "Bot is waiting for your move." : "";
});
