import React from 'react';
import { X } from 'lucide-react';

interface PhotoViewerModalProps {
  title: string;
  photos: { label: string; src: string }[];
  onClose: () => void;
}

export const PhotoViewerModal: React.FC<PhotoViewerModalProps> = ({ title, photos, onClose }) => {
  if (!photos.length) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {photos.map((p, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <p className="mb-2 text-xs font-semibold text-slate-600">{p.label}</p>
              <img
                src={p.src}
                alt={p.label}
                referrerPolicy="no-referrer"
                className="max-h-72 w-full rounded-lg bg-white object-contain"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
