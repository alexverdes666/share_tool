'use client';

import { useEffect, useState } from 'react';
import { useShareRoom } from '@/lib/useShareRoom';
import SharePanel from './SharePanel';

export default function JoinSession({ roomId }: { roomId: string }) {
  const [keyB64, setKeyB64] = useState<string | null>(null);
  const [missingKey, setMissingKey] = useState(false);

  // The AES key arrives only in the URL fragment (#...), which the browser
  // never includes in HTTP requests.
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) {
      setKeyB64(hash);
    } else {
      setMissingKey(true);
    }
  }, []);

  const { status, messages, expiresAt, send } = useShareRoom(roomId, keyB64);

  if (missingKey) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 text-center shadow-xl">
          <p className="text-sm font-medium text-zinc-200">Invalid link</p>
          <p className="mt-2 text-sm text-zinc-500">
            The decryption key is missing from this URL. Scan the QR code on
            your PC again.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <SharePanel
        status={status}
        messages={messages}
        expiresAt={expiresAt}
        send={send}
      />
    </main>
  );
}
