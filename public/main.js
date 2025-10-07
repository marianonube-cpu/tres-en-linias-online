const socket = io();

const statusEl = document.getElementById('status');
const gameBoardEl = document.getElementById('game-board');
const restartButton = document.getElementById('restart-button');

let playerSymbol = null;
let gameRoom = null;
let myTurn = false;

const cells = [];

// Crear el tablero
for (let i = 0; i < 9; i++) {
    const cell = document.createElement('div');
    cell.classList.add('cell');
    cell.dataset.index = i;
    cell.addEventListener('click', () => handleCellClick(i));
    gameBoardEl.appendChild(cell);
    cells.push(cell);
}

function handleCellClick(index) {
    if (myTurn && !cells[index].textContent) {
        socket.emit('makeMove', { index, room: gameRoom });
    }
}

function updateStatus() {
    if (myTurn) {
        statusEl.textContent = '¡Es tu turno!';
    } else {
        statusEl.textContent = 'Turno del oponente...';
    }
}

// --- Listeners de Socket.IO ---

socket.on('connect', () => {
    statusEl.textContent = 'Buscando una partida...';
});

socket.on('waiting', () => {
    statusEl.textContent = 'Esperando a otro jugador para empezar...';
});

socket.on('gameStart', (data) => {
    playerSymbol = data.symbol;
    gameRoom = data.room;
    myTurn = data.turn;
    statusEl.textContent = `¡Juego iniciado! Eres ${playerSymbol}.`;
    updateStatus();
});

socket.on('moveMade', (data) => {
    cells[data.index].textContent = data.symbol;
    myTurn = data.turn === socket.id;
    updateStatus();
});

socket.on('gameOver', (data) => {
    myTurn = false;
    if (data.winner === 'draw') {
        statusEl.textContent = '¡Es un empate!';
    } else if (data.winner === playerSymbol) {
        statusEl.textContent = '¡Ganaste!';
    } else {
        statusEl.textContent = '¡Perdiste!';
    }
    restartButton.style.display = 'block';
});

socket.on('opponentLeft', () => {
    myTurn = false;
    statusEl.textContent = 'Tu oponente ha abandonado la partida.';
    restartButton.style.display = 'block';
});

restartButton.addEventListener('click', () => {
    // La forma más sencilla de empezar una nueva partida es recargar la página
    window.location.reload();
});
