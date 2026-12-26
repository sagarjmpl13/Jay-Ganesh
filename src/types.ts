export type Language = 'mr' | 'en';

export type UserRole = 'admin' | 'manager' | 'staff';

export type TabId =
  | 'dashboard'
  | 'electrical'
  | 'fuel'
  | 'office_it'
  | 'vahan_ahwal'
  | 'reports_settings';

export type ExpenseStatus = 'Pending' | 'Approved' | 'Rejected';

export type VehicleType = 'Bike' | 'Tempo' | 'JCB';

export type VehicleStatus = 'Chalu' | 'Thamblele' | 'Mahiti Nahi';

export interface UserProfile {
  uid: string;
  name: string;
  email?: string;
  phone?: string;
  role: UserRole;
  approved?: boolean;
  workspaceId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffMember {
  id: string;
  name: string;
  roleTitle: 'Admin' | 'Manager' | 'Staff' | 'Driver';
  assignedVehicle?: string;
  active: boolean;
  workspaceId: string;
  createdByUid: string;
  createdAt?: unknown;
}

export interface Vehicle {
  id: string;
  vehicleNumber: string;
  type: VehicleType;
  model: string;
  driver: string;
  hasGps: boolean;
  lastKm: number;
  workspaceId: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MaterialItem {
  id: string;
  category: 'Electrical' | 'Office' | 'IT';
  name: string;
  defaultUnit?: string;
  workspaceId: string;
  createdByUid: string;
  createdAt?: unknown;
}

export interface ElectricalPurchase {
  id: string;
  date: string;
  staffName: string;
  supplierName: string;
  materialName: string;
  quantity: number;
  unit: 'Mtr' | 'Pcs' | 'Box' | 'Kg' | 'Roll';
  ratePerUnit: number;
  totalAmount: number;
  billNumber?: string;
  paymentMode: 'Cash' | 'UPI' | 'Bank' | 'Udhar';
  remark?: string;
  billPhoto: string;
  status: ExpenseStatus;
  approvedBy?: string;
  workspaceId: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FuelExpense {
  id: string;
  dateTime: string;
  date: string;
  vehicleNumber: string;
  vehicleType: VehicleType;
  fuelType: 'Petrol' | 'Diesel' | 'EV';
  driverName: string;
  previousKm: number;
  currentKm: number;
  litres: number;
  ratePerLitre: number;
  totalAmount: number;
  mileage: number;
  pumpName: string;
  location?: string;
  paymentMode: 'Cash' | 'UPI' | 'Fleet Card' | 'Udhar';
  odometerPhoto: string;
  vehiclePhoto: string;
  receiptPhoto?: string;
  remark?: string;
  status: ExpenseStatus;
  approvedBy?: string;
  workspaceId: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OfficeItStock {
  id: string;
  date: string;
  category: 'Office' | 'IT';
  itemName: string;
  quantity: number;
  rate: number;
  totalAmount: number;
  shopName?: string;
  billNo?: string;
  paymentMode: 'Cash' | 'UPI' | 'Bank' | 'Udhar';
  billPhoto: string;
  warrantyTillDate?: string;
  assignedTo?: string;
  remark?: string;
  status: ExpenseStatus;
  approvedBy?: string;
  workspaceId: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VehicleDailyStatus {
  id: string;
  vehicleNumber: string;
  type: VehicleType;
  model: string;
  driver: string;
  date: string;
  hasGps: boolean;
  km: number;
  lastUpdate: string;
  city: string;
  address: string;
  status: VehicleStatus;
  workspaceId: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RolePermissionSet {
  canViewAllEntries: boolean;
  canApproveReject: boolean;
  canDeleteEntries: boolean;
  canAccessReports: boolean;
  canManageCatalog: boolean;
  canUpdateVahanAhwal: boolean;
}

export interface WorkspaceRolePermissions {
  id: string;
  workspaceId: string;
  manager: RolePermissionSet;
  staff: RolePermissionSet;
  updatedByUid?: string;
  updatedAt?: unknown;
}

export const ADMIN_FULL_PERMISSIONS: RolePermissionSet = {
  canViewAllEntries: true,
  canApproveReject: true,
  canDeleteEntries: true,
  canAccessReports: true,
  canManageCatalog: true,
  canUpdateVahanAhwal: true,
};

export const DEFAULT_ROLE_PERMISSIONS: WorkspaceRolePermissions = {
  id: 'jmpl',
  workspaceId: 'jmpl',
  manager: {
    canViewAllEntries: true,
    canApproveReject: true,
    canDeleteEntries: true,
    canAccessReports: true,
    canManageCatalog: true,
    canUpdateVahanAhwal: true,
  },
  staff: {
    canViewAllEntries: false,
    canApproveReject: false,
    canDeleteEntries: false,
    canAccessReports: false,
    canManageCatalog: false,
    canUpdateVahanAhwal: true,
  },
};

