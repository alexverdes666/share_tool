'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export default function QrCode({ text }: { text: string }) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(text, { margin: 1, width: 224 })
      .then((url) => {
        if (alive) setDataUrl(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [text]);

  return (
    <div className="rounded-xl bg-white p-3">
      {dataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={dataUrl} alt="QR code linking this session" width={224} height={224} />
      ) : (
        <div className="h-56 w-56 animate-pulse rounded bg-zinc-200" />
      )}
    </div>
  );
}
