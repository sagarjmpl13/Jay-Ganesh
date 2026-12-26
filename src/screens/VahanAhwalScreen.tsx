import React, { useMemo, useState } from 'react';
import { Copy, Edit3, FileDown, FileSpreadsheet, ImageUp, MessageCircle, X } from 'lucide-react';
import type {
  Language,
  Vehicle,
  VehicleDailyStatus,
  VehicleStatus,
  VehicleType,
} from '../types';
import { getText } from '../i18n/translations';
import { todayIsoDate } from '../data/fleetSeed';
import {
  buildWhatsAppSummaryText,
  downloadVahanAhwalCsv,
  downloadVahanAhwalPdf,
} from '../utils/exportReports';
import { VahanReportImageModal, type ExtractedVehicleRow } from '../components/VahanReportImageModal';
import { CompanyLogo } from '../components/CompanyLogo';

interface VahanAhwalScreenProps {
  lang: Language;
  canUpdateStatus: boolean;
  vehicles: Vehicle[];
  dailyStatuses: VehicleDailyStatus[];
  onSaveVehicleStatus: (statusRow: Omit<VehicleDailyStatus, 'workspaceId' | 'createdByUid' | 'createdAt'>) => Promise<void>;
  onBatchSaveVehicleStatuses: (
    rows: Omit<VehicleDailyStatus, 'workspaceId' | 'createdByUid' | 'createdAt'>[],
    newVehiclesToCreate?: {
      vehicleNumber: string;
      type: VehicleType;
      model: string;
      driver: string;
      lastKm: number;
    }[]
  ) => Promise<void>;
}

