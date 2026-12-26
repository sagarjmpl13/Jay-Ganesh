import React, { useEffect, useMemo, useState } from 'react';
import { Check, Eye, Plus, X } from 'lucide-react';
import type { FuelExpense, Language, RolePermissionSet, Vehicle, VehicleType } from '../types';
import { getText } from '../i18n/translations';
import { currentDateTimeLocal } from '../data/fleetSeed';
import { PhotoUploader } from '../components/PhotoUploader';
import { PhotoViewerModal } from '../components/PhotoViewerModal';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';

interface FuelScreenProps {
  lang: Language;
  permissions: RolePermissionSet;
  vehicles: Vehicle[];
  entries: FuelExpense[];
  onAddEntry: (
    entry: Omit<FuelExpense, 'id' | 'workspaceId' | 'createdByUid' | 'createdAt' | 'status'>,
    vehicleId: string
  ) => Promise<void>;
  onAddVehicle: (v: {
    vehicleNumber: string;
    type: VehicleType;
    model: string;
    driver: string;
    lastKm: number;
  }) => Promise<void>;
  onApproveReject: (id: string, status: 'Approved' | 'Rejected') => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
}

const PAYMENT_MODES: FuelExpense['paymentMode'][] = ['Cash', 'UPI', 'Fleet Card', 'Udhar'];

