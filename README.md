# share-tool

A self-hosted website for quickly sharing text (passwords, snippets) between a
PC and a phone, paired by scanning a QR code.

Open the homepage on your PC, scan the QR code with your phone, and both
devices can send text to each other in real time.

## Trust model

- When the homepage loads, the browser generates a random room id and a random
  AES-GCM-256 key. The QR code encodes `{origin}/r/{roomId}#{key}`.
- The key lives **only in the URL fragment** (`#...`), which browsers never
  send in HTTP requests. The server therefore never sees the key — it relays
  only AES-GCM ciphertext with a random IV per message.
- Anyone who scans the QR code within the room's lifetime joins the room. A
  room holds at most 2 devices (one PC + one phone); a third joiner is
  rejected.
- Nothing is persisted and message contents are never logged.

## Sessions

Sessions expire **5 minutes** after the room is created (first join). Both
devices are notified and disconnected; a new scan is required to start a new
session.

## Run it

```sh
npm install
npm run dev        # development (http://localhost:3000)

# production:
npm run build
npm start
```

To reach the PC from your phone, both devices must be on the same network and
you should open the site on the PC via its LAN address (e.g.
`http://192.168.1.10:3000`) so the QR code encodes a URL the phone can reach.
Set `PORT` to change the port.

## Stack

Next.js 14 (App Router) + TypeScript + Tailwind CSS, served by a custom Node
server (`server.js`) that also hosts a `ws` WebSocket signaling/relay server
on `/ws`. Encryption happens client-side with the Web Crypto API.
