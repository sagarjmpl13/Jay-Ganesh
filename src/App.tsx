import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Bell,
  BookOpen,
  ClipboardList,
  Clock,
  Fuel,
  Laptop,
  Languages,
  LayoutDashboard,
  LogOut,
  MapPin,
  Moon,
  QrCode,
  ShieldAlert,
  Sun,
  Zap,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signOut,
} from './lib/firebase';
import {
  ADMIN_FULL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  type ElectricalPurchase,
  type FuelExpense,
  type Language,
  type MaterialItem,
  type OfficeItStock,
  type RolePermissionSet,
  type StaffMember,
  type TabId,
  type UserProfile,
  type UserRole,
  type Vehicle,
  type VehicleDailyStatus,
  type VehicleType,
  type WorkspaceRolePermissions,
} from './types';
import { getText } from './i18n/translations';
import {
  buildSampleDailyStatuses,
  buildSampleElectricalPurchases,
  buildSampleFuelExpenses,
  buildSampleOfficeItStock,
  DEFAULT_FLEET_VEHICLES,
  DEFAULT_MATERIALS,
  DEFAULT_STAFF,
} from './data/fleetSeed';
import { CompanyLogo } from './components/CompanyLogo';
import { LoginScreen } from './components/LoginScreen';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ShareAppQrModal } from './components/ShareAppQrModal';
import { DashboardScreen } from './screens/DashboardScreen';
import { ElectricalScreen } from './screens/ElectricalScreen';
import { FuelScreen } from './screens/FuelScreen';
import { OfficeItScreen } from './screens/OfficeItScreen';
import { VahanAhwalScreen } from './screens/VahanAhwalScreen';
import { ReportsSettingsScreen } from './screens/ReportsSettingsScreen';
import { downloadUserGuidePdf } from './utils/exportReports';