export const FuelScreen: React.FC<FuelScreenProps> = ({
  lang,
  permissions,
  vehicles,
  entries,
  onAddEntry,
  onAddVehicle,
  onApproveReject,
  onDeleteEntry,
}) => {
  const t = getText(lang);
  const canApprove = permissions.canApproveReject;
  const canDelete = permissions.canDeleteEntries;

  const [dateTime, setDateTime] = useState(currentDateTimeLocal());
  const [selectedVehicleNo, setSelectedVehicleNo] = useState(vehicles[0]?.vehicleNumber || '');
  const [driverName, setDriverName] = useState(vehicles[0]?.driver || '');
  const [fuelType, setFuelType] = useState<FuelExpense['fuelType']>('Petrol');
  const [currentKm, setCurrentKm] = useState('');
  const [litres, setLitres] = useState('');
  const [ratePerLitre, setRatePerLitre] = useState('104.2');
  const [pumpName, setPumpName] = useState('');
  const [location, setLocation] = useState('');
  const [paymentMode, setPaymentMode] = useState<FuelExpense['paymentMode']>('UPI');
  const [odometerPhoto, setOdometerPhoto] = useState('');
  const [vehiclePhoto, setVehiclePhoto] = useState('');
  const [receiptPhoto, setReceiptPhoto] = useState('');
  const [remark, setRemark] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [newVehNo, setNewVehNo] = useState('');
  const [newVehType, setNewVehType] = useState<VehicleType>('Bike');
  const [newVehModel, setNewVehModel] = useState('');
  const [newVehDriver, setNewVehDriver] = useState('');
  const [newVehKm, setNewVehKm] = useState('0');

  const [viewer, setViewer] = useState<{ title: string; photos: { label: string; src: string }[] } | null>(null);

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.vehicleNumber === selectedVehicleNo) || vehicles[0],
    [vehicles, selectedVehicleNo]
  );

  useEffect(() => {
    if (!selectedVehicle) return;
    if (!selectedVehicleNo) {
      setSelectedVehicleNo(selectedVehicle.vehicleNumber);
    }
    setDriverName(selectedVehicle.driver || '');
    if (selectedVehicle.model.toLowerCase().includes('ola')) {
      setFuelType('EV');
    } else if (selectedVehicle.type === 'Tempo' || selectedVehicle.type === 'JCB') {
      setFuelType('Diesel');
      setRatePerLitre('92.5');
    } else {
      setFuelType('Petrol');
      setRatePerLitre('104.2');
    }
  }, [selectedVehicle, selectedVehicleNo]);

  const previousKm = selectedVehicle?.lastKm || 0;

  const totalAmount = useMemo(() => {
    const l = parseFloat(litres) || 0;
    const r = parseFloat(ratePerLitre) || 0;
    return Math.round(l * r * 100) / 100;
  }, [litres, ratePerLitre]);

  const calculatedMileage = useMemo(() => {
    const cur = parseFloat(currentKm);
    const l = parseFloat(litres);
    if (!cur || !l || cur <= previousKm || l <= 0) return 0;
    return Math.round(((cur - previousKm) / l) * 100) / 100;
  }, [currentKm, previousKm, litres]);

  const handleSaveNewVehicle = async () => {
    const cleanNo = newVehNo.trim().toUpperCase().replace(/\s+/g, '');
    if (cleanNo.length < 4) return;
    await onAddVehicle({
      vehicleNumber: cleanNo,
      type: newVehType,
      model: newVehModel.trim() || newVehType,
      driver: newVehDriver.trim(),
      lastKm: parseFloat(newVehKm) || 0,
    });
    setSelectedVehicleNo(cleanNo);
    setNewVehNo('');
    setNewVehModel('');
    setNewVehDriver('');
    setNewVehKm('0');
    setShowAddVehicle(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedVehicle) return;

    const curKmNum = parseFloat(currentKm);
    const litresNum = parseFloat(litres);
    const rateNum = parseFloat(ratePerLitre);

    if (isNaN(curKmNum) || curKmNum < previousKm) {
      setFormError(t.fuel.kmError);
      return;
    }
    if (!odometerPhoto || !vehiclePhoto) {
      setFormError(
        lang === 'mr'
          ? 'ओडोमीटर फोटो आणि नंबर प्लेटसह वाहनाचा फोटो दोन्ही अनिवार्य आहेत!'
          : 'Both Odometer Photo and Vehicle Number Plate Photo are compulsory!'
      );
      return;
    }
    if (!(litresNum > 0) || !(rateNum >= 0)) {
      setFormError(lang === 'mr' ? 'योग्य लिटर व दर टाका.' : 'Enter valid litres and rate.');
      return;
    }

    setSubmitting(true);
    try {
      await onAddEntry(
        {
          dateTime,
          date: dateTime.slice(0, 10),
          vehicleNumber: selectedVehicle.vehicleNumber,
          vehicleType: selectedVehicle.type,
          fuelType,
          driverName: driverName.trim() || selectedVehicle.driver || 'Driver',
          previousKm,
          currentKm: curKmNum,
          litres: litresNum,
          ratePerLitre: rateNum,
          totalAmount,
          mileage: calculatedMileage,
          pumpName: pumpName.trim(),
          location: location.trim(),
          paymentMode,
          odometerPhoto,
          vehiclePhoto,
          receiptPhoto,
          remark: remark.trim(),
        },
        selectedVehicle.id
      );
      setCurrentKm('');
      setLitres('');
      setPumpName('');
      setLocation('');
      setOdometerPhoto('');
      setVehiclePhoto('');
      setReceiptPhoto('');
      setRemark('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5">
        <h2 className="text-lg font-extrabold text-slate-900">{t.fuel.addEntry}</h2>
        <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
          {t.common.approvalLockNotice}
        </p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {t.fuel.dateTime} *
            </label>
            <input
              type="datetime-local"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono-tabular text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                {t.fuel.vehicleNumber} *
              </label>
              <button
                type="button"
                onClick={() => setShowAddVehicle((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.fuel.addNewVehicle}</span>
              </button>
            </div>
            <select
              value={selectedVehicleNo}
              onChange={(e) => setSelectedVehicleNo(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono-tabular text-sm font-semibold focus:border-blue-600 focus:outline-none min-h-[46px]"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.vehicleNumber}>
                  {v.vehicleNumber} — {v.type} ({v.model})
                </option>
              ))}
            </select>

            {showAddVehicle && (
              <div className="mt-2.5 space-y-2 rounded-xl border border-blue-200 bg-blue-50/70 p-3">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="MH04XX0000"
                    value={newVehNo}
                    onChange={(e) => setNewVehNo(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono-tabular text-xs"
                  />
                  <select
                    value={newVehType}
                    onChange={(e) => setNewVehType(e.target.value as VehicleType)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="Bike">Bike</option>
                    <option value="Tempo">Tempo</option>
                    <option value="JCB">JCB</option>
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Model"
                    value={newVehModel}
                    onChange={(e) => setNewVehModel(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Driver"
                    value={newVehDriver}
                    onChange={(e) => setNewVehDriver(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  />
                  <input
                    type="number"
                    placeholder="KM"
                    value={newVehKm}
                    onChange={(e) => setNewVehKm(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono-tabular text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSaveNewVehicle}
                  className="w-full rounded-lg bg-blue-700 py-2 text-xs font-bold text-white hover:bg-blue-800"
                >
                  {t.reports.add}
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.fuel.driverName} *
              </label>
              <input
                type="text"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.fuel.vehicleType}
              </label>
              <input
                type="text"
                readOnly
                value={selectedVehicle?.type || ''}
                className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-sm font-bold text-slate-700 min-h-[44px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.fuel.fuelType}
              </label>
              <select
                value={fuelType}
                onChange={(e) => setFuelType(e.target.value as FuelExpense['fuelType'])}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              >
                <option value="Petrol">Petrol</option>
                <option value="Diesel">Diesel</option>
                <option value="EV">EV Charge</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.fuel.currentKm} *
              </label>
              <input
                type="number"
                min={previousKm}
                value={currentKm}
                onChange={(e) => setCurrentKm(e.target.value)}
                placeholder={`>= ${previousKm}`}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono-tabular text-sm font-bold focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
              <span className="mt-0.5 block font-mono-tabular text-[11px] text-slate-500">
                {t.fuel.lastKm}: {previousKm.toLocaleString('en-IN')} KM
              </span>
            </div>
          </div>

          <PhotoUploader
            label={t.fuel.odometerPhoto}
            required
            value={odometerPhoto}
            onChange={setOdometerPhoto}
            lang={lang}
            extraTag={selectedVehicle?.vehicleNumber}
            onLocationDetected={(loc) => {
              if (!location.trim()) setLocation(loc);
            }}
          />

          <PhotoUploader
            label={t.fuel.vehiclePhoto}
            required
            value={vehiclePhoto}
            onChange={setVehiclePhoto}
            lang={lang}
            extraTag={selectedVehicle?.vehicleNumber}
            onLocationDetected={(loc) => {
              if (!location.trim()) setLocation(loc);
            }}
            hint={lang === 'mr' ? 'गाडीची नंबर प्लेट फोटोमध्ये स्पष्ट दिसली पाहिजे.' : 'Number plate must be clearly visible.'}
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.fuel.litres} *
              </label>
              <input
                type="number"
                step="any"
                min="0.1"
                value={litres}
                onChange={(e) => setLitres(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono-tabular text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.fuel.ratePerLitre} *
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={ratePerLitre}
                onChange={(e) => setRatePerLitre(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono-tabular text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3.5">
            <div>
              <span className="block text-[11px] font-semibold text-blue-800">
                {t.fuel.totalAmount}
              </span>
              <span className="font-mono-tabular text-lg font-extrabold text-blue-950">
                ₹{totalAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="text-right">
              <span className="block text-[11px] font-semibold text-emerald-800">
                {t.fuel.mileage}
              </span>
              <span className="font-mono-tabular text-lg font-extrabold text-emerald-800">
                {calculatedMileage > 0 ? `${calculatedMileage.toFixed(2)} km/L` : '--'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.fuel.pumpName} *
              </label>
              <input
                type="text"
                value={pumpName}
                onChange={(e) => setPumpName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.fuel.location}
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.fuel.paymentMode} *
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as FuelExpense['paymentMode'])}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              >
                {PAYMENT_MODES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.fuel.remark}
              </label>
              <input
                type="text"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <PhotoUploader
            label={t.fuel.receiptPhoto}
            value={receiptPhoto}
            onChange={setReceiptPhoto}
            lang={lang}
            extraTag={selectedVehicle?.vehicleNumber}
            onLocationDetected={(loc) => {
              if (!location.trim()) setLocation(loc);
            }}
          />

          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-blue-700 px-5 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60 min-h-[50px]"
          >
            {submitting ? '...' : t.fuel.saveBtn}
          </button>
        </form>
      </section>

      {/* Fuel History */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-900">{t.fuel.history}</h2>
          <span className="font-mono-tabular text-xs font-bold text-slate-600">
            {entries.length} {lang === 'mr' ? 'नोंदी' : 'entries'}
          </span>
        </div>

        {/* Mobile Cards */}
        <div className="mt-4 space-y-3 md:hidden">
          {entries.map((item) => (
            <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono-tabular text-xs text-slate-500">
                    {item.dateTime.replace('T', ' ')} · {item.vehicleType} · {item.fuelType}
                  </p>
                  <p className="mt-0.5 font-mono-tabular text-sm font-extrabold text-slate-900">
                    {item.vehicleNumber} · {item.driverName}
                  </p>
                  <p className="text-xs text-slate-600 font-mono-tabular">
                    {item.litres} L @ ₹{item.ratePerLitre} · KM: {item.previousKm} → {item.currentKm} ({item.mileage.toFixed(1)} km/L)
                  </p>
                  <p className="truncate text-xs text-slate-500">{item.pumpName}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono-tabular text-sm font-extrabold text-slate-900">
                    ₹{item.totalAmount.toLocaleString('en-IN')}
                  </p>
                  <span
                    className={`mt-1 inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      item.status === 'Approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : item.status === 'Rejected'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-200 pt-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setViewer({
                      title: `${item.vehicleNumber} (${item.date})`,
                      photos: [
                        { label: t.fuel.odometerPhoto, src: item.odometerPhoto },
                        { label: t.fuel.vehiclePhoto, src: item.vehiclePhoto },
                        ...(item.receiptPhoto ? [{ label: t.fuel.receiptPhoto, src: item.receiptPhoto }] : []),
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 min-h-[38px]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>{t.dashboard.viewPhoto}</span>
                </button>
                {canApprove && item.status === 'Pending' && (
                  <>
                    <button
                      type="button"
                      onClick={() => onApproveReject(item.id, 'Approved')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white min-h-[38px]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{t.dashboard.approve}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onApproveReject(item.id, 'Rejected')}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white min-h-[38px]"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>{t.dashboard.reject}</span>
                    </button>
                  </>
                )}
                {canDelete && (
                  <ConfirmDeleteButton
                    lang={lang}
                    itemLabel={`${item.date} · ${item.vehicleNumber} · ₹${item.totalAmount.toLocaleString('en-IN')}`}
                    onDelete={() => onDeleteEntry(item.id)}
                  />
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table */}
        <div className="mt-4 hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-3 py-2.5">{t.electrical.date}</th>
                <th className="px-3 py-2.5">{t.reports.vehicle}</th>
                <th className="px-3 py-2.5">KM / Mileage</th>
                <th className="px-3 py-2.5 text-right">{t.fuel.totalAmount}</th>
                <th className="px-3 py-2.5">{t.common.status}</th>
                <th className="px-3 py-2.5 text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                    {item.date}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-mono-tabular font-bold text-slate-900">
                      {item.vehicleNumber}
                    </div>
                    <div className="text-xs text-slate-500">
                      {item.driverName} · {item.litres} L {item.fuelType}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-mono-tabular text-xs text-slate-700">
                    <div>
                      {item.previousKm} → {item.currentKm}
                    </div>
                    <div className="font-bold text-emerald-700">{item.mileage.toFixed(1)} km/L</div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-tabular font-bold text-slate-900 whitespace-nowrap">
                    ₹{item.totalAmount.toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold ${
                        item.status === 'Approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : item.status === 'Rejected'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setViewer({
                            title: `${item.vehicleNumber} (${item.date})`,
                            photos: [
                              { label: t.fuel.odometerPhoto, src: item.odometerPhoto },
                              { label: t.fuel.vehiclePhoto, src: item.vehiclePhoto },
                              ...(item.receiptPhoto ? [{ label: t.fuel.receiptPhoto, src: item.receiptPhoto }] : []),
                            ],
                          })
                        }
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      {canApprove && item.status === 'Pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onApproveReject(item.id, 'Approved')}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                          >
                            {t.dashboard.approve}
                          </button>
                          <button
                            type="button"
                            onClick={() => onApproveReject(item.id, 'Rejected')}
                            className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                          >
                            {t.dashboard.reject}
                          </button>
                        </>
                      )}
                      {canDelete && (
                        <ConfirmDeleteButton
                          lang={lang}
                          itemLabel={`${item.date} · ${item.vehicleNumber} · ₹${item.totalAmount.toLocaleString('en-IN')}`}
                          onDelete={() => onDeleteEntry(item.id)}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {viewer && (
        <PhotoViewerModal
          title={viewer.title}
          photos={viewer.photos}
          onClose={() => setViewer(null)}
        />
      )}
    </div>
  );
};
