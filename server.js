const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Servir archivos estáticos desde la carpeta 'public'
app.use(express.static(path.join(__dirname, 'public')));

io.on('connection', (socket) => {
    console.log(`[CONEXIÓN] Cliente conectado: ${socket.id}`);

    // Notificar al cliente su ID asignado
    socket.emit('sistema', `Conectado al servidor con ID: ${socket.id}`);

    // 1. Unirse a una sala o canal temático (room)
    socket.on('unirse_sala', ({ usuario, rol, sala }) => {
        // Salir de salas anteriores (excepto su sala privada por defecto)
        socket.rooms.forEach((r) => {
            if (r !== socket.id) socket.leave(r);
        });

        socket.join(sala);
        socket.data = { usuario, rol, sala };

        console.log(`[SALA] ${usuario} (${rol}) ingresó a -> ${sala}`);

        // Confirmar al usuario y avisar a los demás miembros de esa sala
        socket.emit('sistema', `Te has unido al canal "${sala}" con el rol [${rol}].`);
        socket.to(sala).emit('sistema', `🔔 ${usuario} [${rol}] se unió al canal.`);
    });

    // 2. Enviar y recibir mensajes segmentados por sala
    socket.on('mensaje_sala', (texto) => {
        const { usuario, rol, sala } = socket.data || {};
        if (!sala) {
            socket.emit('sistema', '⚠️ Primero debes unirte a una sala.');
            return;
        }

        const payload = {
            usuario,
            rol,
            sala,
            texto,
            hora: new Date().toLocaleTimeString()
        };

        // Emitir solo a los clientes conectados en esa misma sala
        io.to(sala).emit('nuevo_mensaje', payload);
    });

    // 3. Evento eco (ping-pong) para medición de latencia en clientes concurrentes
    socket.on('ping_latencia', (timestampEnvio, callback) => {
        if (typeof callback === 'function') {
            callback(timestampEnvio);
        }
    });

    // 4. Desconexión
    socket.on('disconnect', () => {
        const { usuario, sala } = socket.data || {};
        console.log(`[DESCONEXIÓN] Cliente desconectado: ${socket.id}`);
        if (sala && usuario) {
            io.to(sala).emit('sistema', `❌ ${usuario} abandonó el canal.`);
        }
    });
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`Servidor WebSocket activo en http://localhost:${PORT}`);
});