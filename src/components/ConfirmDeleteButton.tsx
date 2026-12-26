import React, { useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import type { Language } from '../types';

interface ConfirmDeleteButtonProps {
  lang: Language;
  onDelete: () => Promise<void>;
  compact?: boolean;
  itemLabel?: string;
}

export const ConfirmDeleteButton: React.FC<ConfirmDeleteButtonProps> = ({
  lang,
  onDelete,
  compact = false,
  itemLabel,
}) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onDelete();
      setConfirmOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        title={lang === 'mr' ? 'नोंद डिलीट करा' : 'Delete entry'}
        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition-colors hover:bg-red-600 hover:text-white hover:border-red-600 min-h-[38px] whitespace-nowrap"
      >
        <Trash2 className="h-3.5 w-3.5 shrink-0" />
        {!compact && <span>{lang === 'mr' ? 'डिलीट' : 'Delete'}</span>}
      </button>

      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => !busy && setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {lang === 'mr' ? 'नोंद डिलीट करायची का?' : 'Confirm Deletion'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {lang === 'mr'
                      ? 'ही कृती पुन्हा पूर्ववत करता येणार नाही.'
                      : 'This action cannot be undone.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={lang === 'mr' ? 'बंद करा' : 'Close'}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {itemLabel && (
              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 break-words">
                {itemLabel}
              </div>
            )}

            <p className="mt-3 text-xs text-slate-600">
              {lang === 'mr'
                ? 'तुम्हाला खात्री आहे की ही खर्चाची नोंद कायमची डिलीट करायची आहे?'
                : 'Are you sure you want to permanently delete this expense entry?'}
            </p>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmOpen(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 min-h-[40px]"
              >
                {lang === 'mr' ? 'रद्द करा' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirm}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60 min-h-[40px]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  {busy
                    ? lang === 'mr'
                      ? 'डिलीट होत आहे...'
                      : 'Deleting...'
                    : lang === 'mr'
                    ? 'होय, डिलीट करा'
                    : 'Yes, Delete'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
