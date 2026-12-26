import React, { useMemo, useState } from 'react';
import { Check, Eye, Plus, QrCode, ScanLine, ShieldCheck, X } from 'lucide-react';
import type { Language, MaterialItem, OfficeItStock, RolePermissionSet, StaffMember } from '../types';
import { getText } from '../i18n/translations';
import { todayIsoDate } from '../data/fleetSeed';
import { PhotoUploader } from '../components/PhotoUploader';
import { PhotoViewerModal } from '../components/PhotoViewerModal';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';
import { QrScannerModal } from '../components/QrScannerModal';
import { QrLabelModal } from '../components/QrLabelModal';
import { parseQrMaterialPayload, type ParsedQrPayload } from '../utils/qrCatalog';

interface OfficeItScreenProps {
  lang: Language;
  permissions: RolePermissionSet;
  entries: OfficeItStock[];
  materials: MaterialItem[];
  staffMembers: StaffMember[];
  onAddEntry: (
    entry: Omit<OfficeItStock, 'id' | 'workspaceId' | 'createdByUid' | 'createdAt' | 'status'>
  ) => Promise<void>;
  onAddMaterial: (category: 'Office' | 'IT', name: string, defaultUnit: string) => Promise<void>;
  onApproveReject: (id: string, status: 'Approved' | 'Rejected') => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
}

const PAYMENT_MODES: OfficeItStock['paymentMode'][] = ['Cash', 'UPI', 'Bank', 'Udhar'];

