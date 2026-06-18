const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const STATE_FILE = path.join(__dirname, 'state.json');

let sharedState = {};
try {
  sharedState = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  console.log('Loaded saved state from state.json');
} catch {
  sharedState = {};
}

function saveState() {
  fs.writeFileSync(STATE_FILE, JSON.stringify(sharedState));
}

app.use(express.static(path.join(__dirname, 'public')));

io.on('connection', (socket) => {
  const count = io.sockets.sockets.size;
  console.log(`+ connected [${socket.id.slice(0, 6)}] — ${count} online`);

  socket.emit('full-state', sharedState);
  io.emit('user-count', count);

  socket.on('update', ({ key, value }) => {
    sharedState[key] = value;
    saveState();
    socket.broadcast.emit('update', { key, value });
  });

  socket.on('reset', () => {
    sharedState = {};
    saveState();
    socket.broadcast.emit('reset');
  });

  socket.on('disconnect', () => {
    const count = io.sockets.sockets.size;
    console.log(`- disconnected [${socket.id.slice(0, 6)}] — ${count} online`);
    io.emit('user-count', count);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  const { networkInterfaces } = require('os');
  const nets = networkInterfaces();
  let localIP = 'localhost';
  for (const iface of Object.values(nets)) {
    for (const net of iface) {
      if (net.family === 'IPv4' && !net.internal) { localIP = net.address; break; }
    }
  }
  console.log(`\nLive roadmap running`);
  console.log(`  Local:   http://localhost:${PORT}`);
  console.log(`  Network: http://${localIP}:${PORT}  ← share this with your teammate\n`);
});
