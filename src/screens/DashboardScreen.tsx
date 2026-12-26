import React, { useMemo, useState } from 'react';
import { Check, Clock, Eye, Fuel, Package, X } from 'lucide-react';
import type {
  ElectricalPurchase,
  ExpenseStatus,
  FuelExpense,
  Language,
  MaterialItem,
  OfficeItStock,
  RolePermissionSet,
  TabId,
  Vehicle,
  VehicleDailyStatus,
} from '../types';
import { getText } from '../i18n/translations';
import { todayIsoDate } from '../data/fleetSeed';
import { CategoryPieChart, VehicleFuelBarChart } from '../components/Charts';
import { PhotoViewerModal } from '../components/PhotoViewerModal';
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton';

interface DashboardScreenProps {
  lang: Language;
  permissions: RolePermissionSet;
  electrical: ElectricalPurchase[];
  fuel: FuelExpense[];
  officeIt: OfficeItStock[];
  materials: MaterialItem[];
  vehicles: Vehicle[];
  dailyStatuses: VehicleDailyStatus[];
  onApproveReject: (
    collectionName: 'electrical_purchase' | 'fuel_expenses' | 'office_it_stock',
    id: string,
    status: 'Approved' | 'Rejected'
  ) => Promise<void>;
  onDeleteEntry: (
    collectionName: 'electrical_purchase' | 'fuel_expenses' | 'office_it_stock',
    id: string
  ) => Promise<void>;
  onNavigate: (tab: TabId) => void;
}

