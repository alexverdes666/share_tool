'use client';

import { useEffect, useState } from 'react';
import type { ChatMessage, Status } from '@/lib/useShareRoom';

const STATUS_META: Record<Status, { label: string; dot: string; pulse: boolean }> = {
  connecting: { label: 'Connecting…', dot: 'bg-amber-400', pulse: true },
  waiting: { label: 'Waiting for scan…', dot: 'bg-amber-400', pulse: true },
  connected: { label: 'Connected', dot: 'bg-emerald-400', pulse: true },
  'peer-left': { label: 'Peer left', dot: 'bg-zinc-500', pulse: false },
  expired: { label: 'Session expired', dot: 'bg-red-400', pulse: false },
  error: { label: 'Connection error', dot: 'bg-red-400', pulse: false },
};

function Countdown({ expiresAt }: { expiresAt: number }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const remaining = Math.max(0, expiresAt - now);
  const mm = Math.floor(remaining / 60000);
  const ss = Math.floor((remaining % 60000) / 1000);
  return (
    <span className="font-mono text-sm tabular-nums text-zinc-400">
      {mm}:{ss.toString().padStart(2, '0')}
    </span>
  );
}

function StatusDot({ status }: { status: Status }) {
  const meta = STATUS_META[status];
  return (
    <span className="relative flex h-2.5 w-2.5">
      {meta.pulse && (
        <span
          className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${meta.dot}`}
        />
      )}
      <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${meta.dot}`} />
    </span>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  const sent = message.direction === 'sent';
  return (
    <div className={`flex flex-col ${sent ? 'items-end' : 'items-start'}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm ${
          sent
            ? 'rounded-br-md border border-emerald-500/25 bg-emerald-500/10 text-emerald-50'
            : 'rounded-bl-md bg-zinc-800 text-zinc-100'
        }`}
      >
        {message.text}
      </div>
      {!sent && (
        <button
          onClick={copy}
          className="mt-1 text-xs text-zinc-500 transition-colors hover:text-emerald-400"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      )}
    </div>
  );
}

interface SharePanelProps {
  status: Status;
  messages: ChatMessage[];
  expiresAt: number | null;
  send: (text: string) => void;
  onNewSession?: () => void;
}

export default function SharePanel({
  status,
  messages,
  expiresAt,
  send,
  onNewSession,
}: SharePanelProps) {
  const [draft, setDraft] = useState('');
  const meta = STATUS_META[status];
  const canSend = status === 'connected' && draft.trim().length > 0;

  const submit = () => {
    const text = draft.trim();
    if (!text || status !== 'connected') return;
    send(text);
    setDraft('');
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 shadow-xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <StatusDot status={status} />
          <span className="text-sm font-medium text-zinc-200">{meta.label}</span>
        </div>
        {expiresAt && status !== 'expired' && <Countdown expiresAt={expiresAt} />}
      </div>

      {status === 'expired' ? (
        <div className="mt-8 mb-4 flex flex-col items-center gap-4 text-center">
          <p className="text-sm text-zinc-400">
            This session expired after 5 minutes.
          </p>
          {onNewSession ? (
            <button
              onClick={onNewSession}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-zinc-950 transition-colors hover:bg-emerald-400"
            >
              Start new session
            </button>
          ) : (
            <p className="text-sm text-zinc-500">
              Scan the new QR code on your PC to start a new session.
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="mt-4 flex h-64 flex-col gap-3 overflow-y-auto rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3">
            {messages.length === 0 ? (
              <p className="m-auto text-sm text-zinc-600">
                {status === 'connected'
                  ? 'No messages yet — type below to send.'
                  : 'Messages will appear here once connected.'}
              </p>
            ) : (
              messages.map((m) => <MessageBubble key={m.id} message={m} />)
            )}
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder={
                status === 'connected' ? 'Type text to share…' : 'Waiting for connection…'
              }
              disabled={status !== 'connected'}
              rows={3}
              className="w-full resize-none rounded-xl border border-zinc-800 bg-zinc-950/60 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none transition-colors focus:border-emerald-500/60 disabled:opacity-50"
            />
            <button
              onClick={submit}
              disabled={!canSend}
              className="rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-medium text-zinc-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
            >
              Send
            </button>
          </div>
        </>
      )}
    </div>
  );
}
