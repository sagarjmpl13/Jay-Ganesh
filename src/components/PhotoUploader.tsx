import React, { useRef, useState } from 'react';
import { Camera, CheckCircle2, Image as ImageIcon, MapPin, Trash2 } from 'lucide-react';
import { compressImageFile } from '../utils/photoUpload';
import { getCurrentGpsData, type GpsStampData } from '../utils/gpsLocation';
import type { Language } from '../types';
import { getText } from '../i18n/translations';
import { GpsCameraModal } from './GpsCameraModal';

interface PhotoUploaderProps {
  label: string;
  required?: boolean;
  value: string;
  onChange: (dataUrl: string) => void;
  lang: Language;
  hint?: string;
  extraTag?: string;
  onLocationDetected?: (locationText: string) => void;
}

export const PhotoUploader: React.FC<PhotoUploaderProps> = ({
  label,
  required = false,
  value,
  onChange,
  lang,
  hint,
  extraTag,
  onLocationDetected,
}) => {
  const t = getText(lang);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [compressing, setCompressing] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [stampGallery, setStampGallery] = useState(true);
  const [lastGpsSummary, setLastGpsSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const notifyLocation = (gps: GpsStampData) => {
    if (gps.status === 'resolved') {
      const summary = gps.city
        ? `${gps.city} (${gps.latitude?.toFixed(4)}, ${gps.longitude?.toFixed(4)})`
        : `${gps.address}`;
      setLastGpsSummary(`${gps.address} · ${gps.capturedAtText}`);
      onLocationDetected?.(summary);
    } else {
      setLastGpsSummary(gps.capturedAtText);
    }
  };

  const handleGalleryFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setCompressing(true);
    try {
      let gps: GpsStampData | null = null;
      if (stampGallery) {
        gps = await getCurrentGpsData();
        notifyLocation(gps);
      }
      const compressed = await compressImageFile(file, gps, extraTag);
      onChange(compressed);
    } catch {
      setError(lang === 'mr' ? 'फोटो प्रोसेस करताना त्रुटी आली.' : 'Could not process image.');
    } finally {
      setCompressing(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-800">
          {label} {required && <span className="text-red-600">*</span>}
        </span>
        {value && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {lang === 'mr' ? 'GPS फोटो जोडला' : 'GPS Photo Attached'}
          </span>
        )}
      </div>

      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}

      <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={stampGallery}
          onChange={(e) => setStampGallery(e.target.checked)}
          className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
        />
        <MapPin className="h-3 w-3 text-emerald-700" />
        <span>
          {lang === 'mr'
            ? 'फोटोवर GPS लोकेशन, तारीख व वेळ स्टॅम्प जोडा'
            : 'Stamp GPS location, date & time on photo'}
        </span>
      </label>

      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        onChange={handleGalleryFile}
        className="hidden"
      />

      {value ? (
        <div className="mt-3 space-y-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <img
              src={value}
              alt={label}
              className="h-32 w-full rounded-lg border border-slate-200 object-cover sm:w-44"
            />
            <div className="flex flex-1 flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-800 hover:bg-blue-100 min-h-[48px] whitespace-nowrap"
              >
                <Camera className="h-5 w-5 shrink-0" />
                <span>{t.common.camera}</span>
              </button>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 min-h-[48px] whitespace-nowrap"
              >
                <ImageIcon className="h-5 w-5 shrink-0" />
                <span>{t.common.gallery}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setLastGpsSummary(null);
                }}
                aria-label="Remove photo"
                className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-red-700 hover:bg-red-100 min-h-[48px] min-w-[48px]"
              >
                <Trash2 className="h-5 w-5" />
              </button>
            </div>
          </div>
          {lastGpsSummary && (
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{lastGpsSummary}</span>
            </p>
          )}
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={compressing}
            onClick={() => setCameraOpen(true)}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3.5 text-sm font-bold text-white shadow-xs hover:bg-blue-800 active:scale-[0.99] disabled:opacity-60 min-h-[52px]"
          >
            <Camera className="h-5 w-5 shrink-0" />
            <span>{compressing ? '...' : t.common.camera}</span>
          </button>
          <button
            type="button"
            disabled={compressing}
            onClick={() => galleryRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-sm font-bold text-slate-800 hover:bg-slate-100 active:scale-[0.99] disabled:opacity-60 min-h-[52px]"
          >
            <ImageIcon className="h-5 w-5 shrink-0 text-blue-700" />
            <span>{compressing ? '...' : t.common.gallery}</span>
          </button>
        </div>
      )}

      {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}

      {cameraOpen && (
        <GpsCameraModal
          lang={lang}
          label={label}
          extraTag={extraTag}
          onCapture={(dataUrl, gps) => {
            onChange(dataUrl);
            notifyLocation(gps);
            setCameraOpen(false);
          }}
          onClose={() => setCameraOpen(false)}
        />
      )}
    </div>
  );
};
