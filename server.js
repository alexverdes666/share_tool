// Custom Node server: serves Next.js and attaches a WebSocket signaling
// server on /ws. The WS layer only relays opaque ciphertext between the two
// clients of a room — it never sees plaintext and keeps nothing on disk.
const http = require('http');
const next = require('next');
const { WebSocketServer, WebSocket } = require('ws');

const dev = process.env.NODE_ENV !== 'production';
const port = parseInt(process.env.PORT || '3000', 10);
const app = next({ dev });
const handle = app.getRequestHandler();

const ROOM_TTL_MS = 5 * 60 * 1000; // 5-minute session lifetime
const MAX_CLIENTS = 2;

/** @type {Map<string, { clients: Set<import('ws').WebSocket>, timer: NodeJS.Timeout, expiresAt: number }>} */
const rooms = new Map();

function send(ws, obj) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(obj));
  }
}

function destroyRoom(roomId, notifyExpired) {
  const room = rooms.get(roomId);
  if (!room) return;
  clearTimeout(room.timer);
  rooms.delete(roomId);
  for (const client of room.clients) {
    if (notifyExpired) send(client, { type: 'expired' });
    try {
      client.close();
    } catch {
      // already closed
    }
  }
}

app.prepare().then(() => {
  const server = http.createServer((req, res) => handle(req, res));
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    /** @type {string | null} */
    ws._room = null;

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === 'join' && typeof msg.room === 'string') {
        if (ws._room) return; // already in a room
        const roomId = msg.room.slice(0, 64);
        let room = rooms.get(roomId);

        if (room && room.clients.size >= MAX_CLIENTS) {
          send(ws, { type: 'full' });
          ws.close();
          return;
        }

        if (!room) {
          const expiresAt = Date.now() + ROOM_TTL_MS;
          room = {
            clients: new Set(),
            expiresAt,
            timer: setTimeout(() => destroyRoom(roomId, true), ROOM_TTL_MS),
          };
          rooms.set(roomId, room);
        }

        room.clients.add(ws);
        ws._room = roomId;

        if (room.clients.size === 1) {
          send(ws, { type: 'waiting', expiresAt: room.expiresAt });
        } else {
          for (const client of room.clients) {
            send(client, { type: 'peer-joined', expiresAt: room.expiresAt });
          }
        }
        return;
      }

      if (msg.type === 'msg' && ws._room) {
        const room = rooms.get(ws._room);
        if (!room) return;
        // data is opaque ciphertext — relay to the other client only.
        for (const client of room.clients) {
          if (client !== ws) send(client, { type: 'msg', data: msg.data });
        }
      }
    });

    ws.on('close', () => {
      const roomId = ws._room;
      if (!roomId) return;
      const room = rooms.get(roomId);
      if (!room) return;
      room.clients.delete(ws);
      if (room.clients.size === 0) {
        clearTimeout(room.timer);
        rooms.delete(roomId);
      } else {
        for (const client of room.clients) {
          send(client, { type: 'peer-left' });
        }
      }
    });
  });

  server.listen(port, () => {
    console.log(
      `> share-tool ready on http://localhost:${port} (${dev ? 'development' : 'production'})`
    );
  });
});
