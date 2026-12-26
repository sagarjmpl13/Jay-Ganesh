import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  FileDown,
  FileSpreadsheet,
  Lock,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  DEFAULT_ROLE_PERMISSIONS,
  type ElectricalPurchase,
  type FuelExpense,
  type Language,
  type MaterialItem,
  type OfficeItStock,
  type RolePermissionSet,
  type StaffMember,
  type UserProfile,
  type UserRole,
  type Vehicle,
  type VehicleDailyStatus,
  type VehicleType,
  type WorkspaceRolePermissions,
} from '../types';
import { getText } from '../i18n/translations';
import {
  downloadMonthlyExpensePdf,
  downloadSettingsPdf,
  downloadUserGuidePdf,
  exportExpensesToExcel,
} from '../utils/exportReports';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface ReportsSettingsScreenProps {
  lang: Language;
  role: UserRole;
  permissions: RolePermissionSet;
  rolePermissions: WorkspaceRolePermissions;
  vehicles: Vehicle[];
  staffMembers: StaffMember[];
  materials: MaterialItem[];
  usersList: UserProfile[];
  electrical: ElectricalPurchase[];
  fuel: FuelExpense[];
  officeIt: OfficeItStock[];
  dailyStatuses: VehicleDailyStatus[];
  onAddVehicle: (v: {
    vehicleNumber: string;
    type: VehicleType;
    model: string;
    driver: string;
    lastKm: number;
  }) => Promise<void>;
  onDeleteVehicle: (id: string) => Promise<void>;
  onAddStaff: (s: { name: string; roleTitle: StaffMember['roleTitle']; assignedVehicle: string }) => Promise<void>;
  onAddMaterial: (category: 'Electrical' | 'Office' | 'IT', name: string, defaultUnit: string) => Promise<void>;
  onUpdateUserRole: (uid: string, nextRole: UserRole) => Promise<void>;
  onToggleUserApproval: (uid: string, approved: boolean) => Promise<void>;
  onUpdateRolePermissions: (next: WorkspaceRolePermissions) => Promise<void>;
  onClearSampleExpenses: () => Promise<void>;
  onClearAllExpenses: () => Promise<void>;
}