export const VahanAhwalScreen: React.FC<VahanAhwalScreenProps> = ({
  lang,
  canUpdateStatus,
  vehicles,
  dailyStatuses,
  onSaveVehicleStatus,
  onBatchSaveVehicleStatuses,
}) => {
  const t = getText(lang);
  const [selectedDate, setSelectedDate] = useState(todayIsoDate());
  const [typeFilter, setTypeFilter] = useState<'All' | VehicleType>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | VehicleStatus>('All');
  const [copied, setCopied] = useState(false);
  const [imageSyncOpen, setImageSyncOpen] = useState(false);

  const [editingRow, setEditingRow] = useState<VehicleDailyStatus | null>(null);
  const [editDriver, setEditDriver] = useState('');
  const [editHasGps, setEditHasGps] = useState(true);
  const [editKm, setEditKm] = useState('0');
  const [editCity, setEditCity] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editStatus, setEditStatus] = useState<VehicleStatus>('Chalu');
  const [saving, setSaving] = useState(false);

  // Merge all master vehicles with status records for the selected date
  const mergedRows: VehicleDailyStatus[] = useMemo(() => {
    const mapByVehicle = new Map<string, VehicleDailyStatus>();
    dailyStatuses
      .filter((s) => s.date === selectedDate)
      .forEach((s) => mapByVehicle.set(s.vehicleNumber, s));

    return vehicles.map((v) => {
      const existing = mapByVehicle.get(v.vehicleNumber);
      if (existing) return existing;
      return {
        id: `vds_${v.vehicleNumber}_${selectedDate}`,
        vehicleNumber: v.vehicleNumber,
        type: v.type,
        model: v.model,
        driver: v.driver,
        date: selectedDate,
        hasGps: v.hasGps,
        km: 0,
        lastUpdate: lang === 'mr' ? 'Update Nahi' : 'No Update',
        city: '-',
        address: lang === 'mr' ? 'आज अपडेट नाही' : 'Not Updated Today',
        status: 'Mahiti Nahi',
        workspaceId: 'jmpl',
        createdByUid: v.createdByUid,
      };
    });
  }, [vehicles, dailyStatuses, selectedDate, lang]);

  const { bikeLive, tempoLive, notUpdated, totalLiveCount } = useMemo(() => {
    const filtered = mergedRows.filter((row) => {
      if (typeFilter !== 'All' && row.type !== typeFilter) return false;
      if (statusFilter !== 'All' && row.status !== statusFilter) return false;
      return true;
    });

    const live = filtered.filter((r) => r.status !== 'Mahiti Nahi');
    const bikes = live.filter((r) => r.type === 'Bike');
    const tempos = live.filter((r) => r.type === 'Tempo' || r.type === 'JCB');
    const missing = filtered.filter((r) => r.status === 'Mahiti Nahi');

    // Also compute unfiltered summary counts for the header banner
    const allLive = mergedRows.filter((r) => r.status !== 'Mahiti Nahi');
    return {
      bikeLive: bikes,
      tempoLive: tempos,
      notUpdated: missing,
      totalLiveCount: {
        all: allLive.length,
        bike: allLive.filter((r) => r.type === 'Bike').length,
        tempo: allLive.filter((r) => r.type === 'Tempo').length,
        missing: mergedRows.filter((r) => r.status === 'Mahiti Nahi').length,
        total: mergedRows.length,
      },
    };
  }, [mergedRows, typeFilter, statusFilter]);

  const openEditor = (row: VehicleDailyStatus) => {
    setEditingRow(row);
    setEditDriver(row.driver || '');
    setEditHasGps(row.hasGps);
    setEditKm(String(row.km || 0));
    setEditCity(row.city === '-' ? '' : row.city);
    setEditAddress(row.address.includes('Update') ? '' : row.address);
    setEditStatus(row.status);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    setSaving(true);
    try {
      const now = new Date();
      const stamp = `${selectedDate} ${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      await onSaveVehicleStatus({
        ...editingRow,
        driver: editDriver.trim(),
        hasGps: editHasGps,
        km: parseFloat(editKm) || 0,
        lastUpdate: editStatus === 'Mahiti Nahi' ? 'Update Nahi' : stamp,
        city: editCity.trim() || '-',
        address: editAddress.trim() || '-',
        status: editStatus,
      });
      setEditingRow(null);
    } finally {
      setSaving(false);
    }
  };

  const handleApplyImageReport = async (
    targetDate: string,
    syncMode: 'replace' | 'merge',
    extractedRows: ExtractedVehicleRow[]
  ) => {
    const fleetMap = new Map(vehicles.map((v) => [v.vehicleNumber.toUpperCase(), v]));
    const extractedMap = new Map<string, ExtractedVehicleRow>();
    const newVehiclesToCreate: {
      vehicleNumber: string;
      type: VehicleType;
      model: string;
      driver: string;
      lastKm: number;
    }[] = [];

    const now = new Date();
    const defaultStamp = `${targetDate} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    const rowsToSave: Omit<VehicleDailyStatus, 'workspaceId' | 'createdByUid' | 'createdAt'>[] = [];

    for (const item of extractedRows) {
      const upperNo = item.vehicleNumber.toUpperCase();
      extractedMap.set(upperNo, item);
      const master = fleetMap.get(upperNo);
      const cleanVehNo = (master?.vehicleNumber || item.vehicleNumber).replace(/[^a-zA-Z0-9]/g, '');

      if (!master) {
        newVehiclesToCreate.push({
          vehicleNumber: cleanVehNo,
          type: item.type,
          model: item.model || item.type,
          driver: item.driver,
          lastKm: item.km,
        });
      }

      rowsToSave.push({
        id: `vds_${cleanVehNo}_${targetDate}`,
        vehicleNumber: cleanVehNo,
        type: master?.type || item.type,
        model: master?.model || item.model || item.type,
        driver: item.driver || master?.driver || '',
        date: targetDate,
        hasGps: item.hasGps,
        km: item.km,
        lastUpdate:
          item.status === 'Mahiti Nahi'
            ? item.lastUpdate || 'Update Nahi'
            : item.lastUpdate || defaultStamp,
        city: item.city || '-',
        address:
          item.address && item.address !== '-'
            ? item.address
            : item.status === 'Mahiti Nahi'
            ? lang === 'mr'
              ? 'आज अपडेट नाही'
              : 'Not Updated Today'
            : '-',
        status: item.status,
      });
    }

    if (syncMode === 'replace') {
      for (const v of vehicles) {
        if (!extractedMap.has(v.vehicleNumber.toUpperCase())) {
          const cleanVehNo = v.vehicleNumber.replace(/[^a-zA-Z0-9]/g, '');
          rowsToSave.push({
            id: `vds_${cleanVehNo}_${targetDate}`,
            vehicleNumber: cleanVehNo,
            type: v.type,
            model: v.model,
            driver: v.driver,
            date: targetDate,
            hasGps: v.hasGps,
            km: 0,
            lastUpdate: lang === 'mr' ? 'Update Nahi' : 'No Update',
            city: '-',
            address: lang === 'mr' ? 'आज अपडेट नाही' : 'Not Updated Today',
            status: 'Mahiti Nahi',
          });
        }
      }
    }

    await onBatchSaveVehicleStatuses(rowsToSave, newVehiclesToCreate);
    setSelectedDate(targetDate);
  };

  const whatsappText = buildWhatsAppSummaryText(
    selectedDate,
    bikeLive,
    tempoLive,
    notUpdated,
    totalLiveCount.total,
    lang
  );
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const statusBadge = (status: VehicleStatus) => {
    if (status === 'Chalu') {
      return (
        <span className="inline-flex items-center justify-center rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white whitespace-nowrap">
          {t.vahanAhwal.statusChalu}
        </span>
      );
    }
    if (status === 'Thamblele') {
      return (
        <span className="inline-flex items-center justify-center rounded-md bg-red-600 px-2.5 py-1 text-xs font-bold text-white whitespace-nowrap">
          {t.vahanAhwal.statusThamblele}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-center rounded-md bg-amber-400 px-2.5 py-1 text-xs font-bold text-slate-950 whitespace-nowrap">
        {t.vahanAhwal.statusMahitiNahi}
      </span>
    );
  };

  const renderTableSection = (title: string, rows: VehicleDailyStatus[], accentBg: string) => (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className={`flex items-center justify-between px-4 py-3 text-white ${accentBg}`}>
        <h3 className="text-sm font-extrabold tracking-tight sm:text-base">{title}</h3>
        <span className="font-mono-tabular text-xs font-bold">
          {rows.length} {lang === 'mr' ? 'वाहने' : 'Vehicles'}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="p-4 text-center text-sm text-slate-500">
          {lang === 'mr' ? 'या फिल्टरमध्ये वाहने नाहीत.' : 'No vehicles match the selected filter.'}
        </p>
      ) : (
        <>
          {/* Mobile Card View */}
          <div className="divide-y divide-slate-200 md:hidden">
            {rows.map((row, idx) => (
              <div key={row.id} className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-xs font-bold text-slate-500">
                        #{idx + 1}
                      </span>
                      <span className="font-mono-tabular text-sm font-extrabold text-blue-900">
                        {row.vehicleNumber}
                      </span>
                      <span className="text-xs font-semibold text-slate-600">
                        · {row.type}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-slate-700">
                      {row.model} · {row.driver || '-'}
                    </p>
                  </div>
                  {statusBadge(row.status)}
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2 text-[11px] font-mono-tabular text-slate-700">
                  <div>
                    <span className="block text-slate-400">GPS</span>
                    <span className="font-bold">{row.hasGps ? t.vahanAhwal.gpsYes : t.vahanAhwal.gpsNo}</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">KM</span>
                    <span className="font-bold">{row.km} km</span>
                  </div>
                  <div>
                    <span className="block text-slate-400">{t.vahanAhwal.colCity}</span>
                    <span className="font-bold truncate block">{row.city}</span>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-600">
                  <span className="truncate">{row.address}</span>
                  {canUpdateStatus && (
                    <button
                      type="button"
                      onClick={() => openEditor(row)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 min-h-[36px]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{lang === 'mr' ? 'अपडेट' : 'Edit'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Photo-Style Grid Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-blue-50 font-bold text-blue-950">
                  <th className="border-r border-slate-200 px-2.5 py-2.5">{t.vahanAhwal.colSr}</th>
                  <th className="border-r border-slate-200 px-2.5 py-2.5">{t.vahanAhwal.colVehicleNo}</th>
                  <th className="border-r border-slate-200 px-2.5 py-2.5">{t.vahanAhwal.colType}</th>
                  <th className="border-r border-slate-200 px-2.5 py-2.5">{t.vahanAhwal.colModel}</th>
                  <th className="border-r border-slate-200 px-2.5 py-2.5">{t.vahanAhwal.colDriver}</th>
                  <th className="border-r border-slate-200 px-2.5 py-2.5 text-center">{t.vahanAhwal.colGps}</th>
                  <th className="border-r border-slate-200 px-2.5 py-2.5 text-right">{t.vahanAhwal.colKm}</th>
                  <th className="border-r border-slate-200 px-2.5 py-2.5">{t.vahanAhwal.colLastUpdate}</th>
                  <th className="border-r border-slate-200 px-2.5 py-2.5">{t.vahanAhwal.colCity}</th>
                  <th className="border-r border-slate-200 px-2.5 py-2.5">{t.vahanAhwal.colAddress}</th>
                  <th className="border-r border-slate-200 px-2.5 py-2.5 text-center">{t.vahanAhwal.colStatus}</th>
                  {canUpdateStatus && <th className="px-2.5 py-2.5 text-center">{t.common.actions}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="border-r border-slate-100 px-2.5 py-2 font-mono-tabular font-semibold text-slate-600">
                      {idx + 1}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 font-mono-tabular font-extrabold text-blue-900 whitespace-nowrap">
                      {row.vehicleNumber}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 font-semibold text-slate-700">
                      {row.type}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 text-slate-700">
                      {row.model}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 text-slate-800">
                      {row.driver || '-'}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 text-center font-semibold">
                      {row.hasGps ? t.vahanAhwal.gpsYes : t.vahanAhwal.gpsNo}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 text-right font-mono-tabular font-bold text-slate-900">
                      {row.km}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 font-mono-tabular text-slate-600 whitespace-nowrap">
                      {row.lastUpdate}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 font-medium text-slate-800">
                      {row.city}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 text-slate-600 max-w-[200px] truncate">
                      {row.address}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 text-center">
                      {statusBadge(row.status)}
                    </td>
                    {canUpdateStatus && (
                      <td className="px-2.5 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => openEditor(row)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>{lang === 'mr' ? 'बदला' : 'Edit'}</span>
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );

  return (
    <div className="space-y-5">
      {/* Photo-Style Blue Report Banner */}
      <div className="overflow-hidden rounded-2xl border border-blue-900 bg-blue-900 text-white shadow-sm">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-center gap-3">
            <CompanyLogo size="lg" />
            <div>
              <p className="text-xs font-semibold text-blue-200">{t.companyName}</p>
              <h2 className="mt-0.5 text-xl font-extrabold tracking-tight sm:text-2xl">
                {t.vahanAhwal.heading} - <span className="font-mono-tabular">{selectedDate}</span>
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canUpdateStatus && (
              <button
                type="button"
                onClick={() => setImageSyncOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 min-h-[42px] whitespace-nowrap shadow-xs"
              >
                <ImageUp className="h-4 w-4" />
                <span>{t.vahanAhwal.uploadImageBtn}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                downloadVahanAhwalPdf(
                  selectedDate,
                  bikeLive,
                  tempoLive,
                  notUpdated,
                  totalLiveCount.total,
                  lang
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-xs font-bold text-blue-950 hover:bg-blue-50 min-h-[42px] whitespace-nowrap"
            >
              <FileDown className="h-4 w-4" />
              <span>{t.vahanAhwal.downloadPdf}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadVahanAhwalCsv(
                  selectedDate,
                  [...bikeLive, ...tempoLive, ...notUpdated],
                  lang
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-xs font-bold text-blue-950 hover:bg-blue-50 min-h-[42px] whitespace-nowrap"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{t.vahanAhwal.downloadReportCsv}</span>
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 min-h-[42px] whitespace-nowrap"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{t.vahanAhwal.whatsappShare}</span>
            </a>
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-2.5 text-xs font-semibold text-white hover:bg-white/20 min-h-[42px] whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{copied ? 'Copied!' : t.vahanAhwal.copyReport}</span>
            </button>
          </div>
        </div>

        {/* Summary Bar matching photo */}
        <div className="grid grid-cols-1 divide-y divide-blue-800 border-t border-blue-800 bg-blue-950/60 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-3">
            <span className="block text-[11px] font-medium text-blue-200">
              {t.vahanAhwal.liveVehicles}
            </span>
            <span className="font-mono-tabular text-base font-extrabold text-emerald-300">
              {totalLiveCount.all} (Bike {totalLiveCount.bike} + Tempo {totalLiveCount.tempo})
            </span>
          </div>
          <div className="px-4 py-3">
            <span className="block text-[11px] font-medium text-blue-200">
              {t.vahanAhwal.notUpdatedToday}
            </span>
            <span className="font-mono-tabular text-base font-extrabold text-amber-300">
              {totalLiveCount.missing}
            </span>
          </div>
          <div className="px-4 py-3">
            <span className="block text-[11px] font-medium text-blue-200">
              {t.vahanAhwal.totalFleet}
            </span>
            <span className="font-mono-tabular text-base font-extrabold text-white">
              {totalLiveCount.total}
            </span>
          </div>
        </div>
      </div>

      {canUpdateStatus && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs">
          <p className="font-semibold text-amber-950">{t.vahanAhwal.uploadImageHint}</p>
          <button
            type="button"
            onClick={() => setImageSyncOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800"
          >
            <ImageUp className="h-3.5 w-3.5" />
            <span>{t.vahanAhwal.uploadImageBtn}</span>
          </button>
        </div>
      )}

      {/* Filters Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            {t.electrical.date}
          </label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular text-sm min-h-[42px]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            {t.vahanAhwal.colType}
          </label>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'All' | VehicleType)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm min-h-[42px]"
          >
            <option value="All">{t.vahanAhwal.filterAll}</option>
            <option value="Bike">Bike</option>
            <option value="Tempo">Tempo</option>
            <option value="JCB">JCB</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            {t.vahanAhwal.colStatus}
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | VehicleStatus)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm min-h-[42px]"
          >
            <option value="All">{t.vahanAhwal.filterAll}</option>
            <option value="Chalu">{t.vahanAhwal.statusChalu}</option>
            <option value="Thamblele">{t.vahanAhwal.statusThamblele}</option>
            <option value="Mahiti Nahi">{t.vahanAhwal.statusMahitiNahi}</option>
          </select>
        </div>
      </div>

      {/* 3 Photo-Style Tables */}
      {renderTableSection(
        `${t.vahanAhwal.table1Title} — ${bikeLive.length}`,
        bikeLive,
        'bg-blue-800'
      )}
      {renderTableSection(
        `${t.vahanAhwal.table2Title} — ${tempoLive.length}`,
        tempoLive,
        'bg-blue-800'
      )}
      {renderTableSection(
        `${t.vahanAhwal.table3Title} — ${notUpdated.length}`,
        notUpdated,
        'bg-slate-800'
      )}

      {/* Quick Update Modal */}
      {editingRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onClick={() => setEditingRow(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {t.vahanAhwal.quickUpdate}
                </h3>
                <p className="font-mono-tabular text-xs font-bold text-blue-800">
                  {editingRow.vehicleNumber} · {editingRow.model}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t.vahanAhwal.colDriver}
                  </label>
                  <input
                    type="text"
                    value={editDriver}
                    onChange={(e) => setEditDriver(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t.vahanAhwal.colKm}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editKm}
                    onChange={(e) => setEditKm(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular text-sm min-h-[42px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t.vahanAhwal.colStatus}
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as VehicleStatus)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold min-h-[42px]"
                  >
                    <option value="Chalu">{t.vahanAhwal.statusChalu}</option>
                    <option value="Thamblele">{t.vahanAhwal.statusThamblele}</option>
                    <option value="Mahiti Nahi">{t.vahanAhwal.statusMahitiNahi}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t.vahanAhwal.colGps}
                  </label>
                  <select
                    value={editHasGps ? 'yes' : 'no'}
                    onChange={(e) => setEditHasGps(e.target.value === 'yes')}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm min-h-[42px]"
                  >
                    <option value="yes">{t.vahanAhwal.gpsYes}</option>
                    <option value="no">{t.vahanAhwal.gpsNo}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {t.vahanAhwal.colCity}
                </label>
                <input
                  type="text"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm min-h-[42px]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {t.vahanAhwal.colAddress}
                </label>
                <input
                  type="text"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm min-h-[42px]"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-blue-700 py-3 text-sm font-bold text-white hover:bg-blue-800 min-h-[46px]"
              >
                {saving ? '...' : t.common.save}
              </button>
            </form>
          </div>
        </div>
      )}
      {imageSyncOpen && (
        <VahanReportImageModal
          lang={lang}
          initialDate={selectedDate}
          vehicles={vehicles}
          onApplyReport={handleApplyImageReport}
          onClose={() => setImageSyncOpen(false)}
        />
      )}
    </div>
  );
};
