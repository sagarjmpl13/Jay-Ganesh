import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, MapPin, RefreshCw, SwitchCamera, X } from 'lucide-react';
import type { Language } from '../types';
import {
  formatCoords,
  formatGpsTimestamp,
  getCurrentGpsData,
  type GpsStampData,
} from '../utils/gpsLocation';
import { compressImageFile, stampAndCompressCanvas } from '../utils/photoUpload';

interface GpsCameraModalProps {
  lang: Language;
  label: string;
  extraTag?: string;
  onCapture: (dataUrl: string, gps: GpsStampData) => void;
  onClose: () => void;
}

export const GpsCameraModal: React.FC<GpsCameraModalProps> = ({
  lang,
  label,
  extraTag,
  onCapture,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fallbackInputRef = useRef<HTMLInputElement>(null);
  const gpsPromiseRef = useRef<Promise<GpsStampData> | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  const [liveTime, setLiveTime] = useState(() => formatGpsTimestamp());
  const [gpsLoading, setGpsLoading] = useState(true);
  const [gps, setGps] = useState<GpsStampData>(() => ({
    latitude: null,
    longitude: null,
    accuracyMeters: null,
    address: lang === 'mr' ? 'GPS लोकेशन शोधत आहे...' : 'Fetching GPS location...',
    city: '',
    capturedAtText: formatGpsTimestamp(),
    capturedIso: new Date().toISOString(),
    timeZoneLabel: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local',
    status: 'unavailable',
  }));

  const refreshGps = useCallback(async () => {
    setGpsLoading(true);
    const pending = getCurrentGpsData();
    gpsPromiseRef.current = pending;
    const data = await pending;
    setGps(data);
    setGpsLoading(false);
    return data;
  }, []);

  // Tick live clock every second
  useEffect(() => {
    const id = setInterval(() => {
      setLiveTime(formatGpsTimestamp(new Date(), gps.status === 'resolved' ? gps.timeZoneLabel : undefined));
    }, 1000);
    return () => clearInterval(id);
  }, [gps.status, gps.timeZoneLabel]);

  // Fetch initial GPS on mount
  useEffect(() => {
    void refreshGps();
  }, [refreshGps]);

  // Start / restart camera stream
  useEffect(() => {
    let active = true;

    const stopCurrent = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };

    const startCamera = async () => {
      stopCurrent();
      setCameraReady(false);
      setCameraError(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          lang === 'mr'
            ? 'लाइव्ह कॅमेरा प्रीव्ह्यू उपलब्ध नाही. खालील फोन कॅमेरा बटण वापरा.'
            : 'Live camera preview unavailable. Use the Phone Camera button below.'
        );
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
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          setCameraReady(true);
        }
      } catch {
        if (!active) return;
        setCameraError(
          lang === 'mr'
            ? 'कॅमेरा परवानगी मिळाली नाही किंवा डिव्हाइसवर कॅमेरा आढळला नाही. खालील "फोन कॅमेरा उघडा" वापरा.'
            : 'Camera permission denied or camera unavailable. Use "Open Phone Camera" below.'
        );
      }
    };

    void startCamera();

    return () => {
      active = false;
      stopCurrent();
    };
  }, [facingMode, lang]);

  const handleClose = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    onClose();
  };

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    setCapturing(true);
    try {
      // Freeze the video frame immediately before awaiting any pending GPS lookup
      const maxDim = 960;
      let width = video.videoWidth;
      let height = video.videoHeight;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, width, height);

      let resolvedGps = gps;
      if (gpsLoading && gpsPromiseRef.current) {
        resolvedGps = await gpsPromiseRef.current;
      } else if (gps.status !== 'resolved') {
        resolvedGps = await refreshGps();
      }

      const finalGps: GpsStampData = {
        ...resolvedGps,
        capturedAtText: formatGpsTimestamp(
          new Date(),
          resolvedGps.status === 'resolved' ? resolvedGps.timeZoneLabel : undefined
        ),
        capturedIso: new Date().toISOString(),
      };
      const dataUrl = stampAndCompressCanvas(canvas, finalGps, extraTag);

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      onCapture(dataUrl, finalGps);
    } finally {
      setCapturing(false);
    }
  };

  const handleNativeFallbackFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCapturing(true);
    try {
      let resolvedGps = gps;
      if (gpsLoading && gpsPromiseRef.current) {
        resolvedGps = await gpsPromiseRef.current;
      } else if (gps.status !== 'resolved') {
        resolvedGps = await refreshGps();
      }
      const freshGps: GpsStampData = {
        ...resolvedGps,
        capturedAtText: formatGpsTimestamp(
          new Date(),
          resolvedGps.status === 'resolved' ? resolvedGps.timeZoneLabel : undefined
        ),
        capturedIso: new Date().toISOString(),
      };
      const dataUrl = await compressImageFile(file, freshGps, extraTag);
      onCapture(dataUrl, freshGps);
    } finally {
      setCapturing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white"
      role="dialog"
      aria-modal="true"
    >
      {/* Top Camera Bar */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-slate-900/95 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold text-white">
            {lang === 'mr' ? 'GPS कॅमेरा' : 'GPS Camera'} · {label}
          </p>
          <p className="text-[11px] font-mono-tabular text-amber-300 truncate">{liveTime}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void refreshGps()}
            disabled={gpsLoading}
            className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 min-h-[36px]"
            title={lang === 'mr' ? 'GPS रीफ्रेश करा' : 'Refresh GPS'}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${gpsLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">GPS</span>
          </button>
          <button
            type="button"
            onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
            className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 min-h-[36px]"
            title={lang === 'mr' ? 'कॅमेरा बदला' : 'Switch Camera'}
          >
            <SwitchCamera className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex items-center justify-center rounded-lg border border-white/20 bg-white/10 p-2 text-white hover:bg-white/20 min-h-[36px] min-w-[36px]"
            aria-label={lang === 'mr' ? 'बंद करा' : 'Close'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Viewfinder Area */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black">
        {!cameraError ? (
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="mx-auto max-w-sm px-6 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Camera className="h-7 w-7" />
            </div>
            <p className="text-sm font-medium text-slate-200">{cameraError}</p>
            <button
              type="button"
              disabled={capturing}
              onClick={() => fallbackInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 min-h-[48px]"
            >
              <Camera className="h-5 w-5" />
              <span>
                {capturing
                  ? '...'
                  : lang === 'mr'
                  ? 'फोन कॅमेरा उघडा (GPS सह)'
                  : 'Open Phone Camera (with GPS)'}
              </span>
            </button>
          </div>
        )}

        {/* Live GPS Stamp Preview Card Overlay */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 mx-auto max-w-xl rounded-xl border border-white/20 bg-slate-900/85 p-3 shadow-xl backdrop-blur-xs">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                gps.status === 'resolved' ? 'bg-emerald-600' : 'bg-amber-600'
              }`}
            >
              <MapPin className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white sm:text-sm">
                {gps.address}
              </p>
              <p className="truncate font-mono-tabular text-[11px] font-semibold text-amber-300">
                {gps.latitude !== null && gps.longitude !== null
                  ? `${formatCoords(gps.latitude, gps.longitude)}${gps.accuracyMeters ? ` (±${gps.accuracyMeters}m)` : ''}`
                  : gpsLoading
                  ? lang === 'mr'
                    ? 'अक्षांश / रेखांश मिळवत आहे...'
                    : 'Acquiring GPS coordinates...'
                  : formatCoords(null, null)}
              </p>
              <p className="truncate text-[11px] text-slate-300">
                {liveTime} · JMPL{extraTag ? ` · ${extraTag}` : ''}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Shutter Bar */}
      <input
        ref={fallbackInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleNativeFallbackFile}
        className="hidden"
      />
      <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-slate-900 px-5 py-4 pb-safe">
        <button
          type="button"
          onClick={() => fallbackInputRef.current?.click()}
          disabled={capturing}
          className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-white/20 min-h-[44px]"
        >
          {lang === 'mr' ? 'डिव्हाइस कॅमेरा' : 'Device Cam'}
        </button>

        <button
          type="button"
          disabled={!cameraReady || capturing}
          onClick={handleCaptureFrame}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 px-7 py-3.5 text-sm font-extrabold text-white shadow-lg hover:bg-emerald-500 active:scale-95 disabled:opacity-50 min-h-[52px]"
        >
          <Camera className="h-5 w-5" />
          <span>
            {capturing
              ? lang === 'mr'
                ? 'जतन होत आहे...'
                : 'Capturing...'
              : lang === 'mr'
              ? 'फोटो काढा (GPS सह)'
              : 'Capture GPS Photo'}
          </span>
        </button>

        <button
          type="button"
          onClick={handleClose}
          className="rounded-xl border border-white/20 px-3.5 py-2.5 text-xs font-semibold text-slate-300 hover:bg-white/10 min-h-[44px]"
        >
          {lang === 'mr' ? 'रद्द' : 'Cancel'}
        </button>
      </div>
    </div>
  );
};