export const ReportsSettingsScreen: React.FC<ReportsSettingsScreenProps> = ({
  lang,
  role,
  permissions,
  rolePermissions,
  vehicles,
  staffMembers,
  materials,
  usersList,
  electrical,
  fuel,
  officeIt,
  dailyStatuses,
  onAddVehicle,
  onDeleteVehicle,
  onAddStaff,
  onAddMaterial,
  onUpdateUserRole,
  onToggleUserApproval,
  onUpdateRolePermissions,
  onClearSampleExpenses,
  onClearAllExpenses,
}) => {
  const t = getText(lang);
  const canManageCatalog = permissions.canManageCatalog;
  const isAdmin = role === 'admin';

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Electrical' | 'Fuel' | 'OfficeIT'>('All');
  const [vehicleFilter, setVehicleFilter] = useState('All');
  const [staffFilter, setStaffFilter] = useState('All');

  // Settings form states
  const [vehNo, setVehNo] = useState('');
  const [vehType, setVehType] = useState<VehicleType>('Bike');
  const [vehModel, setVehModel] = useState('');
  const [vehDriver, setVehDriver] = useState('');
  const [vehKm, setVehKm] = useState('0');

  const [staffName, setStaffName] = useState('');
  const [staffRoleTitle, setStaffRoleTitle] = useState<StaffMember['roleTitle']>('Driver');
  const [staffVehicle, setStaffVehicle] = useState('');

  const [matCat, setMatCat] = useState<'Electrical' | 'Office' | 'IT'>('Electrical');
  const [matName, setMatName] = useState('');
  const [matUnit, setMatUnit] = useState('Pcs');

  const [confirmClearSample, setConfirmClearSample] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingData, setClearingData] = useState(false);
  const [generatingSettingsPdf, setGeneratingSettingsPdf] = useState(false);
  const [savingPerms, setSavingPerms] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [userActionError, setUserActionError] = useState<string | null>(null);

  const pendingUsers = useMemo(
    () => usersList.filter((u) => u.role !== 'admin' && u.approved !== true),
    [usersList]
  );

  const handleUserApprovalClick = async (uid: string, nextApproved: boolean) => {
    setBusyUid(uid);
    setUserActionError(null);
    try {
      await onToggleUserApproval(uid, nextApproved);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update user approval.';
      setUserActionError(msg);
    } finally {
      setBusyUid(null);
    }
  };

  const handleUserRoleSelect = async (uid: string, nextRole: UserRole) => {
    setBusyUid(uid);
    setUserActionError(null);
    try {
      await onUpdateUserRole(uid, nextRole);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update user role.';
      setUserActionError(msg);
    } finally {
      setBusyUid(null);
    }
  };

  const permissionRows: { key: keyof RolePermissionSet; label: string }[] = [
    { key: 'canViewAllEntries', label: t.reports.permViewAll },
    { key: 'canApproveReject', label: t.reports.permApproveReject },
    { key: 'canDeleteEntries', label: t.reports.permDelete },
    { key: 'canAccessReports', label: t.reports.permReports },
    { key: 'canManageCatalog', label: t.reports.permManageCatalog },
    { key: 'canUpdateVahanAhwal', label: t.reports.permVahanAhwal },
  ];

  const handleTogglePermission = async (targetRole: 'manager' | 'staff', key: keyof RolePermissionSet) => {
    if (!isAdmin || savingPerms) return;
    setSavingPerms(true);
    try {
      const next: WorkspaceRolePermissions = {
        ...rolePermissions,
        manager: { ...rolePermissions.manager },
        staff: { ...rolePermissions.staff },
      };
      next[targetRole][key] = !next[targetRole][key];
      await onUpdateRolePermissions(next);
    } finally {
      setSavingPerms(false);
    }
  };

  const handleResetPermissions = async () => {
    if (!isAdmin || savingPerms) return;
    setSavingPerms(true);
    try {
      await onUpdateRolePermissions(DEFAULT_ROLE_PERMISSIONS);
    } finally {
      setSavingPerms(false);
    }
  };

  const handleDownloadSettingsPdf = async () => {
    setGeneratingSettingsPdf(true);
    try {
      await downloadSettingsPdf(vehicles, staffMembers, materials, usersList, isAdmin);
    } finally {
      setGeneratingSettingsPdf(false);
    }
  };

  const sampleExpenseCount = useMemo(
    () =>
      electrical.filter((e) => e.id.includes('_sample_')).length +
      fuel.filter((f) => f.id.includes('_sample_')).length +
      officeIt.filter((o) => o.id.includes('_sample_')).length,
    [electrical, fuel, officeIt]
  );

  const totalExpenseCount = electrical.length + fuel.length + officeIt.length;

  const pendingApprovalCount = useMemo(
    () =>
      electrical.filter((e) => e.status === 'Pending').length +
      fuel.filter((f) => f.status === 'Pending').length +
      officeIt.filter((o) => o.status === 'Pending').length,
    [electrical, fuel, officeIt]
  );

  const filtered = useMemo(() => {
    const inRange = (d: string) => {
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    };

    const elec =
      categoryFilter === 'All' || categoryFilter === 'Electrical'
        ? electrical.filter((e) => {
            if (e.status !== 'Approved') return false;
            if (!inRange(e.date)) return false;
            if (staffFilter !== 'All' && e.staffName !== staffFilter) return false;
            return true;
          })
        : [];

    const fl =
      categoryFilter === 'All' || categoryFilter === 'Fuel'
        ? fuel.filter((f) => {
            if (f.status !== 'Approved') return false;
            if (!inRange(f.date)) return false;
            if (vehicleFilter !== 'All' && f.vehicleNumber !== vehicleFilter) return false;
            if (staffFilter !== 'All' && f.driverName !== staffFilter) return false;
            return true;
          })
        : [];

    const off =
      categoryFilter === 'All' || categoryFilter === 'OfficeIT'
        ? officeIt.filter((o) => {
            if (o.status !== 'Approved') return false;
            if (!inRange(o.date)) return false;
            if (staffFilter !== 'All' && o.assignedTo !== staffFilter) return false;
            return true;
          })
        : [];

    return { elec, fl, off };
  }, [electrical, fuel, officeIt, fromDate, toDate, categoryFilter, vehicleFilter, staffFilter]);

  // Auto Report 1: Vehicle-Wise Petrol + KM + Mileage
  const vehicleWiseReport = useMemo(() => {
    const map = new Map<
      string,
      { vehicleNumber: string; litres: number; totalRs: number; kmDriven: number; entries: number }
    >();
    for (const f of filtered.fl) {
      const prev = map.get(f.vehicleNumber) || {
        vehicleNumber: f.vehicleNumber,
        litres: 0,
        totalRs: 0,
        kmDriven: 0,
        entries: 0,
      };
      prev.litres += f.litres;
      prev.totalRs += f.totalAmount;
      prev.kmDriven += Math.max(0, f.currentKm - f.previousKm);
      prev.entries += 1;
      map.set(f.vehicleNumber, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.totalRs - a.totalRs);
  }, [filtered.fl]);

  // Auto Report 2: Supplier-Wise Electrical
  const supplierWiseReport = useMemo(() => {
    const map = new Map<string, { supplier: string; bills: number; totalRs: number; udharRs: number }>();
    for (const e of filtered.elec) {
      const prev = map.get(e.supplierName) || {
        supplier: e.supplierName,
        bills: 0,
        totalRs: 0,
        udharRs: 0,
      };
      prev.bills += 1;
      prev.totalRs += e.totalAmount;
      if (e.paymentMode === 'Udhar') prev.udharRs += e.totalAmount;
      map.set(e.supplierName, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.totalRs - a.totalRs);
  }, [filtered.elec]);

  // Auto Report 3: Staff-Wise Kharcha
  const staffWiseReport = useMemo(() => {
    const map = new Map<string, { staff: string; electrical: number; fuel: number; officeIt: number }>();
    const ensure = (name: string) => {
      const key = name || 'Unassigned';
      if (!map.has(key)) {
        map.set(key, { staff: key, electrical: 0, fuel: 0, officeIt: 0 });
      }
      return map.get(key)!;
    };
    for (const e of filtered.elec) ensure(e.staffName).electrical += e.totalAmount;
    for (const f of filtered.fl) ensure(f.driverName).fuel += f.totalAmount;
    for (const o of filtered.off) ensure(o.assignedTo || 'Office').officeIt += o.totalAmount;
    return Array.from(map.values()).sort(
      (a, b) => b.electrical + b.fuel + b.officeIt - (a.electrical + a.fuel + a.officeIt)
    );
  }, [filtered]);

  const handleCreateVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = vehNo.trim().toUpperCase().replace(/\s+/g, '');
    if (clean.length < 4) return;
    await onAddVehicle({
      vehicleNumber: clean,
      type: vehType,
      model: vehModel.trim() || vehType,
      driver: vehDriver.trim(),
      lastKm: parseFloat(vehKm) || 0,
    });
    setVehNo('');
    setVehModel('');
    setVehDriver('');
    setVehKm('0');
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim()) return;
    await onAddStaff({
      name: staffName.trim(),
      roleTitle: staffRoleTitle,
      assignedVehicle: staffVehicle,
    });
    setStaffName('');
    setStaffVehicle('');
  };

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matName.trim()) return;
    await onAddMaterial(matCat, matName.trim(), matUnit.trim() || 'Pcs');
    setMatName('');
  };

  return (
    <div className="space-y-6">
      {isAdmin && pendingUsers.length > 0 && (
        <section
          id="user-approval-panel"
          className="rounded-2xl border border-amber-300 bg-amber-50/80 p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-amber-950">
                {lang === 'mr'
                  ? `नवीन युजर मंजुरी विनंती (${pendingUsers.length})`
                  : `Pending User Access Approvals (${pendingUsers.length})`}
              </h2>
              <p className="mt-0.5 text-xs text-amber-900">
                {lang === 'mr'
                  ? 'कर्मचाऱ्याला अ‍ॅप वापरण्यासाठी खालील "मंजूर करा" बटणावर क्लिक करा आणि हवे असल्यास Role निवडा.'
                  : 'Click Approve below to unlock workspace access for newly signed-in staff.'}
              </p>
            </div>
          </div>

          {userActionError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {userActionError}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {pendingUsers.map((u) => {
              const isBusy = busyUid === u.uid;
              return (
                <div
                  key={`pending-top-${u.uid}`}
                  className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-white p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{u.name}</p>
                    <p className="truncate font-mono-tabular text-[11px] text-slate-500">
                      {u.email || u.phone}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={u.role}
                      disabled={isBusy}
                      onChange={(e) => void handleUserRoleSelect(u.uid, e.target.value as UserRole)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 min-h-[38px] disabled:opacity-60"
                    >
                      <option value="staff">Staff</option>
                      <option value="manager">Manager</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleUserApprovalClick(u.uid, true)}
                      className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60 min-h-[38px] whitespace-nowrap"
                    >
                      {isBusy ? '...' : t.reports.approveAccessBtn}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Filters & Export Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">{t.reports.filters}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {lang === 'mr'
                ? `फक्त मंजूर (Approved) नोंदी रिपोर्टमध्ये मोजल्या जातात${pendingApprovalCount > 0 ? ` · ${pendingApprovalCount} Pending मंजुरी बाकी` : ''}`
                : `Only Approved entries are included in reports${pendingApprovalCount > 0 ? ` · ${pendingApprovalCount} Pending approval` : ''}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                downloadMonthlyExpensePdf(fromDate, toDate, filtered.elec, filtered.fl, filtered.off)
              }
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 min-h-[44px]"
            >
              <FileDown className="h-4 w-4" />
              <span>{t.reports.monthlyPdf}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                exportExpensesToExcel(filtered.elec, filtered.fl, filtered.off, dailyStatuses)
              }
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 min-h-[44px]"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{t.reports.excelExport}</span>
            </button>
            <button
              type="button"
              disabled={generatingSettingsPdf}
              onClick={handleDownloadSettingsPdf}
              className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-bold text-blue-800 hover:bg-blue-100 disabled:opacity-60 min-h-[44px]"
            >
              <FileDown className="h-4 w-4" />
              <span>{generatingSettingsPdf ? '...' : t.reports.settingsPdf}</span>
            </button>
            <button
              type="button"
              onClick={() => void downloadUserGuidePdf()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 min-h-[44px]"
            >
              <BookOpen className="h-4 w-4 text-blue-700" />
              <span>{t.common.userGuidePdf}</span>
            </button>
            <PWAInstallButton lang={lang} variant="card" />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {t.reports.fromDate}
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular text-xs min-h-[42px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {t.reports.toDate}
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular text-xs min-h-[42px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {t.reports.category}
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as typeof categoryFilter)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs min-h-[42px]"
            >
              <option value="All">{t.common.all}</option>
              <option value="Electrical">{t.shortNav.electrical}</option>
              <option value="Fuel">{t.shortNav.fuel}</option>
              <option value="OfficeIT">{t.shortNav.office_it}</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {t.reports.vehicle}
            </label>
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-xs min-h-[42px]"
            >
              <option value="All">{t.common.all}</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.vehicleNumber}>
                  {v.vehicleNumber}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {t.reports.staff}
            </label>
            <select
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs min-h-[42px]"
            >
              <option value="All">{t.common.all}</option>
              {staffMembers.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* 3 Auto Reports */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Auto Report 1 */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-extrabold text-slate-900">{t.reports.autoReport1}</h3>
          <div className="mt-3 space-y-2.5">
            {vehicleWiseReport.length === 0 ? (
              <p className="text-xs text-slate-400">{t.dashboard.noEntries}</p>
            ) : (
              vehicleWiseReport.map((row) => (
                <div
                  key={row.vehicleNumber}
                  className="flex items-center justify-between border-b border-slate-100 pb-2 text-xs last:border-none"
                >
                  <div>
                    <span className="font-mono-tabular font-bold text-blue-900">
                      {row.vehicleNumber}
                    </span>
                    <span className="block font-mono-tabular text-[11px] text-slate-500">
                      {row.litres.toFixed(1)} L · {row.kmDriven} KM
                    </span>
                  </div>
                  <div className="text-right font-mono-tabular">
                    <span className="font-bold text-slate-900">
                      ₹{Math.round(row.totalRs).toLocaleString('en-IN')}
                    </span>
                    <span className="block text-[11px] font-semibold text-emerald-700">
                      {row.litres > 0 ? (row.kmDriven / row.litres).toFixed(1) : '0.0'} km/L
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Auto Report 2 */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-extrabold text-slate-900">{t.reports.autoReport2}</h3>
          <div className="mt-3 space-y-2.5">
            {supplierWiseReport.length === 0 ? (
              <p className="text-xs text-slate-400">{t.dashboard.noEntries}</p>
            ) : (
              supplierWiseReport.map((row) => (
                <div
                  key={row.supplier}
                  className="flex items-center justify-between border-b border-slate-100 pb-2 text-xs last:border-none"
                >
                  <div className="min-w-0 pr-2">
                    <span className="block truncate font-bold text-slate-900">{row.supplier}</span>
                    <span className="font-mono-tabular text-[11px] text-slate-500">
                      {row.bills} bills {row.udharRs > 0 ? `· Udhar ₹${row.udharRs}` : ''}
                    </span>
                  </div>
                  <span className="font-mono-tabular font-bold text-slate-900 shrink-0">
                    ₹{Math.round(row.totalRs).toLocaleString('en-IN')}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Auto Report 3 */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-extrabold text-slate-900">{t.reports.autoReport3}</h3>
          <div className="mt-3 space-y-2.5">
            {staffWiseReport.length === 0 ? (
              <p className="text-xs text-slate-400">{t.dashboard.noEntries}</p>
            ) : (
              staffWiseReport.map((row) => {
                const total = row.electrical + row.fuel + row.officeIt;
                return (
                  <div
                    key={row.staff}
                    className="flex items-center justify-between border-b border-slate-100 pb-2 text-xs last:border-none"
                  >
                    <div className="min-w-0 pr-2">
                      <span className="block truncate font-bold text-slate-900">{row.staff}</span>
                      <span className="font-mono-tabular text-[11px] text-slate-500">
                        El: ₹{Math.round(row.electrical)} · Fu: ₹{Math.round(row.fuel)} · IT: ₹{Math.round(row.officeIt)}
                      </span>
                    </div>
                    <span className="font-mono-tabular font-bold text-slate-900 shrink-0">
                      ₹{Math.round(total).toLocaleString('en-IN')}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Settings Section */}
      {(canManageCatalog || isAdmin) && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">{t.reports.settings}</h2>
            <button
              type="button"
              disabled={generatingSettingsPdf}
              onClick={handleDownloadSettingsPdf}
              className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100 disabled:opacity-60 min-h-[40px] self-start sm:self-auto"
            >
              <FileDown className="h-4 w-4" />
              <span>{generatingSettingsPdf ? '...' : t.reports.settingsPdf}</span>
            </button>
          </div>

          {/* Admin Role Permissions & Registered User Rights Control */}
          {isAdmin && (
            <div className="grid gap-5 lg:grid-cols-12">
              {/* Role Permissions Matrix */}
              <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {t.reports.rolePermissionsTitle}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {t.reports.rolePermissionsDesc}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={savingPerms}
                    onClick={handleResetPermissions}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-blue-800 hover:bg-blue-50 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{t.reports.resetPermDefaults}</span>
                  </button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-blue-200/80 bg-white">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700">
                        <th className="px-3 py-2.5">{lang === 'mr' ? 'अधिकार / सुविधा' : 'Permission / Feature'}</th>
                        <th className="px-2.5 py-2.5 text-center whitespace-nowrap">Admin</th>
                        <th className="px-2.5 py-2.5 text-center whitespace-nowrap">Manager</th>
                        <th className="px-2.5 py-2.5 text-center whitespace-nowrap">Staff / Driver</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {permissionRows.map((row) => (
                        <tr key={row.key} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2.5 font-semibold text-slate-800">{row.label}</td>
                          <td className="px-2.5 py-2.5 text-center">
                            <span
                              title={t.reports.adminLockedFull}
                              className="inline-flex items-center gap-1 rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800"
                            >
                              <Lock className="h-3 w-3" />
                              ON
                            </span>
                          </td>
                          {(['manager', 'staff'] as const).map((targetRole) => {
                            const checked = rolePermissions[targetRole][row.key];
                            return (
                              <td key={targetRole} className="px-2.5 py-2.5 text-center">
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={checked}
                                  aria-label={`${targetRole} ${row.label}`}
                                  disabled={savingPerms}
                                  onClick={() => void handleTogglePermission(targetRole, row.key)}
                                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-transparent transition-colors focus:outline-none disabled:opacity-60 ${
                                    checked ? 'bg-emerald-600' : 'bg-slate-300'
                                  }`}
                                >
                                  <span
                                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                                      checked ? 'translate-x-5' : 'translate-x-0.5'
                                    }`}
                                  />
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Registered Login Users & Role Assignment */}
              <div
                id={pendingUsers.length === 0 ? 'user-approval-panel' : undefined}
                className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 lg:col-span-5 space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <Users className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {t.reports.userRolesTitle} ({usersList.length})
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {t.reports.userRolesNote}
                    </p>
                  </div>
                </div>

                {userActionError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                    {userActionError}
                  </div>
                )}

                <div className="max-h-72 space-y-2 overflow-y-auto pr-0.5">
                  {[...usersList]
                    .sort((a, b) => Number(a.approved === true) - Number(b.approved === true))
                    .map((u) => {
                      const isTargetAdmin = u.role === 'admin';
                      const approved = isTargetAdmin || u.approved === true;
                      const isBusy = busyUid === u.uid;
                      return (
                        <div
                          key={u.uid}
                          className={`rounded-xl border p-2.5 text-xs space-y-2 ${
                            approved
                              ? 'border-slate-200 bg-white'
                              : 'border-amber-300 bg-amber-50/70'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate font-bold text-slate-900">{u.name}</p>
                              <p className="truncate text-[11px] text-slate-500">
                                {u.email || u.phone}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                approved
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-200 text-amber-950'
                              }`}
                            >
                              {approved
                                ? t.reports.accessApprovedBadge
                                : t.reports.accessPendingBadge}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                            <select
                              value={u.role}
                              disabled={isBusy}
                              onChange={(e) => void handleUserRoleSelect(u.uid, e.target.value as UserRole)}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 min-h-[34px] disabled:opacity-60"
                            >
                              <option value="admin">Admin</option>
                              <option value="manager">Manager</option>
                              <option value="staff">Staff</option>
                            </select>
                            {!isTargetAdmin && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleUserApprovalClick(u.uid, !approved)}
                                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold text-white min-h-[34px] disabled:opacity-60 ${
                                  approved
                                    ? 'bg-red-600 hover:bg-red-700'
                                    : 'bg-emerald-600 hover:bg-emerald-700'
                                }`}
                              >
                                {isBusy
                                  ? '...'
                                  : approved
                                  ? t.reports.revokeAccessBtn
                                  : t.reports.approveAccessBtn}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  {usersList.length <= 1 && (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 p-3 text-[11px] text-slate-600">
                      {t.reports.noOtherUsersYet}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {canManageCatalog && (
            <div className="grid gap-6 lg:grid-cols-3">
            {/* Manage Vehicles */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="text-sm font-bold text-slate-900">
                {t.reports.manageVehicles} ({vehicles.length})
              </h3>
              <form onSubmit={handleCreateVehicle} className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="MH04XX0000"
                    value={vehNo}
                    onChange={(e) => setVehNo(e.target.value)}
                    required
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono-tabular text-xs"
                  />
                  <select
                    value={vehType}
                    onChange={(e) => setVehType(e.target.value as VehicleType)}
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
                    value={vehModel}
                    onChange={(e) => setVehModel(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Driver"
                    value={vehDriver}
                    onChange={(e) => setVehDriver(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  />
                  <input
                    type="number"
                    placeholder="KM"
                    value={vehKm}
                    onChange={(e) => setVehKm(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono-tabular text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-blue-700 py-2 text-xs font-bold text-white hover:bg-blue-800 min-h-[38px]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t.reports.add}</span>
                </button>
              </form>

              <div className="max-h-56 space-y-1.5 overflow-y-auto pt-2">
                {vehicles.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono-tabular font-bold text-slate-900">
                        {v.vehicleNumber}
                      </span>
                      <span className="ml-1.5 text-slate-500">
                        {v.type} · {v.model}
                      </span>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteVehicle(v.id)}
                        className="ml-2 rounded p-1 text-red-600 hover:bg-red-50"
                        title={t.reports.delete}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Manage Staff & User Roles */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="text-sm font-bold text-slate-900">
                {t.reports.manageStaff} ({staffMembers.length})
              </h3>
              <form onSubmit={handleCreateStaff} className="space-y-2">
                <input
                  type="text"
                  placeholder={t.electrical.staffName}
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={staffRoleTitle}
                    onChange={(e) => setStaffRoleTitle(e.target.value as StaffMember['roleTitle'])}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="Driver">Driver</option>
                    <option value="Staff">Staff</option>
                    <option value="Manager">Manager</option>
                    <option value="Admin">Admin</option>
                  </select>
                  <select
                    value={staffVehicle}
                    onChange={(e) => setStaffVehicle(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono-tabular text-xs"
                  >
                    <option value="">No Vehicle</option>
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.vehicleNumber}>
                        {v.vehicleNumber}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-blue-700 py-2 text-xs font-bold text-white hover:bg-blue-800 min-h-[38px]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t.reports.add}</span>
                </button>
              </form>

              <div className="max-h-56 space-y-1.5 overflow-y-auto pt-1">
                {staffMembers.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-slate-800">{s.name}</span>
                    <span className="font-mono-tabular text-slate-500">
                      {s.roleTitle} {s.assignedVehicle ? `· ${s.assignedVehicle}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Manage Materials */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="text-sm font-bold text-slate-900">
                {t.reports.manageMaterials} ({materials.length})
              </h3>
              <form onSubmit={handleCreateMaterial} className="space-y-2">
                <select
                  value={matCat}
                  onChange={(e) => setMatCat(e.target.value as 'Electrical' | 'Office' | 'IT')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="Electrical">Electrical</option>
                  <option value="Office">Office</option>
                  <option value="IT">IT</option>
                </select>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Material / Item"
                    value={matName}
                    onChange={(e) => setMatName(e.target.value)}
                    required
                    className="col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Unit"
                    value={matUnit}
                    onChange={(e) => setMatUnit(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-blue-700 py-2 text-xs font-bold text-white hover:bg-blue-800 min-h-[38px]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t.reports.add}</span>
                </button>
              </form>

              <div className="max-h-56 space-y-1.5 overflow-y-auto pt-2">
                {materials.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-slate-800">{m.name}</span>
                    <span className="text-slate-500">
                      {m.category} · {m.defaultUnit || 'Pcs'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          )}

          {isAdmin && (
            <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <div className="flex-1 space-y-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-red-900">
                      {t.reports.dataManagement}
                    </h3>
                    <p className="mt-1 text-xs text-red-800">{t.reports.dataHint}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {!confirmClearSample ? (
                      <button
                        type="button"
                        disabled={clearingData || sampleExpenseCount === 0}
                        onClick={() => {
                          setConfirmClearAll(false);
                          setConfirmClearSample(true);
                        }}
                        className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 min-h-[42px]"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>
                          {t.reports.clearSampleBtn} ({sampleExpenseCount})
                        </span>
                      </button>
                    ) : (
                      <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-white p-2">
                        <span className="text-xs font-bold text-amber-900">
                          {lang === 'mr'
                            ? `${sampleExpenseCount} सॅम्पल नोंदी डिलीट करायच्या?`
                            : `Delete ${sampleExpenseCount} sample entries?`}
                        </span>
                        <button
                          type="button"
                          disabled={clearingData}
                          onClick={async () => {
                            setClearingData(true);
                            try {
                              await onClearSampleExpenses();
                            } finally {
                              setClearingData(false);
                              setConfirmClearSample(false);
                            }
                          }}
                          className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 min-h-[36px]"
                        >
                          {clearingData ? '...' : lang === 'mr' ? 'होय डिलीट' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          disabled={clearingData}
                          onClick={() => setConfirmClearSample(false)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 min-h-[36px]"
                        >
                          {t.common.cancel}
                        </button>
                      </div>
                    )}

                    {!confirmClearAll ? (
                      <button
                        type="button"
                        disabled={clearingData || totalExpenseCount === 0}
                        onClick={() => {
                          setConfirmClearSample(false);
                          setConfirmClearAll(true);
                        }}
                        className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50 min-h-[42px]"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>
                          {t.reports.clearAllBtn} ({totalExpenseCount})
                        </span>
                      </button>
                    ) : (
                      <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-red-300 bg-white p-2">
                        <span className="text-xs font-bold text-red-900">
                          {lang === 'mr'
                            ? `सर्व ${totalExpenseCount} खर्चाच्या नोंदी कायमच्या डिलीट करायच्या?`
                            : `Permanently delete all ${totalExpenseCount} expense entries?`}
                        </span>
                        <button
                          type="button"
                          disabled={clearingData}
                          onClick={async () => {
                            setClearingData(true);
                            try {
                              await onClearAllExpenses();
                            } finally {
                              setClearingData(false);
                              setConfirmClearAll(false);
                            }
                          }}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 min-h-[36px]"
                        >
                          {clearingData ? '...' : lang === 'mr' ? 'होय सर्व साफ करा' : 'Confirm All'}
                        </button>
                        <button
                          type="button"
                          disabled={clearingData}
                          onClick={() => setConfirmClearAll(false)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 min-h-[36px]"
                        >
                          {t.common.cancel}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
