import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  FileSpreadsheet,
  ImageUp,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import type { Language, Vehicle, VehicleStatus, VehicleType } from '../types';
import { getText } from '../i18n/translations';
import {
  buildSampleVahanCsvTemplate,
  parseVahanReportText,
} from '../utils/parseVahanReportText';

export interface ExtractedVehicleRow {
  include: boolean;
  vehicleNumber: string;
  type: VehicleType;
  model: string;
  driver: string;
  hasGps: boolean;
  km: number;
  lastUpdate: string;
  city: string;
  address: string;
  status: VehicleStatus;
  matchedInFleet: boolean;
}

interface VahanReportImageModalProps {
  lang: Language;
  initialDate: string;
  vehicles: Vehicle[];
  onApplyReport: (
    targetDate: string,
    syncMode: 'replace' | 'merge',
    rows: ExtractedVehicleRow[]
  ) => Promise<void>;
  onClose: () => void;
}

async function prepareReportImage(file: File): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not load image file.'));
      img.src = objectUrl;
    });

    const maxDim = 1800;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas not supported.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const mimeType = 'image/jpeg';
    const dataUrl = canvas.toDataURL(mimeType, 0.9);
    const base64 = dataUrl.split(',')[1] || '';
    return { dataUrl, base64, mimeType };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const VahanReportImageModal: React.FC<VahanReportImageModalProps> = ({
  lang,
  initialDate,
  vehicles,
  onApplyReport,
  onClose,
}) => {
  const t = getText(lang);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const [inputMode, setInputMode] = useState<'csv_paste' | 'photo'>('csv_paste');
  const [rawPasteText, setRawPasteText] = useState<string>('');
  const [csvFileName, setCsvFileName] = useState<string>('');

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [imageBase64, setImageBase64] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [targetDate, setTargetDate] = useState<string>(initialDate);
  const [syncMode, setSyncMode] = useState<'replace' | 'merge'>('replace');

  const [extracting, setExtracting] = useState(false);
  const [applying, setApplying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rows, setRows] = useState<ExtractedVehicleRow[]>([]);
  const [hasExtracted, setHasExtracted] = useState(false);

  const mapToExtractedRows = (
    items: Array<{
      vehicleNumber: string;
      type: VehicleType;
      model: string;
      driver: string;
      hasGps: boolean;
      km: number;
      lastUpdate: string;
      city: string;
      address: string;
      status: VehicleStatus;
    }>
  ): ExtractedVehicleRow[] => {
    const fleetMap = new Map(vehicles.map((v) => [v.vehicleNumber.toUpperCase(), v]));
    return items.map((item) => {
      const master = fleetMap.get(item.vehicleNumber.toUpperCase());
      return {
        include: true,
        vehicleNumber: master?.vehicleNumber || item.vehicleNumber,
        type: master?.type || item.type,
        model: master?.model || item.model || item.type,
        driver: item.driver || master?.driver || '',
        hasGps: item.hasGps,
        km: Number.isFinite(item.km) ? item.km : 0,
        lastUpdate: item.lastUpdate || '',
        city: item.city || '-',
        address: item.address || '-',
        status: item.status,
        matchedInFleet: Boolean(master),
      };
    });
  };

  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    try {
      const content = await file.text();
      setCsvFileName(file.name);
      setRawPasteText(content);
      const parsed = parseVahanReportText(content, vehicles);
      if (parsed.reportDate && /^\d{4}-\d{2}-\d{2}$/.test(parsed.reportDate)) {
        setTargetDate(parsed.reportDate);
      }
      const mapped = mapToExtractedRows(parsed.vehicles);
      setRows(mapped);
      setHasExtracted(true);
      if (mapped.length === 0) {
        setErrorMsg(
          lang === 'mr'
            ? 'या फाइलमध्ये वाहन क्रमांक (उदा. MH04KN4441) सापडले नाहीत. कृपया Excel मधून CSV म्हणून सेव्ह करा किंवा थेट टेक्स्ट पेस्ट करा.'
            : 'No vehicle numbers found in this file. Save Excel as CSV (.csv) or copy-paste rows directly below.'
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to read CSV/text file.');
    }
  };

  const handleParseText = () => {
    setErrorMsg(null);
    const parsed = parseVahanReportText(rawPasteText, vehicles);
    if (parsed.reportDate && /^\d{4}-\d{2}-\d{2}$/.test(parsed.reportDate)) {
      setTargetDate(parsed.reportDate);
    }
    const mapped = mapToExtractedRows(parsed.vehicles);
    setRows(mapped);
    setHasExtracted(true);
    if (mapped.length === 0) {
      setErrorMsg(
        lang === 'mr'
          ? 'पेस्ट केलेल्या मजकुरात वाहन क्रमांक सापडले नाहीत. कृपया गाडी नंबर (उदा. MH04KN4441) आणि स्थिती असलेला डेटा पेस्ट करा.'
          : 'No valid vehicle rows detected in pasted text. Include vehicle numbers (e.g. MH04KN4441).'
      );
    }
  };

  const handleDownloadSampleCsv = () => {
    const csv = buildSampleVahanCsvTemplate(vehicles);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Vahan-Ahwal-Sample-${targetDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setHasExtracted(false);
    setRows([]);
    try {
      const prepared = await prepareReportImage(file);
      setPreviewUrl(prepared.dataUrl);
      setImageBase64(prepared.base64);
      setMimeType(prepared.mimeType);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load image.');
    }
  };

  const handleExtract = async () => {
    if (!imageBase64) return;
    setExtracting(true);
    setErrorMsg(null);

    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error(lang === 'mr' ? 'कृपया पुन्हा लॉगिन करा.' : 'Please sign in again.');
      }

      const res = await fetch('/api/vahan-ahwal/extract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          selectedDate: targetDate,
          knownVehicles: vehicles.map((v) => ({
            vehicleNumber: v.vehicleNumber,
            type: v.type,
            model: v.model,
            driver: v.driver,
          })),
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          lang === 'mr'
            ? 'फोटोमधून AI वाचन फक्त सर्व्हरवर उपलब्ध आहे. या मोबाईल/लाईव्ह लिंकवर झटपट डेटा अपलोड करण्यासाठी वरील "CSV / पेस्ट" टॅब वापरा.'
            : 'AI image extraction requires the backend server. On this live web link, use the "CSV / Paste" tab above to upload immediately.'
        );
      }

      const payload = (await res.json()) as {
        error?: string;
        reportDate?: string;
        vehicles?: Array<{
          vehicleNumber: string;
          type: VehicleType;
          model: string;
          driver: string;
          hasGps: boolean;
          km: number;
          lastUpdate: string;
          city: string;
          address: string;
          status: VehicleStatus;
        }>;
      };

      if (!res.ok) {
        throw new Error(payload.error || 'Failed to read report image.');
      }

      if (payload.reportDate && /^\d{4}-\d{2}-\d{2}$/.test(payload.reportDate)) {
        setTargetDate(payload.reportDate);
      }

      const mapped = mapToExtractedRows(payload.vehicles || []);
      setRows(mapped);
      setHasExtracted(true);
      if (mapped.length === 0) {
        setErrorMsg(t.vahanAhwal.noVehiclesExtracted);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to extract report.');
    } finally {
      setExtracting(false);
    }
  };

  const handleRowChange = (index: number, patch: Partial<ExtractedVehicleRow>) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  };

  const handleApply = async () => {
    const selectedRows = rows.filter((r) => r.include);
    if (selectedRows.length === 0 && syncMode !== 'replace') return;
    setApplying(true);
    setErrorMsg(null);
    try {
      await onApplyReport(targetDate, syncMode, selectedRows);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save report.');
    } finally {
      setApplying(false);
    }
  };

  const includedCount = rows.filter((r) => r.include).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-blue-900 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2 min-w-0">
            <FileSpreadsheet className="h-5 w-5 shrink-0 text-amber-400" />
            <h3 className="truncate text-sm font-extrabold sm:text-base">
              {t.vahanAhwal.syncModalTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
            aria-label={t.common.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Input Mode Switcher */}
          <div className="flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setInputMode('csv_paste');
                setErrorMsg(null);
              }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-colors min-h-[40px] ${
                inputMode === 'csv_paste'
                  ? 'bg-white text-blue-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardPaste className="h-4 w-4 shrink-0" />
              <span>
                {lang === 'mr' ? 'CSV फाइल / Excel-WhatsApp पेस्ट' : 'CSV File / Excel-WhatsApp Paste'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setInputMode('photo');
                setErrorMsg(null);
              }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-colors min-h-[40px] ${
                inputMode === 'photo'
                  ? 'bg-white text-blue-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ImageUp className="h-4 w-4 shrink-0" />
              <span>{lang === 'mr' ? 'फोटो / स्क्रीनशॉट (AI)' : 'Photo / Screenshot (AI)'}</span>
            </button>
          </div>

          {inputMode === 'csv_paste' ? (
            <div className="grid gap-4 md:grid-cols-12">
              <div className="space-y-2.5 md:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-800">
                    {lang === 'mr'
                      ? 'CSV फाइल निवडा किंवा Excel / WhatsApp मधून डेटा येथे पेस्ट करा:'
                      : 'Upload a CSV file or paste copied Excel / WhatsApp rows:'}
                  </label>
                  <button
                    type="button"
                    onClick={handleDownloadSampleCsv}
                    className="text-[11px] font-bold text-blue-700 underline hover:text-blue-900"
                  >
                    {lang === 'mr' ? 'नमुना CSV डाउनलोड करा' : 'Download Sample CSV'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => csvInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-900 hover:bg-blue-100 min-h-[38px]"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{lang === 'mr' ? 'CSV / TXT फाइल निवडा' : 'Choose CSV / TXT File'}</span>
                  </button>
                  <input
                    ref={csvInputRef}
                    type="file"
                    accept=".csv,.tsv,.txt,text/csv,text/plain"
                    onChange={handleCsvFileChange}
                    className="hidden"
                  />
                  {csvFileName && (
                    <span className="text-xs font-medium text-emerald-700">{csvFileName}</span>
                  )}
                </div>

                <textarea
                  rows={6}
                  value={rawPasteText}
                  onChange={(e) => setRawPasteText(e.target.value)}
                  placeholder={
                    lang === 'mr'
                      ? 'उदा.\nMH04KN4441 - Chalu - 45 km - Thane\nMH05DK9775\tTempo\t58\tPune\tChalu\nMH05EL4767 | Thamblele | 0 km | Bhiwandi'
                      : 'Example:\nMH04KN4441 - Chalu - 45 km - Thane\nMH05DK9775\tTempo\t58\tPune\tChalu'
                  }
                  className="w-full rounded-xl border border-slate-300 p-3 font-mono-tabular text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="space-y-3 md:col-span-5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t.electrical.date}
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular text-sm min-h-[42px]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t.vahanAhwal.syncModeLabel}
                  </label>
                  <div className="space-y-2">
                    <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
                      <input
                        type="radio"
                        name="syncModeCsv"
                        checked={syncMode === 'replace'}
                        onChange={() => setSyncMode('replace')}
                        className="mt-0.5"
                      />
                      <span className="font-semibold text-slate-800">
                        {t.vahanAhwal.syncModeReplace}
                      </span>
                    </label>
                    <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
                      <input
                        type="radio"
                        name="syncModeCsv"
                        checked={syncMode === 'merge'}
                        onChange={() => setSyncMode('merge')}
                        className="mt-0.5"
                      />
                      <span className="font-semibold text-slate-800">
                        {t.vahanAhwal.syncModeMerge}
                      </span>
                    </label>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!rawPasteText.trim()}
                  onClick={handleParseText}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50 min-h-[46px]"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>{lang === 'mr' ? 'डेटा तपासा व भरा' : 'Parse & Preview Rows'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-12">
              <div className="space-y-3 md:col-span-5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/60 p-4 text-center hover:bg-blue-50 min-h-[140px]"
                >
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Report Preview"
                      className="max-h-40 w-auto rounded-lg object-contain shadow-xs"
                    />
                  ) : (
                    <>
                      <ImageUp className="h-8 w-8 text-blue-700" />
                      <span className="text-xs font-bold text-blue-900">
                        {t.vahanAhwal.chooseReportImage}
                      </span>
                    </>
                  )}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {previewUrl && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{t.common.retake}</span>
                  </button>
                )}
              </div>

              <div className="space-y-3 md:col-span-7">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t.electrical.date}
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular text-sm min-h-[42px]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t.vahanAhwal.syncModeLabel}
                  </label>
                  <div className="space-y-2">
                    <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
                      <input
                        type="radio"
                        name="syncModePhoto"
                        checked={syncMode === 'replace'}
                        onChange={() => setSyncMode('replace')}
                        className="mt-0.5"
                      />
                      <span className="font-semibold text-slate-800">
                        {t.vahanAhwal.syncModeReplace}
                      </span>
                    </label>
                    <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
                      <input
                        type="radio"
                        name="syncModePhoto"
                        checked={syncMode === 'merge'}
                        onChange={() => setSyncMode('merge')}
                        className="mt-0.5"
                      />
                      <span className="font-semibold text-slate-800">
                        {t.vahanAhwal.syncModeMerge}
                      </span>
                    </label>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!imageBase64 || extracting}
                  onClick={() => void handleExtract()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50 min-h-[46px]"
                >
                  {extracting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  <span>{extracting ? t.vahanAhwal.extracting : t.vahanAhwal.extractBtn}</span>
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800">
              {errorMsg}
            </div>
          )}

          {/* Extracted Preview Table */}
          {hasExtracted && rows.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>
                    {t.vahanAhwal.extractedCount}: {includedCount} / {rows.length}
                  </span>
                </div>
                <span className="text-[11px] text-slate-500">
                  {lang === 'mr'
                    ? 'गरज असल्यास खालील माहिती तपासून बदलू शकता'
                    : 'Review or adjust any extracted row before applying'}
                </span>
              </div>

              <div className="max-h-64 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-[11px] font-bold text-slate-700">
                    <tr>
                      <th className="px-2.5 py-2">✓</th>
                      <th className="px-2.5 py-2">{t.vahanAhwal.colVehicleNo}</th>
                      <th className="px-2.5 py-2">{t.vahanAhwal.colStatus}</th>
                      <th className="px-2.5 py-2">{t.vahanAhwal.colKm}</th>
                      <th className="px-2.5 py-2">{t.vahanAhwal.colDriver}</th>
                      <th className="px-2.5 py-2">{t.vahanAhwal.colCity}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {rows.map((row, idx) => (
                      <tr key={`${row.vehicleNumber}_${idx}`} className="hover:bg-slate-50">
                        <td className="px-2.5 py-1.5">
                          <input
                            type="checkbox"
                            checked={row.include}
                            onChange={(e) => handleRowChange(idx, { include: e.target.checked })}
                          />
                        </td>
                        <td className="px-2.5 py-1.5 font-mono-tabular font-bold text-blue-900 whitespace-nowrap">
                          {row.vehicleNumber}
                          {!row.matchedInFleet && (
                            <span className="ml-1 rounded bg-amber-100 px-1 py-0.5 text-[9px] text-amber-900">
                              NEW
                            </span>
                          )}
                        </td>
                        <td className="px-2.5 py-1.5">
                          <select
                            value={row.status}
                            onChange={(e) =>
                              handleRowChange(idx, { status: e.target.value as VehicleStatus })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                          >
                            <option value="Chalu">{t.vahanAhwal.statusChalu}</option>
                            <option value="Thamblele">{t.vahanAhwal.statusThamblele}</option>
                            <option value="Mahiti Nahi">{t.vahanAhwal.statusMahitiNahi}</option>
                          </select>
                        </td>
                        <td className="px-2.5 py-1.5">
                          <input
                            type="number"
                            min="0"
                            value={row.km}
                            onChange={(e) =>
                              handleRowChange(idx, { km: parseFloat(e.target.value) || 0 })
                            }
                            className="w-20 rounded-lg border border-slate-300 px-2 py-1 font-mono-tabular text-xs"
                          />
                        </td>
                        <td className="px-2.5 py-1.5">
                          <input
                            type="text"
                            value={row.driver}
                            onChange={(e) => handleRowChange(idx, { driver: e.target.value })}
                            className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="px-2.5 py-1.5">
                          <input
                            type="text"
                            value={row.city}
                            onChange={(e) => handleRowChange(idx, { city: e.target.value })}
                            className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 min-h-[40px]"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            disabled={!hasExtracted || rows.length === 0 || includedCount === 0 || applying}
            onClick={() => void handleApply()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 min-h-[40px]"
          >
            {applying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{applying ? t.vahanAhwal.applying : t.vahanAhwal.applyReportBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
