import React, { useEffect, useState } from 'react';
import { Download, QrCode, X } from 'lucide-react';
import type { Language } from '../types';
import { getText } from '../i18n/translations';
import { buildItemQrValue, generateQrDataUrl } from '../utils/qrCatalog';

interface QrLabelModalProps {
  lang: Language;
  category: 'Electrical' | 'Office' | 'IT';
  itemName: string;
  unit?: string;
  entryId?: string;
  subtitle?: string;
  onClose: () => void;
}

export const QrLabelModal: React.FC<QrLabelModalProps> = ({
  lang,
  category,
  itemName,
  unit,
  entryId,
  subtitle,
  onClose,
}) => {
  const t = getText(lang);
  const [qrSrc, setQrSrc] = useState<string>('');
  const qrPayload = buildItemQrValue({ category, name: itemName, unit, entryId });

  useEffect(() => {
    let active = true;
    void generateQrDataUrl(qrPayload).then((url) => {
      if (active) setQrSrc(url);
    });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  const handleDownloadLabel = () => {
    if (!qrSrc) return;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 560;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, 0, canvas.width, 72);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('JAY GANESH MANOHAR PVT. LTD.', canvas.width / 2, 34);
      ctx.font = '600 13px sans-serif';
      ctx.fillStyle = '#fde68a';
      ctx.fillText(`${category.toUpperCase()} STOCK LABEL`, canvas.width / 2, 56);

      ctx.drawImage(img, 90, 96, 300, 300);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(itemName, canvas.width / 2, 438, 420);

      ctx.fillStyle = '#475569';
      ctx.font = '15px monospace';
      ctx.fillText(
        [unit ? `Unit: ${unit}` : '', entryId ? `ID: ${entryId}` : ''].filter(Boolean).join(' · ') ||
          category,
        canvas.width / 2,
        472,
        420
      );

      if (subtitle) {
        ctx.fillStyle = '#64748b';
        ctx.font = '13px sans-serif';
        ctx.fillText(subtitle, canvas.width / 2, 502, 420);
      }

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

      const link = document.createElement('a');
      link.download = `JMPL_QR_${itemName.replace(/[^a-zA-Z0-9]+/g, '_')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = qrSrc;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-blue-700" />
            <h3 className="text-sm font-extrabold text-slate-900">{t.qr.labelModalTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-5 text-center">
          <div className="qr-scan-surface mx-auto w-fit rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
            {qrSrc ? (
              <img src={qrSrc} alt={`${itemName} QR`} className="h-52 w-52 object-contain" />
            ) : (
              <div className="flex h-52 w-52 items-center justify-center text-xs text-slate-400">
                ...
              </div>
            )}
          </div>
          <div>
            <p className="text-base font-extrabold text-slate-900">{itemName}</p>
            <p className="font-mono-tabular text-xs text-slate-500">
              {category}
              {unit ? ` · ${unit}` : ''}
              {entryId ? ` · ${entryId}` : ''}
            </p>
            {subtitle && <p className="mt-0.5 text-xs text-slate-600">{subtitle}</p>}
          </div>

          <button
            type="button"
            onClick={handleDownloadLabel}
            disabled={!qrSrc}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 min-h-[42px]"
          >
            <Download className="h-4 w-4" />
            <span>{t.qr.downloadLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
