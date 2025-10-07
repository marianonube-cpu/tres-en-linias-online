const express = require('express');
const http = require('http');
const socketIo = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const PORT = process.env.PORT || 3000;

// Servir los archivos estáticos del cliente (HTML, CSS, JS)
app.use(express.static('public'));

let waitingPlayer = null;
let rooms = {};

io.on('connection', (socket) => {
    console.log('Un jugador se ha conectado:', socket.id);

    if (waitingPlayer) {
        // Si hay un jugador esperando, empezamos el juego
        const room = `${waitingPlayer.id}#${socket.id}`;

        // Unir a ambos jugadores a la sala
        waitingPlayer.join(room);
        socket.join(room);

        rooms[room] = { players: [waitingPlayer.id, socket.id], board: Array(9).fill(null), turn: waitingPlayer.id };

        // Asignar símbolos y empezar el juego
        io.to(waitingPlayer.id).emit('gameStart', { symbol: 'X', room, turn: true });
        io.to(socket.id).emit('gameStart', { symbol: 'O', room, turn: false });

        console.log(`Juego iniciado en la sala ${room} entre ${waitingPlayer.id} y ${socket.id}`);
        waitingPlayer = null; // Ya no hay nadie esperando
    } else {
        // Si no hay nadie, este jugador espera
        waitingPlayer = socket;
        socket.emit('waiting');
        console.log('Un jugador está esperando:', socket.id);
    }

    socket.on('makeMove', (data) => {
        const { index, room } = data;
        const game = rooms[room];

        if (game && game.turn === socket.id && !game.board[index]) {
            const symbol = game.players[0] === socket.id ? 'X' : 'O';
            game.board[index] = symbol;
            game.turn = game.players.find(p => p !== socket.id);

            // Enviar el movimiento a todos en la sala
            io.to(room).emit('moveMade', { index, symbol, turn: game.turn });

            // Comprobar si hay un ganador
            const winner = checkWinner(game.board);
            if (winner) {
                io.to(room).emit('gameOver', { winner });
                delete rooms[room];
            } else if (game.board.every(cell => cell !== null)) {
                // Comprobar si hay empate
                io.to(room).emit('gameOver', { winner: 'draw' });
                delete rooms[room];
            }
        }
    });

    socket.on('disconnect', () => {
        console.log('Un jugador se ha desconectado:', socket.id);
        if (waitingPlayer === socket) {
            waitingPlayer = null;
        }
        // Notificar al otro jugador si estaba en una partida
        for (const room in rooms) {
            if (rooms[room].players.includes(socket.id)) {
                const otherPlayer = rooms[room].players.find(p => p !== socket.id);
                io.to(otherPlayer).emit('opponentLeft');
                delete rooms[room];
                break;
            }
        }
    });
});

function checkWinner(board) {
    const winningCombos = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6]
    ];

    for (let combo of winningCombos) {
        const [a, b, c] = combo;
        if (board[a] && board[a] === board[b] && board[a] === board[c]) {
            return board[a];
        }
    }
    return null;
}

server.listen(PORT, () => {
    console.log(`Servidor escuchando en el puerto ${PORT}`);
});
