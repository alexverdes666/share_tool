'use client';

import { useEffect, useState } from 'react';
import { randomBase64url } from '@/lib/crypto';
import { useShareRoom } from '@/lib/useShareRoom';
import QrCode from './QrCode';
import SharePanel from './SharePanel';

export default function HostSession() {
  const [roomId, setRoomId] = useState<string | null>(null);
  const [keyB64, setKeyB64] = useState<string | null>(null);
  const [link, setLink] = useState('');

  // Generate room id + AES key in the browser only. The key lives solely in
  // the URL fragment encoded in the QR code — never sent to the server.
  useEffect(() => {
    const room = randomBase64url(16);
    const key = randomBase64url(32);
    setRoomId(room);
    setKeyB64(key);
    setLink(`${window.location.origin}/r/${room}#${key}`);
  }, []);

  const { status, messages, expiresAt, send } = useShareRoom(roomId, keyB64);

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      {status === 'waiting' && link ? (
        <div className="flex w-full max-w-md flex-col items-center gap-5 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 shadow-xl">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-400" />
            </span>
            <h1 className="text-sm font-medium text-zinc-200">Waiting for scan…</h1>
          </div>

          <QrCode text={link} />

          <p className="break-all text-center font-mono text-xs text-zinc-500">
            {link.split('#')[0]}
          </p>
          <p className="text-center text-xs text-zinc-600">
            Scan with your phone to pair. End-to-end encrypted — the key never
            leaves this QR code.
          </p>
        </div>
      ) : (
        <SharePanel
          status={status}
          messages={messages}
          expiresAt={expiresAt}
          send={send}
          onNewSession={() => window.location.reload()}
        />
      )}
    </main>
  );
}