function makeDocId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('jmpl_lang');
      return saved === 'en' ? 'en' : 'mr';
    } catch {
      return 'mr';
    }
  });
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('jmpl_theme_v2') !== 'light';
    } catch {
      return true;
    }
  });
  const [shareQrOpen, setShareQrOpen] = useState(false);
  const t = getText(lang);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('jmpl_theme_v2', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  const toggleTheme = () => {
    setIsDark((prev) => !prev);
  };

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null);

  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [toast, setToast] = useState<string | null>(null);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [electrical, setElectrical] = useState<ElectricalPurchase[]>([]);
  const [fuel, setFuel] = useState<FuelExpense[]>([]);
  const [officeIt, setOfficeIt] = useState<OfficeItStock[]>([]);
  const [dailyStatuses, setDailyStatuses] = useState<VehicleDailyStatus[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [rolePermissions, setRolePermissions] = useState<WorkspaceRolePermissions>(DEFAULT_ROLE_PERMISSIONS);

  const toggleLanguage = () => {
    setLang((prev) => {
      const next = prev === 'mr' ? 'en' : 'mr';
      try {
        localStorage.setItem('jmpl_lang', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const [authError, setAuthError] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Auth listener & User profile bootstrap + Initial 33-vehicle seed
  useEffect(() => {
    const withTimeout = <T,>(promise: Promise<T>, ms = 12000): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Network timeout while connecting to database.')), ms);
        promise.then(
          (val) => {
            clearTimeout(timer);
            resolve(val);
          },
          (err) => {
            clearTimeout(timer);
            reject(err);
          }
        );
      });

    const seedInitialWorkspaceIfEmpty = async (uid: string) => {
      try {
        const existingVeh = await withTimeout(
          getDocs(query(collection(db, 'vehicles'), where('workspaceId', '==', 'jmpl'), limit(1))),
          12000
        );
        if (existingVeh.empty) {
          const batch = writeBatch(db);
          DEFAULT_FLEET_VEHICLES.forEach((v) => {
            batch.set(doc(db, 'vehicles', v.id), {
              ...v,
              createdByUid: uid,
              createdAt: serverTimestamp(),
            });
          });
          DEFAULT_MATERIALS.forEach((m) => {
            batch.set(doc(db, 'materials', m.id), {
              ...m,
              createdByUid: uid,
              createdAt: serverTimestamp(),
            });
          });
          DEFAULT_STAFF.forEach((s) => {
            batch.set(doc(db, 'staff_members', s.id), {
              ...s,
              createdByUid: uid,
              createdAt: serverTimestamp(),
            });
          });
          buildSampleElectricalPurchases(uid).forEach((e) => {
            batch.set(doc(db, 'electrical_purchase', e.id), {
              ...e,
              createdAt: serverTimestamp(),
            });
          });
          buildSampleFuelExpenses(uid).forEach((f) => {
            batch.set(doc(db, 'fuel_expenses', f.id), {
              ...f,
              createdAt: serverTimestamp(),
            });
          });
          buildSampleOfficeItStock(uid).forEach((o) => {
            batch.set(doc(db, 'office_it_stock', o.id), {
              ...o,
              createdAt: serverTimestamp(),
            });
          });
          buildSampleDailyStatuses(uid).forEach((d) => {
            batch.set(doc(db, 'vehicle_daily_status', d.id), {
              ...d,
              createdAt: serverTimestamp(),
            });
          });
          await batch.commit();
        }
      } catch (seedErr) {
        console.error('Background workspace seed skipped:', seedErr);
      }
    };

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setPreviewRole(null);
      setAuthError(null);
      setSyncError(null);
      if (!user) {
        setUserProfile(null);
        setUsersList([]);
        setProfileLoading(false);
        setAuthReady(true);
        return;
      }

      setProfileLoading(true);
      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await withTimeout(getDoc(userRef), 12000);
        const isBootAdmin =
          user.email === 'sagarjmpl13@gmail.com' && user.emailVerified;

        let isUserApproved = isBootAdmin;

        if (!snap.exists()) {
          const fallbackName = (
            user.displayName ||
            user.email?.split('@')[0] ||
            user.phoneNumber ||
            'JMPL User'
          )
            .trim()
            .slice(0, 120) || 'JMPL User';
          const newProfile: UserProfile = {
            uid: user.uid,
            name: fallbackName,
            email: (user.email || '').slice(0, 160),
            phone: (user.phoneNumber || '').slice(0, 24),
            role: isBootAdmin ? 'admin' : 'staff',
            approved: isBootAdmin,
            workspaceId: 'jmpl',
            createdAt: serverTimestamp(),
          };
          await withTimeout(setDoc(userRef, newProfile), 12000);
          setUserProfile(newProfile);
        } else {
          const existingProfile = snap.data() as UserProfile;
          if (isBootAdmin && (existingProfile.approved !== true || existingProfile.role !== 'admin')) {
            await withTimeout(
              updateDoc(userRef, {
                role: 'admin',
                approved: true,
                updatedAt: serverTimestamp(),
              }),
              12000
            );
            setUserProfile({ ...existingProfile, role: 'admin', approved: true });
          } else {
            setUserProfile(existingProfile);
            isUserApproved = isBootAdmin || existingProfile.approved === true;
          }
        }

        setProfileLoading(false);
        setAuthReady(true);

        // Run initial 33-vehicle & sample seed in background without blocking mobile login
        if (isUserApproved) {
          void seedInitialWorkspaceIfEmpty(user.uid);
        }
      } catch (err) {
        console.error('Auth bootstrap error:', err);
        const msg = err instanceof Error ? err.message : 'Unable to connect to database.';
        setAuthError(msg);
      } finally {
        setProfileLoading(false);
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  const isBootstrappedAdmin = Boolean(
    firebaseUser && firebaseUser.email === 'sagarjmpl13@gmail.com' && firebaseUser.emailVerified
  );

  const isApprovedUser = isBootstrappedAdmin || userProfile?.approved === true;

  const effectiveRole: UserRole = useMemo(() => {
    if (isBootstrappedAdmin) return previewRole || 'admin';
    if (!userProfile) return 'staff';
    if (userProfile.role === 'admin' && previewRole) return previewRole;
    return userProfile.role;
  }, [isBootstrappedAdmin, userProfile, previewRole]);

  const effectivePermissions: RolePermissionSet = useMemo(() => {
    if (effectiveRole === 'admin') return ADMIN_FULL_PERMISSIONS;
    if (effectiveRole === 'manager') return rolePermissions.manager;
    return rolePermissions.staff;
  }, [effectiveRole, rolePermissions]);

  // Listen to own user profile doc so Admin approval unlocks the app automatically
  useEffect(() => {
    if (!firebaseUser) return;
    const unsubSelf = onSnapshot(
      doc(db, 'users', firebaseUser.uid),
      (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        }
      },
      (err) => {
        console.error('Profile listener error:', err);
      }
    );
    return () => unsubSelf();
  }, [firebaseUser]);

  // Firestore real-time listeners (only when authenticated AND Admin-approved)
  useEffect(() => {
    if (!firebaseUser || !isApprovedUser) return;

    const reportListenerError = (label: string, err: unknown) => {
      console.error(`Firestore listener error (${label}):`, err);
      const msg = err instanceof Error ? err.message : String(err);
      setSyncError(`${label}: ${msg}`);
    };

    const qVehicles = query(collection(db, 'vehicles'), where('workspaceId', '==', 'jmpl'));
    const unsubVeh = onSnapshot(
      qVehicles,
      (snap) => setVehicles(snap.docs.map((d) => d.data() as Vehicle)),
      (err) => reportListenerError('vehicles', err)
    );

    const qStaff = query(collection(db, 'staff_members'), where('workspaceId', '==', 'jmpl'));
    const unsubStaff = onSnapshot(
      qStaff,
      (snap) => setStaffMembers(snap.docs.map((d) => d.data() as StaffMember)),
      (err) => reportListenerError('staff_members', err)
    );

    const qMat = query(collection(db, 'materials'), where('workspaceId', '==', 'jmpl'));
    const unsubMat = onSnapshot(
      qMat,
      (snap) => setMaterials(snap.docs.map((d) => d.data() as MaterialItem)),
      (err) => reportListenerError('materials', err)
    );

    const qElec = query(collection(db, 'electrical_purchase'), where('workspaceId', '==', 'jmpl'));
    const unsubElec = onSnapshot(
      qElec,
      (snap) =>
        setElectrical(
          snap.docs
            .map((d) => d.data() as ElectricalPurchase)
            .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        ),
      (err) => reportListenerError('electrical_purchase', err)
    );

    const qFuel = query(collection(db, 'fuel_expenses'), where('workspaceId', '==', 'jmpl'));
    const unsubFuel = onSnapshot(
      qFuel,
      (snap) =>
        setFuel(
          snap.docs
            .map((d) => d.data() as FuelExpense)
            .sort((a, b) => (b.dateTime || '').localeCompare(a.dateTime || ''))
        ),
      (err) => reportListenerError('fuel_expenses', err)
    );

    const qOffice = query(collection(db, 'office_it_stock'), where('workspaceId', '==', 'jmpl'));
    const unsubOffice = onSnapshot(
      qOffice,
      (snap) =>
        setOfficeIt(
          snap.docs
            .map((d) => d.data() as OfficeItStock)
            .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        ),
      (err) => reportListenerError('office_it_stock', err)
    );

    const qDaily = query(collection(db, 'vehicle_daily_status'), where('workspaceId', '==', 'jmpl'));
    const unsubDaily = onSnapshot(
      qDaily,
      (snap) => setDailyStatuses(snap.docs.map((d) => d.data() as VehicleDailyStatus)),
      (err) => reportListenerError('vehicle_daily_status', err)
    );

    const unsubRolePerms = onSnapshot(
      doc(db, 'role_permissions', 'jmpl'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<WorkspaceRolePermissions>;
          setRolePermissions({
            id: 'jmpl',
            workspaceId: 'jmpl',
            manager: { ...DEFAULT_ROLE_PERMISSIONS.manager, ...(data.manager || {}) },
            staff: { ...DEFAULT_ROLE_PERMISSIONS.staff, ...(data.staff || {}) },
          });
        } else {
          setRolePermissions(DEFAULT_ROLE_PERMISSIONS);
        }
      },
      (err) => reportListenerError('role_permissions', err)
    );

    let unsubUsers: (() => void) | undefined;
    if (firebaseUser.email === 'sagarjmpl13@gmail.com' && firebaseUser.emailVerified) {
      unsubUsers = onSnapshot(
        query(collection(db, 'users'), where('workspaceId', '==', 'jmpl')),
        (snap) => setUsersList(snap.docs.map((d) => d.data() as UserProfile)),
        (err) => reportListenerError('users', err)
      );
    }

    return () => {
      unsubVeh();
      unsubStaff();
      unsubMat();
      unsubElec();
      unsubFuel();
      unsubOffice();
      unsubDaily();
      unsubRolePerms();
      if (unsubUsers) unsubUsers();
    };
  }, [firebaseUser, isApprovedUser]);

  // Role-filtered views (controlled by Admin-configurable canViewAllEntries)
  const visibleElectrical = useMemo(
    () =>
      !effectivePermissions.canViewAllEntries && firebaseUser
        ? electrical.filter((e) => e.createdByUid === firebaseUser.uid)
        : electrical,
    [electrical, effectivePermissions.canViewAllEntries, firebaseUser]
  );

  const visibleFuel = useMemo(
    () =>
      !effectivePermissions.canViewAllEntries && firebaseUser
        ? fuel.filter((f) => f.createdByUid === firebaseUser.uid)
        : fuel,
    [fuel, effectivePermissions.canViewAllEntries, firebaseUser]
  );

  const visibleOfficeIt = useMemo(
    () =>
      !effectivePermissions.canViewAllEntries && firebaseUser
        ? officeIt.filter((o) => o.createdByUid === firebaseUser.uid)
        : officeIt,
    [officeIt, effectivePermissions.canViewAllEntries, firebaseUser]
  );

  // Mutations
  const handleAddElectrical = async (
    entry: Omit<ElectricalPurchase, 'id' | 'workspaceId' | 'createdByUid' | 'createdAt' | 'status'>
  ) => {
    if (!firebaseUser) return;
    const id = makeDocId('elec');
    try {
      await setDoc(doc(db, 'electrical_purchase', id), {
        ...entry,
        id,
        status: 'Pending',
        approvedBy: '',
        workspaceId: 'jmpl',
        createdByUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });
      showToast(t.common.savedPendingApproval);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `electrical_purchase/${id}`);
    }
  };

  const handleAddFuel = async (
    entry: Omit<FuelExpense, 'id' | 'workspaceId' | 'createdByUid' | 'createdAt' | 'status'>,
    vehicleId: string
  ) => {
    if (!firebaseUser) return;
    const id = makeDocId('fuel');
    try {
      await setDoc(doc(db, 'fuel_expenses', id), {
        ...entry,
        id,
        status: 'Pending',
        approvedBy: '',
        workspaceId: 'jmpl',
        createdByUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'vehicles', vehicleId), {
        lastKm: entry.currentKm,
        updatedAt: serverTimestamp(),
      });
      showToast(t.common.savedPendingApproval);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `fuel_expenses/${id}`);
    }
  };

  const handleAddOfficeIt = async (
    entry: Omit<OfficeItStock, 'id' | 'workspaceId' | 'createdByUid' | 'createdAt' | 'status'>
  ) => {
    if (!firebaseUser) return;
    const id = makeDocId('offit');
    try {
      await setDoc(doc(db, 'office_it_stock', id), {
        ...entry,
        id,
        status: 'Pending',
        approvedBy: '',
        workspaceId: 'jmpl',
        createdByUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });
      showToast(t.common.savedPendingApproval);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `office_it_stock/${id}`);
    }
  };

  const handleApproveReject = async (
    collectionName: 'electrical_purchase' | 'fuel_expenses' | 'office_it_stock',
    id: string,
    status: 'Approved' | 'Rejected'
  ) => {
    try {
      await updateDoc(doc(db, collectionName, id), {
        status,
        approvedBy: (userProfile?.name || firebaseUser?.displayName || 'Manager').slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      showToast(t.common.updatedSuccess);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Approval failed';
      showToast(lang === 'mr' ? `मंजुरी अयशस्वी: ${msg}` : `Approval failed: ${msg}`);
      handleFirestoreError(err, OperationType.UPDATE, `${collectionName}/${id}`);
    }
  };

  const handleDeleteEntry = async (
    collectionName: 'electrical_purchase' | 'fuel_expenses' | 'office_it_stock',
    id: string
  ) => {
    try {
      await deleteDoc(doc(db, collectionName, id));
      showToast(t.common.deletedSuccess);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${id}`);
    }
  };

  const handleClearSampleExpenses = async () => {
    try {
      const batch = writeBatch(db);
      let count = 0;
      electrical
        .filter((e) => e.id.includes('_sample_'))
        .forEach((e) => {
          batch.delete(doc(db, 'electrical_purchase', e.id));
          count += 1;
        });
      fuel
        .filter((f) => f.id.includes('_sample_'))
        .forEach((f) => {
          batch.delete(doc(db, 'fuel_expenses', f.id));
          count += 1;
        });
      officeIt
        .filter((o) => o.id.includes('_sample_'))
        .forEach((o) => {
          batch.delete(doc(db, 'office_it_stock', o.id));
          count += 1;
        });
      if (count > 0) {
        await batch.commit();
      }
      showToast(t.common.deletedSuccess);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'sample_expenses');
    }
  };

  const handleClearAllExpenses = async () => {
    try {
      const targets: { col: 'electrical_purchase' | 'fuel_expenses' | 'office_it_stock'; id: string }[] = [
        ...electrical.map((e) => ({ col: 'electrical_purchase' as const, id: e.id })),
        ...fuel.map((f) => ({ col: 'fuel_expenses' as const, id: f.id })),
        ...officeIt.map((o) => ({ col: 'office_it_stock' as const, id: o.id })),
      ];
      for (let i = 0; i < targets.length; i += 400) {
        const batch = writeBatch(db);
        targets.slice(i, i + 400).forEach((item) => {
          batch.delete(doc(db, item.col, item.id));
        });
        await batch.commit();
      }
      showToast(t.common.deletedSuccess);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'all_expenses');
    }
  };

  const handleAddVehicle = async (v: {
    vehicleNumber: string;
    type: VehicleType;
    model: string;
    driver: string;
    lastKm: number;
  }) => {
    if (!firebaseUser) return;
    const id = `veh_${v.vehicleNumber.replace(/[^a-zA-Z0-9]/g, '')}`;
    try {
      await setDoc(doc(db, 'vehicles', id), {
        id,
        vehicleNumber: v.vehicleNumber,
        type: v.type,
        model: v.model,
        driver: v.driver,
        hasGps: true,
        lastKm: v.lastKm,
        workspaceId: 'jmpl',
        createdByUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });
      showToast(t.common.savedSuccess);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `vehicles/${id}`);
    }
  };

  const handleDeleteVehicle = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'vehicles', id));
      showToast(t.common.updatedSuccess);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `vehicles/${id}`);
    }
  };

  const handleAddMaterial = async (
    category: 'Electrical' | 'Office' | 'IT',
    name: string,
    defaultUnit: string
  ) => {
    if (!firebaseUser) return;
    const id = makeDocId('mat');
    try {
      await setDoc(doc(db, 'materials', id), {
        id,
        category,
        name,
        defaultUnit,
        workspaceId: 'jmpl',
        createdByUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });
      showToast(t.common.savedSuccess);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `materials/${id}`);
    }
  };

  const handleAddStaff = async (s: {
    name: string;
    roleTitle: StaffMember['roleTitle'];
    assignedVehicle: string;
  }) => {
    if (!firebaseUser) return;
    const id = makeDocId('staff');
    try {
      await setDoc(doc(db, 'staff_members', id), {
        id,
        name: s.name,
        roleTitle: s.roleTitle,
        assignedVehicle: s.assignedVehicle,
        active: true,
        workspaceId: 'jmpl',
        createdByUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
      });
      showToast(t.common.savedSuccess);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `staff_members/${id}`);
    }
  };

  const handleSaveVehicleDailyStatus = async (
    statusRow: Omit<VehicleDailyStatus, 'workspaceId' | 'createdByUid' | 'createdAt'>
  ) => {
    if (!firebaseUser) return;
    const ref = doc(db, 'vehicle_daily_status', statusRow.id);
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        await updateDoc(ref, {
          driver: statusRow.driver,
          hasGps: statusRow.hasGps,
          km: statusRow.km,
          lastUpdate: statusRow.lastUpdate,
          city: statusRow.city,
          address: statusRow.address,
          status: statusRow.status,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ...statusRow,
          workspaceId: 'jmpl',
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
      }
      showToast(t.common.updatedSuccess);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `vehicle_daily_status/${statusRow.id}`);
    }
  };

  const handleBatchSaveVehicleStatuses = async (
    rows: Omit<VehicleDailyStatus, 'workspaceId' | 'createdByUid' | 'createdAt'>[],
    newVehiclesToCreate: {
      vehicleNumber: string;
      type: VehicleType;
      model: string;
      driver: string;
      lastKm: number;
    }[] = []
  ) => {
    if (!firebaseUser) return;
    try {
      const existingIds = new Set(dailyStatuses.map((s) => s.id));
      const existingVehNumbers = new Set(vehicles.map((v) => v.vehicleNumber));

      for (const nv of newVehiclesToCreate) {
        if (!existingVehNumbers.has(nv.vehicleNumber)) {
          const vid = `veh_${nv.vehicleNumber.replace(/[^a-zA-Z0-9]/g, '')}`;
          await setDoc(doc(db, 'vehicles', vid), {
            id: vid,
            vehicleNumber: nv.vehicleNumber,
            type: nv.type,
            model: (nv.model || nv.type).slice(0, 80),
            driver: (nv.driver || '').slice(0, 100),
            hasGps: true,
            lastKm: Math.max(0, Number(nv.lastKm) || 0),
            workspaceId: 'jmpl',
            createdByUid: firebaseUser.uid,
            createdAt: serverTimestamp(),
          });
        }
      }

      for (let i = 0; i < rows.length; i += 350) {
        const chunk = rows.slice(i, i + 350);
        const batch = writeBatch(db);
        for (const row of chunk) {
          const ref = doc(db, 'vehicle_daily_status', row.id);
          const cleanDriver = (row.driver || '').slice(0, 100);
          const cleanModel = (row.model || row.type || 'Vehicle').slice(0, 80);
          const cleanLastUpdate = (row.lastUpdate || '').slice(0, 40);
          const cleanCity = (row.city || '-').slice(0, 80);
          const cleanAddress = (row.address || '-').slice(0, 240);
          const cleanKm = Math.max(0, Number(row.km) || 0);

          let alreadyExists = existingIds.has(row.id);
          if (!alreadyExists) {
            const snap = await getDoc(ref);
            alreadyExists = snap.exists();
          }

          if (alreadyExists) {
            batch.update(ref, {
              driver: cleanDriver,
              hasGps: Boolean(row.hasGps),
              km: cleanKm,
              lastUpdate: cleanLastUpdate,
              city: cleanCity,
              address: cleanAddress,
              status: row.status,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(ref, {
              id: row.id,
              vehicleNumber: row.vehicleNumber.slice(0, 24),
              type: row.type,
              model: cleanModel,
              driver: cleanDriver,
              date: row.date,
              hasGps: Boolean(row.hasGps),
              km: cleanKm,
              lastUpdate: cleanLastUpdate,
              city: cleanCity,
              address: cleanAddress,
              status: row.status,
              workspaceId: 'jmpl',
              createdByUid: firebaseUser.uid,
              createdAt: serverTimestamp(),
            });
          }
        }
        await batch.commit();
      }
      showToast(t.common.updatedSuccess);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'vehicle_daily_status/batch');
    }
  };

  const handleUpdateUserRole = async (uid: string, nextRole: UserRole) => {
    try {
      await updateDoc(doc(db, 'users', uid), {
        role: nextRole,
        approved: true,
        updatedAt: serverTimestamp(),
      });
      showToast(t.common.updatedSuccess);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Role update failed';
      showToast(lang === 'mr' ? `अपडेट अयशस्वी: ${msg}` : `Update failed: ${msg}`);
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const handleToggleUserApproval = async (uid: string, approved: boolean) => {
    try {
      await updateDoc(doc(db, 'users', uid), {
        approved,
        updatedAt: serverTimestamp(),
      });
      showToast(t.common.updatedSuccess);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Approval update failed';
      showToast(lang === 'mr' ? `मंजुरी अयशस्वी: ${msg}` : `Approval failed: ${msg}`);
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const handleUpdateRolePermissions = async (next: WorkspaceRolePermissions) => {
    if (!firebaseUser) return;
    try {
      await setDoc(doc(db, 'role_permissions', 'jmpl'), {
        id: 'jmpl',
        workspaceId: 'jmpl',
        manager: next.manager,
        staff: next.staff,
        updatedByUid: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });
      showToast(t.common.updatedSuccess);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'role_permissions/jmpl');
    }
  };

  if (!authReady || (firebaseUser && profileLoading && !userProfile && !authError)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <CompanyLogo size="xl" />
        <p className="mt-3 text-sm font-bold text-slate-800">{t.companyName}</p>
        <p className="mt-1 text-xs text-slate-500">{t.common.loading}</p>
      </div>
    );
  }

  if (firebaseUser && authError && !isApprovedUser) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-center gap-2.5">
            <CompanyLogo size="md" />
            <p className="text-base font-extrabold text-slate-900">{t.companyName}</p>
          </div>
          <p className="text-xs leading-relaxed text-red-700">{authError}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex-1 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 min-h-[42px]"
            >
              {lang === 'mr' ? 'पुन्हा लोड करा' : 'Retry'}
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 min-h-[42px]"
            >
              {t.auth.logout}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <>
        <LoginScreen
          lang={lang}
          onToggleLang={toggleLanguage}
          isDark={isDark}
          onToggleTheme={toggleTheme}
        />
        <OfflineIndicator lang={lang} />
      </>
    );
  }

  if (!isApprovedUser) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <header className="bg-blue-900 px-4 py-3 text-white shadow-sm">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <CompanyLogo size="sm" />
              <span className="truncate text-sm font-bold">{t.companyName}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center justify-center rounded-lg border border-white/25 bg-white/10 p-1.5 text-white hover:bg-white/20"
                title={
                  isDark
                    ? lang === 'mr'
                      ? 'लाईट मोड'
                      : 'Light Mode'
                    : lang === 'mr'
                    ? 'डार्क मोड'
                    : 'Dark Mode'
                }
                aria-label={
                  isDark
                    ? lang === 'mr'
                      ? 'लाईट मोड सुरू करा'
                      : 'Switch to light mode'
                    : lang === 'mr'
                    ? 'डार्क मोड सुरू करा'
                    : 'Switch to dark mode'
                }
              >
                {isDark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={toggleLanguage}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                <Languages className="h-3.5 w-3.5" />
                <span>{lang === 'mr' ? 'EN' : 'मराठी'}</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center p-4">
          <div className="w-full rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-sm space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <Clock className="h-7 w-7" />
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">{t.auth.pendingTitle}</h1>
            <p className="text-sm leading-relaxed text-slate-600">{t.auth.pendingDesc}</p>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
              <p className="font-semibold text-slate-500">{t.auth.loggedInAs}</p>
              <p className="mt-1 font-bold text-slate-900">{userProfile?.name || firebaseUser.displayName}</p>
              <p className="font-mono-tabular text-slate-600">
                {userProfile?.email || firebaseUser.email || firebaseUser.phoneNumber}
              </p>
            </div>

            <p className="text-xs font-semibold text-emerald-700">{t.auth.pendingAutoUnlock}</p>

            <button
              type="button"
              onClick={() => signOut(auth)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-800 hover:bg-slate-100 min-h-[46px]"
            >
              <LogOut className="h-4 w-4" />
              <span>{t.auth.logout}</span>
            </button>
          </div>
        </main>
        <OfflineIndicator lang={lang} />
      </div>
    );
  }

  const pendingUsersCount = usersList.filter((u) => u.approved !== true && u.role !== 'admin').length;
  const pendingEntriesCount =
    electrical.filter((e) => e.status === 'Pending').length +
    fuel.filter((f) => f.status === 'Pending').length +
    officeIt.filter((o) => o.status === 'Pending').length;
  const canOpenReportsSettings = effectiveRole === 'admin' || effectivePermissions.canAccessReports;

  const navItems: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: t.shortNav.dashboard, icon: LayoutDashboard },
    { id: 'electrical', label: t.shortNav.electrical, icon: Zap },
    { id: 'fuel', label: t.shortNav.fuel, icon: Fuel },
    { id: 'office_it', label: t.shortNav.office_it, icon: Laptop },
    { id: 'vahan_ahwal', label: t.shortNav.vahan_ahwal, icon: MapPin },
    ...(canOpenReportsSettings
      ? [{ id: 'reports_settings' as TabId, label: t.shortNav.reports_settings, icon: ClipboardList }]
      : []),
  ];

  const currentTabTitle =
    activeTab === 'dashboard'
      ? t.dashboard.title
      : activeTab === 'electrical'
      ? t.electrical.title
      : activeTab === 'fuel'
      ? t.fuel.title
      : activeTab === 'office_it'
      ? t.officeIt.title
      : activeTab === 'vahan_ahwal'
      ? t.vahanAhwal.heading
      : t.reports.title;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex items-center gap-2.5 bg-blue-900 px-4 py-3.5 text-white">
          <CompanyLogo size="md" />
          <p className="text-sm font-extrabold leading-tight tracking-tight">{t.companyName}</p>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors min-h-[44px] whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4.5 w-4.5 shrink-0 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-2.5">
          <div className="text-xs">
            <p className="font-bold text-slate-900 truncate">{userProfile?.name}</p>
            <p className="text-slate-500">{t.roles[effectiveRole]}</p>
          </div>
          <button
            type="button"
            onClick={() => setShareQrOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 min-h-[40px]"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>{lang === 'mr' ? 'QR ने अ‍ॅप शेअर करा' : 'Share App QR'}</span>
          </button>
          <button
            type="button"
            onClick={() => void downloadUserGuidePdf()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100 min-h-[40px]"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>{t.common.userGuidePdf}</span>
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 min-h-[40px]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t.auth.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="md:pl-64">
        {/* Top Bar (Compact 52px on mobile, crisp 3-zone header) */}
        <header className="sticky top-0 z-20 bg-blue-900 text-white shadow-xs">
          <div className="mx-auto flex h-[52px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
            <div className="min-w-0">
              <span className="block truncate text-sm font-extrabold tracking-tight sm:text-base">
                {currentTabTitle}
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <PWAInstallButton lang={lang} variant="header" />
              <button
                type="button"
                onClick={() => setShareQrOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-white/10 p-2 sm:px-2.5 sm:py-1.5 text-xs font-semibold text-white hover:bg-white/20 min-h-[36px] min-w-[36px] whitespace-nowrap"
                title={lang === 'mr' ? 'QR कोडने शेअर करा' : 'Share via QR'}
                aria-label={lang === 'mr' ? 'QR कोडने शेअर करा' : 'Share via QR'}
              >
                <QrCode className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">{lang === 'mr' ? 'QR शेअर' : 'QR'}</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center justify-center rounded-lg border border-white/25 bg-white/10 p-2 text-white hover:bg-white/20 min-h-[36px] min-w-[36px]"
                title={
                  isDark
                    ? lang === 'mr'
                      ? 'लाईट मोड'
                      : 'Light Mode'
                    : lang === 'mr'
                    ? 'डार्क मोड'
                    : 'Dark Mode'
                }
                aria-label={
                  isDark
                    ? lang === 'mr'
                      ? 'लाईट मोड सुरू करा'
                      : 'Switch to light mode'
                    : lang === 'mr'
                    ? 'डार्क मोड सुरू करा'
                    : 'Switch to dark mode'
                }
              >
                {isDark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={toggleLanguage}
                className="inline-flex items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2 sm:px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 min-h-[36px] whitespace-nowrap"
              >
                <Languages className="h-3.5 w-3.5 shrink-0" />
                <span>{lang === 'mr' ? 'EN' : 'मराठी'}</span>
              </button>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="inline-flex items-center justify-center rounded-lg border border-white/25 bg-white/10 p-2 text-white hover:bg-white/20 md:hidden min-h-[36px] min-w-[36px]"
                title={t.auth.logout}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Workspace Sub-toolbar (below header, keeps top bar clean) */}
        <div className="border-b border-slate-200 bg-white px-4 py-2 sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-2">
              <CompanyLogo size="xs" />
              <span className="font-semibold text-slate-900">{t.companyName}</span>
              <span aria-hidden="true">·</span>
              <span>{t.roles[effectiveRole]}</span>
              <button
                type="button"
                onClick={() => void downloadUserGuidePdf()}
                className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-800 hover:bg-blue-100 md:hidden"
              >
                <BookOpen className="h-3 w-3" />
                <span>{t.common.userGuidePdf}</span>
              </button>
            </div>

            {(isBootstrappedAdmin || userProfile?.role === 'admin') && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500">
                  {lang === 'mr' ? 'रोल व्ह्यू:' : 'Role View:'}
                </span>
                {(['admin', 'manager', 'staff'] as UserRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      const nextPreview = r === 'admin' ? null : r;
                      setPreviewRole(nextPreview);
                      const nextCanAccessReports =
                        r === 'admin' ||
                        (r === 'manager'
                          ? rolePermissions.manager.canAccessReports
                          : rolePermissions.staff.canAccessReports);
                      if (!nextCanAccessReports && activeTab === 'reports_settings') {
                        setActiveTab('dashboard');
                      }
                    }}
                    className={`rounded-md px-2 py-1 text-[11px] font-bold capitalize transition-colors ${
                      effectiveRole === r
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Admin Pending User Approval Alert */}
        {(isBootstrappedAdmin || userProfile?.role === 'admin') && pendingUsersCount > 0 && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 sm:px-6">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-amber-900">
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  {lang === 'mr'
                    ? `${pendingUsersCount} नवीन लॉगिन विनंती Admin मंजुरीच्या प्रतीक्षेत आहे`
                    : `${pendingUsersCount} new sign-in request(s) waiting for Admin approval`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPreviewRole(null);
                  setActiveTab('reports_settings');
                  setTimeout(() => {
                    document
                      .getElementById('user-approval-panel')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 120);
                }}
                className="rounded-lg bg-amber-700 px-3 py-1 text-[11px] font-bold text-white hover:bg-amber-800"
              >
                {lang === 'mr' ? 'आता मंजूर करा →' : 'Review & Approve →'}
              </button>
            </div>
          </div>
        )}

        {/* Admin/Manager Pending Expense Entries Alert */}
        {effectivePermissions.canApproveReject && pendingEntriesCount > 0 && activeTab !== 'dashboard' && (
          <div className="border-b border-blue-200 bg-blue-50 px-4 py-2 sm:px-6">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-blue-900">
                <Bell className="h-4 w-4 shrink-0 text-blue-700" />
                <span>
                  {lang === 'mr'
                    ? `${pendingEntriesCount} खर्चाच्या नोंदी Admin / Manager मंजुरीच्या प्रतीक्षेत (Pending) आहेत`
                    : `${pendingEntriesCount} Pending expense entr${pendingEntriesCount === 1 ? 'y' : 'ies'} awaiting Admin/Manager approval`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="rounded-lg bg-blue-700 px-3 py-1 text-[11px] font-bold text-white hover:bg-blue-800"
              >
                {lang === 'mr' ? 'डॅशबोर्डवर मंजूर करा →' : 'Review on Dashboard →'}
              </button>
            </div>
          </div>
        )}

        {/* Page Viewport */}
        <main className="mx-auto max-w-7xl px-3.5 py-5 pb-24 sm:px-6 md:pb-8">
          {syncError && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              <span>{syncError}</span>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg bg-red-700 px-3 py-1 text-[11px] font-bold text-white hover:bg-red-800"
              >
                {lang === 'mr' ? 'रीलोड करा' : 'Reload'}
              </button>
            </div>
          )}
          {activeTab === 'dashboard' && (
            <DashboardScreen
              lang={lang}
              permissions={effectivePermissions}
              electrical={visibleElectrical}
              fuel={visibleFuel}
              officeIt={visibleOfficeIt}
              materials={materials}
              vehicles={vehicles}
              dailyStatuses={dailyStatuses}
              onApproveReject={handleApproveReject}
              onDeleteEntry={handleDeleteEntry}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'electrical' && (
            <ElectricalScreen
              lang={lang}
              permissions={effectivePermissions}
              currentUserName={userProfile?.name || ''}
              entries={visibleElectrical}
              materials={materials}
              staffMembers={staffMembers}
              onAddEntry={handleAddElectrical}
              onAddMaterial={handleAddMaterial}
              onApproveReject={(id, st) => handleApproveReject('electrical_purchase', id, st)}
              onDeleteEntry={(id) => handleDeleteEntry('electrical_purchase', id)}
            />
          )}

          {activeTab === 'fuel' && (
            <FuelScreen
              lang={lang}
              permissions={effectivePermissions}
              vehicles={vehicles}
              entries={visibleFuel}
              onAddEntry={handleAddFuel}
              onAddVehicle={handleAddVehicle}
              onApproveReject={(id, st) => handleApproveReject('fuel_expenses', id, st)}
              onDeleteEntry={(id) => handleDeleteEntry('fuel_expenses', id)}
            />
          )}

          {activeTab === 'office_it' && (
            <OfficeItScreen
              lang={lang}
              permissions={effectivePermissions}
              entries={visibleOfficeIt}
              materials={materials}
              staffMembers={staffMembers}
              onAddEntry={handleAddOfficeIt}
              onAddMaterial={handleAddMaterial}
              onApproveReject={(id, st) => handleApproveReject('office_it_stock', id, st)}
              onDeleteEntry={(id) => handleDeleteEntry('office_it_stock', id)}
            />
          )}

          {activeTab === 'vahan_ahwal' && (
            <VahanAhwalScreen
              lang={lang}
              canUpdateStatus={effectivePermissions.canUpdateVahanAhwal}
              vehicles={vehicles}
              dailyStatuses={dailyStatuses}
              onSaveVehicleStatus={handleSaveVehicleDailyStatus}
              onBatchSaveVehicleStatuses={handleBatchSaveVehicleStatuses}
            />
          )}

          {activeTab === 'reports_settings' && canOpenReportsSettings && (
            <ReportsSettingsScreen
              lang={lang}
              role={effectiveRole}
              permissions={effectivePermissions}
              rolePermissions={rolePermissions}
              vehicles={vehicles}
              staffMembers={staffMembers}
              materials={materials}
              usersList={usersList}
              electrical={electrical}
              fuel={fuel}
              officeIt={officeIt}
              dailyStatuses={dailyStatuses}
              onAddVehicle={handleAddVehicle}
              onDeleteVehicle={handleDeleteVehicle}
              onAddStaff={handleAddStaff}
              onAddMaterial={handleAddMaterial}
              onUpdateUserRole={handleUpdateUserRole}
              onToggleUserApproval={handleToggleUserApproval}
              onUpdateRolePermissions={handleUpdateRolePermissions}
              onClearSampleExpenses={handleClearSampleExpenses}
              onClearAllExpenses={handleClearAllExpenses}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (compact <= 58px height) */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe md:hidden">
        <div
          className={`grid h-[58px] items-center ${
            navItems.length === 6 ? 'grid-cols-6' : 'grid-cols-5'
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex h-full flex-col items-center justify-center px-1 transition-colors ${
                  active ? 'text-blue-700' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="mt-0.5 max-w-full truncate text-[10px] font-semibold tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-4 top-16 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      {shareQrOpen && <ShareAppQrModal lang={lang} onClose={() => setShareQrOpen(false)} />}
      <OfflineIndicator lang={lang} />
    </div>
  );
}