interface UnifiedEntry {
  id: string;
  collectionName: 'electrical_purchase' | 'fuel_expenses' | 'office_it_stock';
  date: string;
  sortKey: string;
  categoryLabel: string;
  title: string;
  subtitle: string;
  staff: string;
  amount: number;
  status: ExpenseStatus;
  photos: { label: string; src: string }[];
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  lang,
  permissions,
  electrical,
  fuel,
  officeIt,
  materials,
  vehicles,
  dailyStatuses,
  onApproveReject,
  onDeleteEntry,
  onNavigate,
}) => {
  const t = getText(lang);
  const today = todayIsoDate();
  const currentMonth = today.slice(0, 7);
  const canApprove = permissions.canApproveReject;
  const canDelete = permissions.canDeleteEntries;

  const [viewer, setViewer] = useState<{ title: string; photos: { label: string; src: string }[] } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const approvedElec = electrical.filter((e) => e.status === 'Approved');
    const approvedFuel = fuel.filter((f) => f.status === 'Approved');
    const approvedOffIt = officeIt.filter((o) => o.status === 'Approved');

    const approvedAll = [
      ...approvedElec.map((e) => ({ date: e.date, amount: e.totalAmount })),
      ...approvedFuel.map((f) => ({ date: f.date, amount: f.totalAmount })),
      ...approvedOffIt.map((o) => ({ date: o.date, amount: o.totalAmount })),
    ];

    const pendingItems = [
      ...electrical.filter((e) => e.status === 'Pending'),
      ...fuel.filter((f) => f.status === 'Pending'),
      ...officeIt.filter((o) => o.status === 'Pending'),
    ];

    const todayTotal = approvedAll
      .filter((x) => x.date === today)
      .reduce((s, x) => s + x.amount, 0);
    const monthTotal = approvedAll
      .filter((x) => x.date.startsWith(currentMonth))
      .reduce((s, x) => s + x.amount, 0);
    const pendingAmount = pendingItems.reduce((s, x) => s + x.totalAmount, 0);

    const todayVehicles = dailyStatuses.filter((v) => v.date === today);
    const activeVehicles = todayVehicles.filter((v) => v.status === 'Chalu').length;
    const stoppedVehicles = todayVehicles.filter((v) => v.status === 'Thamblele').length;
    const noInfoVehicles = todayVehicles.filter((v) => v.status === 'Mahiti Nahi').length;

    const elecTotal = approvedElec.reduce((s, e) => s + e.totalAmount, 0);
    const fuelTotal = approvedFuel.reduce((s, f) => s + f.totalAmount, 0);
    const offItTotal = approvedOffIt.reduce((s, o) => s + o.totalAmount, 0);

    const monthlyFleetEntries = approvedFuel.filter((f) => f.date.startsWith(currentMonth));
    const monthlyFleetExpenses = monthlyFleetEntries.reduce((s, f) => s + f.totalAmount, 0);
    const monthlyFleetLitres = monthlyFleetEntries.reduce((s, f) => s + f.litres, 0);

    const approvedInventoryUnits =
      approvedElec.reduce((s, e) => s + e.quantity, 0) +
      approvedOffIt.reduce((s, o) => s + o.quantity, 0);
    const uniqueCatalogCount = materials.length;
    const totalInventoryEntries = approvedElec.length + approvedOffIt.length;

    const pendingElecCount = electrical.filter((e) => e.status === 'Pending').length;
    const pendingFuelCount = fuel.filter((f) => f.status === 'Pending').length;
    const pendingOffItCount = officeIt.filter((o) => o.status === 'Pending').length;

    const fuelByVehicleMap = new Map<string, { amount: number; litres: number }>();
    for (const f of approvedFuel) {
      const prev = fuelByVehicleMap.get(f.vehicleNumber) || { amount: 0, litres: 0 };
      fuelByVehicleMap.set(f.vehicleNumber, {
        amount: prev.amount + f.totalAmount,
        litres: prev.litres + f.litres,
      });
    }
    const fuelBars = Array.from(fuelByVehicleMap.entries())
      .map(([vehicleNumber, stats]) => ({ vehicleNumber, ...stats }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 7);

    return {
      todayTotal,
      monthTotal,
      monthCount: approvedAll.filter((x) => x.date.startsWith(currentMonth)).length,
      pendingCount: pendingItems.length,
      pendingAmount,
      pendingElecCount,
      pendingFuelCount,
      pendingOffItCount,
      monthlyFleetExpenses,
      monthlyFleetLitres,
      monthlyFleetCount: monthlyFleetEntries.length,
      uniqueCatalogCount,
      approvedInventoryUnits,
      totalInventoryEntries,
      activeVehicles,
      stoppedVehicles,
      noInfoVehicles,
      elecTotal,
      fuelTotal,
      offItTotal,
      fuelBars,
    };
  }, [electrical, fuel, officeIt, materials, dailyStatuses, today, currentMonth]);

  const { pendingEntries, recentEntries } = useMemo(() => {
    const items: UnifiedEntry[] = [
      ...electrical.map((e) => ({
        id: e.id,
        collectionName: 'electrical_purchase' as const,
        date: e.date,
        sortKey: `${e.date}_2`,
        categoryLabel: lang === 'mr' ? 'इलेक्ट्रिकल' : 'Electrical',
        title: `${e.materialName} (${e.quantity} ${e.unit})`,
        subtitle: e.supplierName,
        staff: e.staffName,
        amount: e.totalAmount,
        status: e.status,
        photos: e.billPhoto ? [{ label: t.electrical.billPhoto, src: e.billPhoto }] : [],
      })),
      ...fuel.map((f) => ({
        id: f.id,
        collectionName: 'fuel_expenses' as const,
        date: f.date,
        sortKey: f.dateTime || `${f.date}_3`,
        categoryLabel: f.fuelType,
        title: `${f.vehicleNumber} · ${f.litres} L`,
        subtitle: `${f.pumpName} · ${Number(f.mileage || 0).toFixed(1)} km/L`,
        staff: f.driverName,
        amount: f.totalAmount,
        status: f.status,
        photos: [
          ...(f.odometerPhoto ? [{ label: t.fuel.odometerPhoto, src: f.odometerPhoto }] : []),
          ...(f.vehiclePhoto ? [{ label: t.fuel.vehiclePhoto, src: f.vehiclePhoto }] : []),
          ...(f.receiptPhoto ? [{ label: t.fuel.receiptPhoto, src: f.receiptPhoto }] : []),
        ],
      })),
      ...officeIt.map((o) => ({
        id: o.id,
        collectionName: 'office_it_stock' as const,
        date: o.date,
        sortKey: `${o.date}_1`,
        categoryLabel: o.category,
        title: `${o.itemName} (x${o.quantity})`,
        subtitle: o.shopName || o.assignedTo || '-',
        staff: o.assignedTo || '-',
        amount: o.totalAmount,
        status: o.status,
        photos: o.billPhoto ? [{ label: t.officeIt.billPhoto, src: o.billPhoto }] : [],
      })),
    ];

    const sorted = items.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
    return {
      pendingEntries: sorted.filter((x) => x.status === 'Pending'),
      recentEntries: sorted.filter((x) => x.status === 'Approved').slice(0, 10),
    };
  }, [electrical, fuel, officeIt, lang, t]);

  const handleDecision = async (
    col: 'electrical_purchase' | 'fuel_expenses' | 'office_it_stock',
    id: string,
    status: 'Approved' | 'Rejected'
  ) => {
    setBusyId(id);
    try {
      await onApproveReject(col, id, status);
    } finally {
      setBusyId(null);
    }
  };

  const statusBadge = (status: ExpenseStatus) => {
    if (status === 'Approved') {
      return (
        <span className="inline-flex items-center rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800 whitespace-nowrap">
          {t.common.approved}
        </span>
      );
    }
    if (status === 'Rejected') {
      return (
        <span className="inline-flex items-center rounded-md bg-red-100 px-2 py-0.5 text-xs font-bold text-red-800 whitespace-nowrap">
          {t.common.rejected}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800 whitespace-nowrap">
        {t.common.pending}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Executive Summary Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-amber-900">
              {t.dashboard.totalPendingApprovals}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-tabular text-3xl font-extrabold text-amber-800">
              {metrics.pendingCount}
            </span>
            <span className="font-mono-tabular text-xs font-bold text-slate-600">
              ₹{Math.round(metrics.pendingAmount).toLocaleString('en-IN')}
            </span>
          </div>
          <p className="mt-1.5 font-mono-tabular text-[11px] font-medium text-slate-600">
            {lang === 'mr'
              ? `इले. ${metrics.pendingElecCount} · इंधन ${metrics.pendingFuelCount} · ऑफिस/IT ${metrics.pendingOffItCount}`
              : `Elec ${metrics.pendingElecCount} · Fuel ${metrics.pendingFuelCount} · Office/IT ${metrics.pendingOffItCount}`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('fuel')}
          className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4 text-left shadow-xs transition-colors hover:border-emerald-300"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-emerald-900">
              {t.dashboard.monthlyFleetExpenses}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
              <Fuel className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-tabular text-3xl font-extrabold text-emerald-800">
              ₹{Math.round(metrics.monthlyFleetExpenses).toLocaleString('en-IN')}
            </span>
            <span className="font-mono-tabular text-xs font-bold text-slate-600">
              {metrics.monthlyFleetLitres.toFixed(1)} L
            </span>
          </div>
          <p className="mt-1.5 font-mono-tabular text-[11px] font-medium text-slate-600">
            {lang === 'mr'
              ? `${metrics.monthlyFleetCount} मंजूर नोंदी · ${vehicles.length} वाहने (${currentMonth})`
              : `${metrics.monthlyFleetCount} approved · ${vehicles.length} fleet (${currentMonth})`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('office_it')}
          className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-4 text-left shadow-xs transition-colors hover:border-blue-300"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-blue-900">
              {t.dashboard.totalInventoryItems}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-800">
              <Package className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-tabular text-3xl font-extrabold text-blue-900">
              {metrics.uniqueCatalogCount}
            </span>
            <span className="font-mono-tabular text-xs font-bold text-slate-600">
              {lang === 'mr'
                ? `(${metrics.approvedInventoryUnits} स्टॉक नग)`
                : `(${metrics.approvedInventoryUnits} stocked qty)`}
            </span>
          </div>
          <p className="mt-1.5 font-mono-tabular text-[11px] font-medium text-slate-600">
            {lang === 'mr'
              ? `${metrics.totalInventoryEntries} मंजूर इलेक्ट्रिकल व ऑफिस/IT नोंदी`
              : `${metrics.totalInventoryEntries} approved Electrical & Office/IT entries`}
          </p>
        </button>
      </div>

      {/* Quick Action Strip for Staff / Mobile */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => onNavigate('electrical')}
          className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-3 text-left transition-colors hover:bg-blue-100 min-h-[56px]"
        >
          <span className="block text-xs font-bold text-blue-900">
            + {t.shortNav.electrical}
          </span>
          <span className="mt-0.5 block text-[11px] text-blue-700 truncate">
            {lang === 'mr' ? 'मटेरियल बिल नोंद' : 'Log Material Bill'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('fuel')}
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-left transition-colors hover:bg-emerald-100 min-h-[56px]"
        >
          <span className="block text-xs font-bold text-emerald-900">
            + {t.shortNav.fuel}
          </span>
          <span className="mt-0.5 block text-[11px] text-emerald-700 truncate">
            {lang === 'mr' ? 'ओडोमीटर + इंधन' : 'Odometer + Fuel'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('office_it')}
          className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-left transition-colors hover:bg-slate-100 min-h-[56px]"
        >
          <span className="block text-xs font-bold text-slate-900">
            + {t.shortNav.office_it}
          </span>
          <span className="mt-0.5 block text-[11px] text-slate-600 truncate">
            {lang === 'mr' ? 'स्टॉक व वॉरंटी' : 'Stock & Warranty'}
          </span>
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{t.dashboard.todayExpense}</p>
          <p className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900">
            ₹{Math.round(metrics.todayTotal).toLocaleString('en-IN')}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono-tabular">{today}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{t.dashboard.monthlyTotal}</p>
          <p className="mt-2 font-mono-tabular text-2xl font-extrabold text-blue-800">
            ₹{Math.round(metrics.monthTotal).toLocaleString('en-IN')}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono-tabular">
            {metrics.monthCount} {lang === 'mr' ? 'नोंदी' : 'entries'} · {currentMonth}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('vahan_ahwal')}
          className="rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-blue-300"
        >
          <p className="text-xs font-medium text-slate-500">{t.dashboard.activeStopped}</p>
          <div className="mt-2 flex items-baseline gap-2.5 font-mono-tabular">
            <span className="text-2xl font-extrabold text-emerald-700">
              {metrics.activeVehicles}
            </span>
            <span className="text-xs font-semibold text-emerald-700">
              {t.dashboard.running}
            </span>
            <span className="text-slate-300">/</span>
            <span className="text-2xl font-extrabold text-red-600">
              {metrics.stoppedVehicles}
            </span>
            <span className="text-xs font-semibold text-red-600">
              {t.dashboard.stopped}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-amber-700 font-medium">
            {metrics.noInfoVehicles} {t.dashboard.noInfo}
          </p>
        </button>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{t.dashboard.pendingApproval}</p>
          <p className="mt-2 font-mono-tabular text-2xl font-extrabold text-amber-700">
            {metrics.pendingCount}
          </p>
          <p className="mt-1.5 font-mono-tabular text-xs font-semibold text-slate-600">
            ₹{Math.round(metrics.pendingAmount).toLocaleString('en-IN')} {t.common.pending}
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">{t.dashboard.categoryChart}</h2>
          <div className="mt-4">
            <CategoryPieChart
              emptyLabel={t.dashboard.noEntries}
              slices={[
                {
                  label: t.shortNav.electrical,
                  value: metrics.elecTotal,
                  color: '#1d4ed8',
                },
                {
                  label: t.shortNav.fuel,
                  value: metrics.fuelTotal,
                  color: '#16a34a',
                },
                {
                  label: t.shortNav.office_it,
                  value: metrics.offItTotal,
                  color: '#d97706',
                },
              ]}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">{t.dashboard.vehicleFuelChart}</h2>
          <div className="mt-4">
            <VehicleFuelBarChart bars={metrics.fuelBars} emptyLabel={t.dashboard.noEntries} />
          </div>
        </div>
      </div>

      {/* Pending Admin/Manager Approval Queue */}
      {canApprove && pendingEntries.length > 0 && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50/70 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-amber-950">
                {t.dashboard.pendingQueueTitle} ({pendingEntries.length})
              </h2>
              <p className="mt-0.5 text-xs text-amber-900">{t.dashboard.pendingQueueDesc}</p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {pendingEntries.map((item) => (
              <div
                key={`pending-${item.collectionName}-${item.id}`}
                className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-mono-tabular text-xs text-slate-500">
                    {item.date} · {item.categoryLabel} · {item.staff}
                  </p>
                  <p className="mt-0.5 truncate text-sm font-bold text-slate-900">
                    {item.title} — ₹{item.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  </p>
                  <p className="truncate text-xs text-slate-600">{item.subtitle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {item.photos.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setViewer({ title: item.title, photos: item.photos })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 min-h-[38px]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{t.dashboard.viewPhoto}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleDecision(item.collectionName, item.id, 'Approved')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 min-h-[38px]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{t.dashboard.approve}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleDecision(item.collectionName, item.id, 'Rejected')}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 min-h-[38px]"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>{t.dashboard.reject}</span>
                  </button>
                  {canDelete && (
                    <ConfirmDeleteButton
                      lang={lang}
                      itemLabel={`${item.date} · ${item.title} · ₹${item.amount.toLocaleString('en-IN')}`}
                      onDelete={() => onDeleteEntry(item.collectionName, item.id)}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent 10 Approved Entries */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">{t.dashboard.recentEntries}</h2>

        {recentEntries.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">{t.dashboard.noEntries}</p>
        ) : (
          <>
            {/* Mobile Card View */}
            <div className="mt-4 space-y-3 md:hidden">
              {recentEntries.map((item) => (
                <div
                  key={`${item.collectionName}-${item.id}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 font-mono-tabular">
                        {item.date} · {item.categoryLabel} · {item.staff}
                      </p>
                      <p className="mt-0.5 truncate text-sm font-bold text-slate-900">
                        {item.title}
                      </p>
                      <p className="truncate text-xs text-slate-600">{item.subtitle}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono-tabular text-sm font-extrabold text-slate-900">
                        ₹{item.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                      </p>
                      <div className="mt-1">{statusBadge(item.status)}</div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-2.5">
                    {item.photos.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setViewer({ title: item.title, photos: item.photos })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 min-h-[38px]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{t.dashboard.viewPhoto}</span>
                      </button>
                    )}
                    {canApprove && item.status === 'Pending' && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleDecision(item.collectionName, item.id, 'Approved')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 min-h-[38px]"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{t.dashboard.approve}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleDecision(item.collectionName, item.id, 'Rejected')}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 min-h-[38px]"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>{t.dashboard.reject}</span>
                        </button>
                      </>
                    )}
                    {canDelete && (
                      <ConfirmDeleteButton
                        lang={lang}
                        itemLabel={`${item.date} · ${item.title} · ₹${item.amount.toLocaleString('en-IN')}`}
                        onDelete={() => onDeleteEntry(item.collectionName, item.id)}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table View */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-3 py-2.5">{t.electrical.date}</th>
                    <th className="px-3 py-2.5">{t.reports.category}</th>
                    <th className="px-3 py-2.5">{lang === 'mr' ? 'तपशील' : 'Details'}</th>
                    <th className="px-3 py-2.5">{t.reports.staff}</th>
                    <th className="px-3 py-2.5 text-right">{lang === 'mr' ? 'रक्कम' : 'Amount'}</th>
                    <th className="px-3 py-2.5">{t.common.status}</th>
                    <th className="px-3 py-2.5 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentEntries.map((item) => (
                    <tr key={`${item.collectionName}-${item.id}`} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                        {item.date}
                      </td>
                      <td className="px-3 py-2.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
                        {item.categoryLabel}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{item.title}</div>
                        <div className="text-xs text-slate-500">{item.subtitle}</div>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-700">{item.staff}</td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular font-bold text-slate-900 whitespace-nowrap">
                        ₹{item.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                      </td>
                      <td className="px-3 py-2.5">{statusBadge(item.status)}</td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {item.photos.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setViewer({ title: item.title, photos: item.photos })}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>{t.dashboard.viewPhoto}</span>
                            </button>
                          )}
                          {canApprove && item.status === 'Pending' && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === item.id}
                                onClick={() => handleDecision(item.collectionName, item.id, 'Approved')}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                              >
                                {t.dashboard.approve}
                              </button>
                              <button
                                type="button"
                                disabled={busyId === item.id}
                                onClick={() => handleDecision(item.collectionName, item.id, 'Rejected')}
                                className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                              >
                                {t.dashboard.reject}
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <ConfirmDeleteButton
                              lang={lang}
                              itemLabel={`${item.date} · ${item.title} · ₹${item.amount.toLocaleString('en-IN')}`}
                              onDelete={() => onDeleteEntry(item.collectionName, item.id)}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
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
