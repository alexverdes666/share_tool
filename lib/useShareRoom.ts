'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { decryptText, encryptText, importKey } from './crypto';

export type Status =
  | 'connecting'
  | 'waiting'
  | 'connected'
  | 'peer-left'
  | 'expired'
  | 'error';

export interface ChatMessage {
  id: number;
  direction: 'sent' | 'received';
  text: string;
}

const TERMINAL: Status[] = ['expired', 'error'];

export function useShareRoom(roomId: string | null, keyB64: string | null) {
  const [status, setStatus] = useState<Status>('connecting');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const keyRef = useRef<CryptoKey | null>(null);
  const idRef = useRef(0);

  useEffect(() => {
    if (!roomId || !keyB64) return;

    let cancelled = false;
    let ws: WebSocket | null = null;

    (async () => {
      try {
        keyRef.current = await importKey(keyB64);
      } catch {
        setStatus('error');
        return;
      }
      if (cancelled) return;

      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      ws = new WebSocket(`${proto}://${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws?.send(JSON.stringify({ type: 'join', room: roomId }));
      };

      ws.onmessage = async (event) => {
        let msg: { type?: string; data?: string; expiresAt?: number };
        try {
          msg = JSON.parse(event.data as string);
        } catch {
          return;
        }
        switch (msg.type) {
          case 'waiting':
            setStatus('waiting');
            setExpiresAt(msg.expiresAt ?? null);
            break;
          case 'peer-joined':
            setStatus('connected');
            setExpiresAt(msg.expiresAt ?? null);
            break;
          case 'peer-left':
            setStatus('peer-left');
            break;
          case 'expired':
            setStatus('expired');
            break;
          case 'full':
            setStatus('error');
            break;
          case 'msg': {
            const key = keyRef.current;
            if (!key || typeof msg.data !== 'string') break;
            try {
              const text = await decryptText(key, msg.data);
              setMessages((prev) => [
                ...prev,
                { id: ++idRef.current, direction: 'received', text },
              ]);
            } catch {
              // undecryptable frame — ignore
            }
            break;
          }
        }
      };

      ws.onclose = () => {
        setStatus((prev) => (TERMINAL.includes(prev) ? prev : prev === 'connecting' ? 'error' : prev));
      };

      ws.onerror = () => {
        setStatus((prev) => (TERMINAL.includes(prev) ? prev : 'error'));
      };
    })();

    return () => {
      cancelled = true;
      ws?.close();
      wsRef.current = null;
    };
  }, [roomId, keyB64]);

  const send = useCallback(async (text: string) => {
    const ws = wsRef.current;
    const key = keyRef.current;
    if (!ws || !key || ws.readyState !== WebSocket.OPEN) return;
    const data = await encryptText(key, text);
    ws.send(JSON.stringify({ type: 'msg', data }));
    setMessages((prev) => [
      ...prev,
      { id: ++idRef.current, direction: 'sent', text },
    ]);
  }, []);

  return { status, messages, expiresAt, send };
}