export const OfficeItScreen: React.FC<OfficeItScreenProps> = ({
  lang,
  permissions,
  entries,
  materials,
  staffMembers,
  onAddEntry,
  onAddMaterial,
  onApproveReject,
  onDeleteEntry,
}) => {
  const t = getText(lang);
  const canApprove = permissions.canApproveReject;
  const canDelete = permissions.canDeleteEntries;

  const [date, setDate] = useState(todayIsoDate());
  const [category, setCategory] = useState<'Office' | 'IT'>('Office');
  const [itemName, setItemName] = useState('Paper');
  const [showAddItem, setShowAddItem] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [rate, setRate] = useState('');
  const [shopName, setShopName] = useState('');
  const [billNo, setBillNo] = useState('');
  const [paymentMode, setPaymentMode] = useState<OfficeItStock['paymentMode']>('UPI');
  const [billPhoto, setBillPhoto] = useState('');
  const [warrantyTillDate, setWarrantyTillDate] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [remark, setRemark] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{ title: string; photos: { label: string; src: string }[] } | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannedQr, setScannedQr] = useState<ParsedQrPayload | null>(null);
  const [labelModal, setLabelModal] = useState<{
    category: 'Office' | 'IT';
    name: string;
    entryId?: string;
    subtitle?: string;
  } | null>(null);

  const itemOptions = useMemo(() => {
    const officeDefaults = ['Paper', 'Pen', 'File', 'Chair', 'Cleaning', 'Tea', 'Water'];
    const itDefaults = ['Laptop', 'Mouse', 'Keyboard', 'Printer Ink', 'Hard Disk', 'Cable', 'Charger'];
    const base = category === 'Office' ? officeDefaults : itDefaults;
    const custom = materials.filter((m) => m.category === category).map((m) => m.name);
    return Array.from(new Set([...base, ...custom]));
  }, [category, materials]);

  const handleCategorySwitch = (nextCat: 'Office' | 'IT') => {
    setCategory(nextCat);
    setItemName(nextCat === 'Office' ? 'Paper' : 'Laptop');
  };

  const totalAmount = useMemo(() => {
    const q = parseFloat(quantity) || 0;
    const r = parseFloat(rate) || 0;
    return Math.round(q * r * 100) / 100;
  }, [quantity, rate]);

  const handleSaveNewItem = async () => {
    const clean = newItemName.trim();
    if (!clean) return;
    await onAddMaterial(category, clean, 'Pcs');
    setItemName(clean);
    setNewItemName('');
    setShowAddItem(false);
  };

  const allKnownItems = useMemo(() => {
    const officeDefaults = ['Paper', 'Pen', 'File', 'Chair', 'Cleaning', 'Tea', 'Water'];
    const itDefaults = ['Laptop', 'Mouse', 'Keyboard', 'Printer Ink', 'Hard Disk', 'Cable', 'Charger'];
    const customOffice = materials.filter((m) => m.category === 'Office').map((m) => m.name);
    const customIt = materials.filter((m) => m.category === 'IT').map((m) => m.name);
    return {
      Office: Array.from(new Set([...officeDefaults, ...customOffice])),
      IT: Array.from(new Set([...itDefaults, ...customIt])),
    };
  }, [materials]);

  const scanVerification = useMemo(() => {
    if (!scannedQr) return null;

    const term = (scannedQr.itemName || scannedQr.searchTerm).toLowerCase();
    const preferredCat =
      scannedQr.categoryHint === 'IT' || scannedQr.categoryHint === 'Office'
        ? scannedQr.categoryHint
        : undefined;

    let matchedCatalog: string | undefined;
    let matchedCat: 'Office' | 'IT' = preferredCat || category;

    const searchLists: ('Office' | 'IT')[] = preferredCat ? [preferredCat] : ['IT', 'Office'];
    for (const c of searchLists) {
      const exact = allKnownItems[c].find((m) => m.toLowerCase() === term);
      const partial = allKnownItems[c].find(
        (m) => m.toLowerCase().includes(term) || term.includes(m.toLowerCase())
      );
      if (exact || partial) {
        matchedCatalog = exact || partial;
        matchedCat = c;
        break;
      }
    }

    const filteredEntries = entries.filter((item) => {
      if (scannedQr.entryIdHint && item.id === scannedQr.entryIdHint) return true;
      if (scannedQr.billHint && item.billNo?.toLowerCase() === scannedQr.billHint.toLowerCase()) return true;
      if (term) {
        return (
          item.itemName.toLowerCase().includes(term) ||
          (item.shopName || '').toLowerCase().includes(term) ||
          (item.assignedTo || '').toLowerCase().includes(term) ||
          item.id.toLowerCase() === term
        );
      }
      return false;
    });

    const approvedEntries = filteredEntries.filter((e) => e.status === 'Approved');
    const pendingCount = filteredEntries.filter((e) => e.status === 'Pending').length;
    const totalApprovedQty = approvedEntries.reduce((sum, e) => sum + e.quantity, 0);
    const totalApprovedRs = approvedEntries.reduce((sum, e) => sum + e.totalAmount, 0);
    const latestEntry = filteredEntries[0] || null;
    if (latestEntry && !preferredCat) {
      matchedCat = latestEntry.category;
    }

    return {
      matchedCatalog,
      matchedCat,
      filteredEntries,
      approvedCount: approvedEntries.length,
      pendingCount,
      totalApprovedQty,
      totalApprovedRs,
      latestEntry,
      resolvedName: matchedCatalog || scannedQr.itemName || latestEntry?.itemName || scannedQr.searchTerm,
    };
  }, [scannedQr, allKnownItems, category, entries]);

  const displayedEntries = scanVerification ? scanVerification.filteredEntries : entries;

  const handleQrDetected = (raw: string) => {
    const parsed = parseQrMaterialPayload(raw);
    setScannedQr(parsed);
    setScannerOpen(false);
  };

  const handleApplyScannedToForm = async () => {
    if (!scannedQr || !scanVerification) return;
    const targetName = scanVerification.resolvedName.trim();
    setCategory(scanVerification.matchedCat);
    if (scanVerification.matchedCatalog) {
      setItemName(scanVerification.matchedCatalog);
    } else if (targetName) {
      await onAddMaterial(scanVerification.matchedCat, targetName, 'Pcs');
      setItemName(targetName);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!billPhoto) {
      setFormError(t.common.requiredPhoto);
      return;
    }
    const qtyNum = parseFloat(quantity);
    const rateNum = parseFloat(rate);
    if (!(qtyNum > 0) || !(rateNum >= 0)) {
      setFormError(lang === 'mr' ? 'योग्य संख्या व दर टाका.' : 'Enter valid quantity and rate.');
      return;
    }

    setSubmitting(true);
    try {
      await onAddEntry({
        date,
        category,
        itemName,
        quantity: qtyNum,
        rate: rateNum,
        totalAmount,
        shopName: shopName.trim(),
        billNo: billNo.trim(),
        paymentMode,
        billPhoto,
        warrantyTillDate: category === 'IT' ? warrantyTillDate : '',
        assignedTo: assignedTo.trim(),
        remark: remark.trim(),
      });
      setQuantity('1');
      setRate('');
      setShopName('');
      setBillNo('');
      setBillPhoto('');
      setWarrantyTillDate('');
      setAssignedTo('');
      setRemark('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-900">{t.officeIt.addEntry}</h2>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100 min-h-[38px]"
          >
            <ScanLine className="h-4 w-4" />
            <span>{t.qr.scanBtn}</span>
          </button>
        </div>
        <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
          {t.common.approvalLockNotice}
        </p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.officeIt.date} *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono-tabular text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.officeIt.category} *
              </label>
              <div className="flex rounded-xl bg-slate-100 p-1">
                {(['Office', 'IT'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategorySwitch(cat)}
                    className={`flex-1 rounded-lg py-2 text-xs font-bold transition-colors min-h-[38px] ${
                      category === cat
                        ? 'bg-blue-700 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700">
                {t.officeIt.itemName} *
              </label>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setLabelModal({ category, name: itemName })}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-blue-700"
                  title={t.qr.labelModalTitle}
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddItem((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t.officeIt.addNewItem}</span>
                </button>
              </div>
            </div>
            <select
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
            >
              {itemOptions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            {showAddItem && (
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder={lang === 'mr' ? 'नवीन वस्तूचे नाव' : 'New item name'}
                  className="flex-1 rounded-xl border border-blue-300 px-3 py-2 text-sm focus:outline-none min-h-[42px]"
                />
                <button
                  type="button"
                  onClick={handleSaveNewItem}
                  className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white min-h-[42px]"
                >
                  {t.reports.add}
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.officeIt.quantity} *
              </label>
              <input
                type="number"
                step="any"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono-tabular text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.officeIt.rate} *
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono-tabular text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
            <span className="text-xs font-bold text-blue-900">{t.officeIt.total}</span>
            <span className="font-mono-tabular text-xl font-extrabold text-blue-900">
              ₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.officeIt.shopName}
              </label>
              <input
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.officeIt.billNo}
              </label>
              <input
                type="text"
                value={billNo}
                onChange={(e) => setBillNo(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono-tabular text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.officeIt.paymentMode} *
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as OfficeItStock['paymentMode'])}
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
                {t.officeIt.assignedTo}
              </label>
              <input
                list="office-staff-list"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                placeholder={lang === 'mr' ? 'नाव / विभाग' : 'Staff / Desk'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
              <datalist id="office-staff-list">
                {staffMembers.map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
                <option value="Head Office" />
                <option value="Accounts Desk" />
              </datalist>
            </div>
          </div>

          {category === 'IT' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.officeIt.warranty}
              </label>
              <input
                type="date"
                value={warrantyTillDate}
                onChange={(e) => setWarrantyTillDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono-tabular text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {t.officeIt.remark}
            </label>
            <input
              type="text"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none min-h-[44px]"
            />
          </div>

          <PhotoUploader
            label={t.officeIt.billPhoto}
            required
            value={billPhoto}
            onChange={setBillPhoto}
            lang={lang}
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
            {submitting ? '...' : t.officeIt.saveBtn}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-900">{t.officeIt.history}</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100"
            >
              <ScanLine className="h-3.5 w-3.5" />
              <span>{t.qr.scanBtn}</span>
            </button>
            <span className="font-mono-tabular text-xs font-bold text-slate-600">
              {displayedEntries.length} {lang === 'mr' ? 'नोंदी' : 'entries'}
            </span>
          </div>
        </div>

        {/* Scanned QR Lookup & Verification Card */}
        {scannedQr && scanVerification && (
          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 p-4 space-y-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-blue-700 px-2 py-0.5 text-[11px] font-bold text-white">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {t.qr.matchedSummary}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      scanVerification.matchedCatalog || (scannedQr.entryIdHint && scanVerification.latestEntry)
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {scannedQr.entryIdHint && scanVerification.latestEntry
                      ? t.qr.matchedEntry
                      : scanVerification.matchedCatalog
                      ? t.qr.verifiedInCatalog
                      : t.qr.unlistedItem}
                  </span>
                  <span className="rounded-md bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                    {scanVerification.matchedCat}
                  </span>
                </div>
                <p className="mt-1.5 text-base font-extrabold text-slate-900">
                  {scanVerification.resolvedName}
                </p>
                <p className="font-mono-tabular text-[11px] text-slate-500 break-all">
                  QR: {scannedQr.raw}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleApplyScannedToForm()}
                  className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 min-h-[36px]"
                >
                  {scanVerification.matchedCatalog ? t.qr.selectInForm : t.qr.addToCatalogBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setScannedQr(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[36px]"
                >
                  {t.qr.clearScan}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-blue-200/70 pt-2.5 text-xs sm:grid-cols-4">
              <div>
                <span className="text-slate-500 block">{lang === 'mr' ? 'मंजूर स्टॉक' : 'Approved'}</span>
                <span className="font-mono-tabular font-extrabold text-slate-900">
                  {scanVerification.approvedCount} (x{scanVerification.totalApprovedQty})
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">{lang === 'mr' ? 'एकूण खर्च' : 'Approved Spend'}</span>
                <span className="font-mono-tabular font-extrabold text-emerald-800">
                  ₹{Math.round(scanVerification.totalApprovedRs).toLocaleString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">{t.officeIt.assignedTo}</span>
                <span className="font-bold text-slate-800 truncate block">
                  {scanVerification.latestEntry?.assignedTo || '-'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">{t.common.pending} / Warranty</span>
                <span className="font-mono-tabular font-bold text-amber-800">
                  {scanVerification.pendingCount}
                  {scanVerification.latestEntry?.warrantyTillDate
                    ? ` · ${scanVerification.latestEntry.warrantyTillDate}`
                    : ''}
                </span>
              </div>
            </div>
          </div>
        )}

        {displayedEntries.length === 0 && scannedQr && (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
            {t.qr.noMatchedHistory}
          </div>
        )}

        {/* Mobile Cards */}
        <div className="mt-4 space-y-3 md:hidden">
          {displayedEntries.map((item) => (
            <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono-tabular text-xs text-slate-500">
                    {item.date} · {item.category} · {item.paymentMode}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {item.itemName} (x{item.quantity} @ ₹{item.rate})
                  </p>
                  <p className="truncate text-xs text-slate-600">
                    {item.shopName || '-'} {item.assignedTo ? `· ${item.assignedTo}` : ''}
                  </p>
                  {item.warrantyTillDate && (
                    <p className="mt-0.5 font-mono-tabular text-[11px] font-semibold text-blue-700">
                      Warranty: {item.warrantyTillDate}
                    </p>
                  )}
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
                {item.billPhoto && (
                  <button
                    type="button"
                    onClick={() =>
                      setViewer({
                        title: `${item.itemName} (${item.category})`,
                        photos: [{ label: t.officeIt.billPhoto, src: item.billPhoto }],
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 min-h-[38px]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{t.dashboard.viewPhoto}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setLabelModal({
                      category: item.category,
                      name: item.itemName,
                      entryId: item.id,
                      subtitle: `${item.date}${item.assignedTo ? ` · ${item.assignedTo}` : ''}`,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 min-h-[38px]"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>QR</span>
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
                    itemLabel={`${item.date} · ${item.itemName} (${item.category}) · ₹${item.totalAmount.toLocaleString('en-IN')}`}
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
                <th className="px-3 py-2.5">{t.officeIt.date}</th>
                <th className="px-3 py-2.5">{t.officeIt.category} / {t.officeIt.itemName}</th>
                <th className="px-3 py-2.5">{t.officeIt.assignedTo} / Warranty</th>
                <th className="px-3 py-2.5 text-right">{t.officeIt.total}</th>
                <th className="px-3 py-2.5">{t.common.status}</th>
                <th className="px-3 py-2.5 text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedEntries.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                    {item.date}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-slate-900">
                      {item.itemName} · x{item.quantity}
                    </div>
                    <div className="text-xs text-slate-500">
                      {item.category} · {item.shopName || '-'}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-700">
                    <div>{item.assignedTo || '-'}</div>
                    {item.warrantyTillDate && (
                      <div className="font-mono-tabular text-blue-700">
                        Exp: {item.warrantyTillDate}
                      </div>
                    )}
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
                      {item.billPhoto && (
                        <button
                          type="button"
                          onClick={() =>
                            setViewer({
                              title: `${item.itemName} (${item.category})`,
                              photos: [{ label: t.officeIt.billPhoto, src: item.billPhoto }],
                            })
                          }
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setLabelModal({
                            category: item.category,
                            name: item.itemName,
                            entryId: item.id,
                            subtitle: `${item.date}${item.assignedTo ? ` · ${item.assignedTo}` : ''}`,
                          })
                        }
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        title={t.qr.labelModalTitle}
                      >
                        <QrCode className="h-3.5 w-3.5" />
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
                          itemLabel={`${item.date} · ${item.itemName} (${item.category}) · ₹${item.totalAmount.toLocaleString('en-IN')}`}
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

      {scannerOpen && (
        <QrScannerModal
          lang={lang}
          title={`${t.qr.scannerTitle} (${t.shortNav.office_it})`}
          onDetected={handleQrDetected}
          onClose={() => setScannerOpen(false)}
        />
      )}

      {labelModal && (
        <QrLabelModal
          lang={lang}
          category={labelModal.category}
          itemName={labelModal.name}
          entryId={labelModal.entryId}
          subtitle={labelModal.subtitle}
          onClose={() => setLabelModal(null)}
        />
      )}
    </div>
  );
};
