import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, MessageCircle, QrCode, X } from 'lucide-react';
import type { Language } from '../types';

export function getPublicShareUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host.endsWith('.web.app') || host.endsWith('.firebaseapp.com')) {
      return window.location.origin;
    }
  }
  return 'https://jgmp.web.app';
}

interface ShareAppQrModalProps {
  lang: Language;
  onClose: () => void;
}

export const ShareAppQrModal: React.FC<ShareAppQrModalProps> = ({ lang, onClose }) => {
  const shareUrl = getPublicShareUrl();
  const [qrSrc, setQrSrc] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(shareUrl, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrSrc(url);
      })
      .catch(() => {
        if (active) setQrSrc('');
      });
    return () => {
      active = false;
    };
  }, [shareUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors cleanly
    }
  };

  const handleDownloadPoster = () => {
    if (!qrSrc) return;
    const canvas = document.createElement('canvas');
    canvas.width = 520;
    canvas.height = 620;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, 0, canvas.width, 96);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Jay Ganesh Pvt. Ltd.', canvas.width / 2, 46);
      ctx.fillStyle = '#fde68a';
      ctx.font = '600 15px sans-serif';
      ctx.fillText('Scan QR to Open & Install App', canvas.width / 2, 74);

      ctx.drawImage(img, 90, 126, 340, 340);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(shareUrl, canvas.width / 2, 512, 460);

      ctx.fillStyle = '#475569';
      ctx.font = '500 14px sans-serif';
      ctx.fillText('Open in Google Chrome → Install App', canvas.width / 2, 548, 460);

      ctx.fillStyle = '#64748b';
      ctx.font = '500 13px sans-serif';
      ctx.fillText('जय गणेश प्रा. लि. · अधिकृत अ‍ॅप लिंक', canvas.width / 2, 578, 460);

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

      const link = document.createElement('a');
      link.download = 'Jay-Ganesh-Pvt-Ltd-App-QR.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = qrSrc;
  };

  const whatsappText =
    lang === 'mr'
      ? `Jay Ganesh Pvt. Ltd. अ‍ॅप उघडण्यासाठी व मोबाईलवर इन्स्टॉल करण्यासाठी ही लिंक Google Chrome मध्ये उघडा:\n${shareUrl}`
      : `Open this link in Google Chrome to use & install the Jay Ganesh Pvt. Ltd. App:\n${shareUrl}`;

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-blue-900 px-4 py-3 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <QrCode className="h-5 w-5 shrink-0 text-amber-400" />
            <h3 className="truncate text-sm font-extrabold">
              {lang === 'mr' ? 'QR कोडने अ‍ॅप शेअर करा' : 'Share App via QR Code'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
            aria-label={lang === 'mr' ? 'बंद करा' : 'Close'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-center">
          <p className="text-xs leading-relaxed text-slate-600">
            {lang === 'mr'
              ? 'दुसऱ्या मोबाईलच्या कॅमेऱ्याने हा QR स्कॅन करून Google Chrome मध्ये अ‍ॅप उघडा व इन्स्टॉल करा.'
              : 'Scan this QR code with another phone camera to open & install the app in Google Chrome.'}
          </p>

          <div className="qr-scan-surface mx-auto w-fit rounded-2xl border border-slate-200 p-3 shadow-xs">
            {qrSrc ? (
              <img
                src={qrSrc}
                alt="Jay Ganesh Pvt. Ltd. App QR Code"
                className="h-52 w-52 object-contain"
              />
            ) : (
              <div className="flex h-52 w-52 items-center justify-center text-xs text-slate-400">
                ...
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-tabular text-xs font-bold text-blue-800 break-all">
            {shareUrl}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs font-bold text-blue-800 hover:bg-blue-100 min-h-[42px]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>
                {copied
                  ? lang === 'mr'
                    ? 'कॉपी झाले!'
                    : 'Copied!'
                  : lang === 'mr'
                  ? 'लिंक कॉपी'
                  : 'Copy Link'}
              </span>
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 min-h-[42px]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp</span>
            </a>
          </div>

          <button
            type="button"
            onClick={handleDownloadPoster}
            disabled={!qrSrc}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 min-h-[44px]"
          >
            <Download className="h-4 w-4" />
            <span>
              {lang === 'mr' ? 'QR पोस्टर PNG डाउनलोड करा' : 'Download QR Poster (PNG)'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
