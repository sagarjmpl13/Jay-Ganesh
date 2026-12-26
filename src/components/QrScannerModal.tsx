import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, ImageUp, RefreshCw, ScanLine, X } from 'lucide-react';
import type { Language } from '../types';
import { getText } from '../i18n/translations';

interface QrScannerModalProps {
  lang: Language;
  title: string;
  onDetected: (rawValue: string) => void;
  onClose: () => void;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  lang,
  title,
  onDetected,
  onClose,
}) => {
  const t = getText(lang);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectedRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'error'>('starting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [manualText, setManualText] = useState('');

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const handleSuccess = useCallback(
    (code: string) => {
      if (detectedRef.current) return;
      detectedRef.current = true;
      stopCamera();
      onDetected(code);
    },
    [onDetected, stopCamera]
  );

  useEffect(() => {
    let cancelled = false;
    detectedRef.current = false;

    const startCamera = async () => {
      stopCamera();
      setCameraState('starting');
      setErrorMsg(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (!cancelled) {
          setCameraState('error');
          setErrorMsg(t.qr.cameraUnsupported);
        }
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }

        streamRef.current = stream;
        const videoEl = videoRef.current;
        if (!videoEl) return;

        videoEl.srcObject = stream;
        await videoEl.play();
        setCameraState('active');

        const scanFrame = () => {
          if (cancelled || detectedRef.current) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          if (v && c && v.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
            const width = v.videoWidth;
            const height = v.videoHeight;
            if (c.width !== width || c.height !== height) {
              c.width = width;
              c.height = height;
            }
            const ctx = c.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, width, height);
              const imgData = ctx.getImageData(0, 0, width, height);
              const result = jsQR(imgData.data, width, height, {
                inversionAttempts: 'attemptBoth',
              });
              if (result?.data) {
                handleSuccess(result.data);
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (err) {
        if (!cancelled) {
          setCameraState('error');
          const msg = err instanceof Error ? err.message : '';
          if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('denied')) {
            setErrorMsg(t.qr.cameraDenied);
          } else {
            setErrorMsg(t.qr.cameraUnavailable);
          }
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [facingMode, handleSuccess, stopCamera, t]);

  const handleImageScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    try {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image load failed'));
        img.src = objectUrl;
      });

      const canvas = document.createElement('canvas');
      const maxDim = 1400;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      URL.revokeObjectURL(objectUrl);

      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const result = jsQR(imageData.data, canvas.width, canvas.height, {
        inversionAttempts: 'attemptBoth',
      });

      if (result?.data) {
        handleSuccess(result.data);
      } else {
        setErrorMsg(t.qr.noQrFoundInPhoto);
      }
    } catch {
      setErrorMsg(t.qr.noQrFoundInPhoto);
    }
  };

  const handleManualLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualText.trim();
    if (!trimmed) return;
    handleSuccess(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
      onClick={() => {
        stopCamera();
        onClose();
      }}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-blue-900 px-4 py-3 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <ScanLine className="h-5 w-5 shrink-0 text-amber-400" />
            <h3 className="truncate text-sm font-extrabold">{title}</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
            aria-label={t.common.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950 aspect-[4/3]">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`h-full w-full object-cover ${cameraState === 'active' ? 'opacity-100' : 'opacity-0'}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {cameraState === 'active' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-44 w-44 rounded-2xl border-2 border-amber-400 shadow-[0_0_0_9999px_rgba(15,23,42,0.42)]" />
              </div>
            )}

            {cameraState === 'starting' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs font-semibold text-white">
                <Camera className="h-7 w-7 animate-pulse text-amber-400" />
                <span>{t.qr.startingCamera}</span>
              </div>
            )}

            {cameraState === 'error' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-5 text-center text-xs text-slate-200">
                <Camera className="h-7 w-7 text-red-400" />
                <p className="font-semibold text-white">{errorMsg || t.qr.cameraUnavailable}</p>
              </div>
            )}
          </div>

          {errorMsg && cameraState === 'active' && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
              {errorMsg}
            </div>
          )}

          <p className="text-center text-xs text-slate-600">{t.qr.scannerHint}</p>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 min-h-[42px]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t.qr.switchCamera}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs font-bold text-blue-800 hover:bg-blue-100 min-h-[42px]"
            >
              <ImageUp className="h-3.5 w-3.5" />
              <span>{t.qr.scanPhotoBtn}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageScan}
              className="hidden"
            />
          </div>

          <form onSubmit={handleManualLookup} className="flex gap-2 border-t border-slate-200 pt-3">
            <input
              type="text"
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder={t.qr.manualPlaceholder}
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none min-h-[40px]"
            />
            <button
              type="submit"
              className="rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 min-h-[40px]"
            >
              {t.qr.lookupBtn}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
