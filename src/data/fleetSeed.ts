import type {
  ElectricalPurchase,
  FuelExpense,
  MaterialItem,
  OfficeItStock,
  StaffMember,
  Vehicle,
  VehicleDailyStatus,
} from '../types';

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentDateTimeLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

function makeSampleSvgPhoto(title: string, line1: string, line2: string, bg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300">
    <rect width="480" height="300" fill="${bg}" rx="12"/>
    <rect x="20" y="20" width="440" height="260" fill="#ffffff" stroke="#cbd5e1" stroke-width="2" rx="8"/>
    <rect x="20" y="20" width="440" height="52" fill="#1e3a8a" rx="8"/>
    <text x="36" y="52" font-family="sans-serif" font-size="18" font-weight="bold" fill="#ffffff">${title}</text>
    <text x="36" y="114" font-family="sans-serif" font-size="16" font-weight="bold" fill="#0f172a">${line1}</text>
    <text x="36" y="148" font-family="monospace" font-size="15" fill="#334155">${line2}</text>
    <text x="36" y="248" font-family="sans-serif" font-size="12" fill="#64748b">Jay Ganesh Manohar Private Ltd · Verified Sample</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEFAULT_FLEET_VEHICLES: Omit<Vehicle, 'createdByUid' | 'createdAt'>[] = [
  // BIKE - 12 Primary + 7 Extra = 19 Bikes
  { id: 'veh_MH04KN4441', vehicleNumber: 'MH04KN4441', type: 'Bike', model: 'Shine 125', driver: 'Rajesh Patil', hasGps: true, lastKm: 42180, workspaceId: 'jmpl' },
  { id: 'veh_MH05DW7023', vehicleNumber: 'MH05DW7023', type: 'Bike', model: 'Hero Splendor', driver: 'Santosh Shinde', hasGps: true, lastKm: 38450, workspaceId: 'jmpl' },
  { id: 'veh_MH04LR3903', vehicleNumber: 'MH04LR3903', type: 'Bike', model: 'Honda Shine', driver: 'Mahesh Jadhav', hasGps: true, lastKm: 29110, workspaceId: 'jmpl' },
  { id: 'veh_MH05DP7497', vehicleNumber: 'MH05DP7497', type: 'Bike', model: 'Bajaj Platina', driver: 'Ganesh Pawar', hasGps: true, lastKm: 51200, workspaceId: 'jmpl' },
  { id: 'veh_MH04LP1793', vehicleNumber: 'MH04LP1793', type: 'Bike', model: 'Honda Shine', driver: 'Vikas Kale', hasGps: true, lastKm: 33490, workspaceId: 'jmpl' },
  { id: 'veh_MH02DB6671', vehicleNumber: 'MH02DB6671', type: 'Bike', model: 'Hero HF Deluxe', driver: 'Prakash Sawant', hasGps: true, lastKm: 47820, workspaceId: 'jmpl' },
  { id: 'veh_MH02DF5058', vehicleNumber: 'MH02DF5058', type: 'Bike', model: 'Honda Shine', driver: 'Deepak More', hasGps: true, lastKm: 25640, workspaceId: 'jmpl' },
  { id: 'veh_MH04MS5981', vehicleNumber: 'MH04MS5981', type: 'Bike', model: 'Shine 125', driver: 'Nilesh Deshmukh', hasGps: true, lastKm: 18420, workspaceId: 'jmpl' },
  { id: 'veh_MH04MS5188', vehicleNumber: 'MH04MS5188', type: 'Bike', model: 'Shine 125', driver: 'Amol Kadam', hasGps: true, lastKm: 19340, workspaceId: 'jmpl' },
  { id: 'veh_MH04MV1955', vehicleNumber: 'MH04MV1955', type: 'Bike', model: 'Shine 100', driver: 'Suresh Ghadge', hasGps: true, lastKm: 14210, workspaceId: 'jmpl' },
  { id: 'veh_MH47P3748', vehicleNumber: 'MH47P3748', type: 'Bike', model: 'Shine (Paful Vasai)', driver: 'Paful Vasai', hasGps: true, lastKm: 31800, workspaceId: 'jmpl' },
  { id: 'veh_MH05DP7498Z', vehicleNumber: 'MH05DP7498Z', type: 'Bike', model: 'Honda Shine', driver: 'Ramesh Bhosale', hasGps: true, lastKm: 27900, workspaceId: 'jmpl' },
  // Extra Bikes (7 to make 19 total bikes)
  { id: 'veh_MH04LR2984', vehicleNumber: 'MH04LR2984', type: 'Bike', model: 'Bike', driver: 'Akash Jadhav', hasGps: false, lastKm: 35600, workspaceId: 'jmpl' },
  { id: 'veh_MH04LR2983', vehicleNumber: 'MH04LR2983', type: 'Bike', model: 'Bike', driver: 'Sachin Salunkhe', hasGps: false, lastKm: 34120, workspaceId: 'jmpl' },
  { id: 'veh_MH47P3748AA', vehicleNumber: 'MH47P3748AA', type: 'Bike', model: 'Shine', driver: 'Kiran Mane', hasGps: false, lastKm: 21500, workspaceId: 'jmpl' },
  { id: 'veh_MH04NA6936', vehicleNumber: 'MH04NA6936', type: 'Bike', model: 'Activa', driver: 'Swapnil Rane', hasGps: false, lastKm: 16400, workspaceId: 'jmpl' },
  { id: 'veh_MH05EZ3948', vehicleNumber: 'MH05EZ3948', type: 'Bike', model: 'Ola Bike', driver: 'Rohit Tawde', hasGps: false, lastKm: 9850, workspaceId: 'jmpl' },
  { id: 'veh_MH04LD3002', vehicleNumber: 'MH04LD3002', type: 'Bike', model: 'Pleasure Scooty', driver: 'Pravin Chavan', hasGps: false, lastKm: 22310, workspaceId: 'jmpl' },
  { id: 'veh_MH04KN4442', vehicleNumber: 'MH04KN4442', type: 'Bike', model: 'Shine 125 (Reserve)', driver: 'Sunil Patil', hasGps: false, lastKm: 12100, workspaceId: 'jmpl' },

  // TEMPO - 13 Vehicles
  { id: 'veh_MH05DK9775', vehicleNumber: 'MH05DK9775', type: 'Tempo', model: 'Eicher', driver: 'Balasaheb Gaikwad', hasGps: true, lastKm: 118400, workspaceId: 'jmpl' },
  { id: 'veh_MH05EL4767', vehicleNumber: 'MH05EL4767', type: 'Tempo', model: 'Eicher', driver: 'Sanjay Shelke', hasGps: true, lastKm: 94320, workspaceId: 'jmpl' },
  { id: 'veh_MH05EL0885', vehicleNumber: 'MH05EL0885', type: 'Tempo', model: 'Eicher', driver: 'Dinesh Suryawanshi', hasGps: true, lastKm: 102650, workspaceId: 'jmpl' },
  { id: 'veh_MH05FJ5132', vehicleNumber: 'MH05FJ5132', type: 'Tempo', model: 'Eicher Pune', driver: 'Vitthal Jagtap', hasGps: true, lastKm: 88740, workspaceId: 'jmpl' },
  { id: 'veh_MH05GA1614', vehicleNumber: 'MH05GA1614', type: 'Tempo', model: 'Bolero Pickup', driver: 'Tushar Bhoir', hasGps: true, lastKm: 64200, workspaceId: 'jmpl' },
  { id: 'veh_MH05GA1613', vehicleNumber: 'MH05GA1613', type: 'Tempo', model: 'Bolero Pickup Navde', driver: 'Nitin Mhatre', hasGps: true, lastKm: 59150, workspaceId: 'jmpl' },
  { id: 'veh_MH05GA4443', vehicleNumber: 'MH05GA4443', type: 'Tempo', model: 'Bolero Pickup', driver: 'Pankaj Patil', hasGps: true, lastKm: 71390, workspaceId: 'jmpl' },
  { id: 'veh_MH05FJ5194', vehicleNumber: 'MH05FJ5194', type: 'Tempo', model: 'Eicher Wheelbase', driver: 'Ashok Thorat', hasGps: true, lastKm: 83420, workspaceId: 'jmpl' },
  { id: 'veh_MH05EL4793', vehicleNumber: 'MH05EL4793', type: 'Tempo', model: 'Eicher Wheelbase', driver: 'Yogesh Kumbhar', hasGps: false, lastKm: 96100, workspaceId: 'jmpl' },
  { id: 'veh_MH05FJ5190', vehicleNumber: 'MH05FJ5190', type: 'Tempo', model: 'Eicher Wheelbase Pune', driver: 'Manoj Shinde', hasGps: false, lastKm: 91880, workspaceId: 'jmpl' },
  { id: 'veh_MH05FJ5971', vehicleNumber: 'MH05FJ5971', type: 'Tempo', model: 'Eicher Tempo', driver: 'Dilip Koli', hasGps: false, lastKm: 77400, workspaceId: 'jmpl' },
  { id: 'veh_MH05FJ6986', vehicleNumber: 'MH05FJ6986', type: 'Tempo', model: 'Eicher Bolero', driver: 'Vinod Nikam', hasGps: false, lastKm: 68900, workspaceId: 'jmpl' },
  { id: 'veh_MH05FV5059', vehicleNumber: 'MH05FV5059', type: 'Tempo', model: 'Eicher Hafda', driver: 'Harishchandra Mali', hasGps: false, lastKm: 54320, workspaceId: 'jmpl' },

  // JCB - 1 Vehicle (Total = 19 Bike + 13 Tempo + 1 JCB = 33 Vahane)
  { id: 'veh_MH05GJ3736', vehicleNumber: 'MH05GJ3736', type: 'JCB', model: 'JCB - Shiravajan', driver: 'Shiravajan Operator', hasGps: false, lastKm: 4120, workspaceId: 'jmpl' },
];

export const DEFAULT_MATERIALS: Omit<MaterialItem, 'createdByUid' | 'createdAt'>[] = [
  // Electrical
  ...['Cable', 'Wire', 'Switch', 'Socket', 'MCB', 'Bulb', 'Tube', 'Fan', 'Pipe', 'Tape', 'Other'].map((name) => ({
    id: `mat_elec_${name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
    category: 'Electrical' as const,
    name,
    defaultUnit: name === 'Cable' || name === 'Wire' || name === 'Pipe' ? 'Mtr' : 'Pcs',
    workspaceId: 'jmpl',
  })),
  // Office
  ...['Paper', 'Pen', 'File', 'Chair', 'Cleaning', 'Tea', 'Water'].map((name) => ({
    id: `mat_office_${name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
    category: 'Office' as const,
    name,
    defaultUnit: 'Pcs',
    workspaceId: 'jmpl',
  })),
  // IT
  ...['Laptop', 'Mouse', 'Keyboard', 'Printer Ink', 'Hard Disk', 'Cable', 'Charger'].map((name) => ({
    id: `mat_it_${name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
    category: 'IT' as const,
    name,
    defaultUnit: 'Pcs',
    workspaceId: 'jmpl',
  })),
];

export const DEFAULT_STAFF: Omit<StaffMember, 'createdByUid' | 'createdAt'>[] = [
  { id: 'staff_sagar', name: 'Sagar Manohar', roleTitle: 'Admin', assignedVehicle: '', active: true, workspaceId: 'jmpl' },
  { id: 'staff_rajesh', name: 'Rajesh Patil', roleTitle: 'Driver', assignedVehicle: 'MH04KN4441', active: true, workspaceId: 'jmpl' },
  { id: 'staff_santosh', name: 'Santosh Shinde', roleTitle: 'Driver', assignedVehicle: 'MH05DW7023', active: true, workspaceId: 'jmpl' },
  { id: 'staff_mahesh', name: 'Mahesh Jadhav', roleTitle: 'Staff', assignedVehicle: 'MH04LR3903', active: true, workspaceId: 'jmpl' },
  { id: 'staff_balasaheb', name: 'Balasaheb Gaikwad', roleTitle: 'Driver', assignedVehicle: 'MH05DK9775', active: true, workspaceId: 'jmpl' },
  { id: 'staff_sanjay', name: 'Sanjay Shelke', roleTitle: 'Driver', assignedVehicle: 'MH05EL4767', active: true, workspaceId: 'jmpl' },
  { id: 'staff_nitin', name: 'Nitin Mhatre', roleTitle: 'Driver', assignedVehicle: 'MH05GA1613', active: true, workspaceId: 'jmpl' },
  { id: 'staff_vikas', name: 'Vikas Kale', roleTitle: 'Manager', assignedVehicle: 'MH04LP1793', active: true, workspaceId: 'jmpl' },
];

export function buildSampleElectricalPurchases(uid: string): Omit<ElectricalPurchase, 'createdAt'>[] {
  const today = todayIsoDate();
  return [
    {
      id: 'elec_sample_1',
      date: today,
      staffName: 'Mahesh Jadhav',
      supplierName: 'Mahalaxmi Electricals, Thane',
      materialName: 'Cable',
      quantity: 120,
      unit: 'Mtr',
      ratePerUnit: 45,
      totalAmount: 5400,
      billNumber: 'ME-4402',
      paymentMode: 'UPI',
      remark: 'Site B panel main line wiring',
      billPhoto: makeSampleSvgPhoto('ELECTRICAL BILL', 'Mahalaxmi Electricals, Thane', 'Cable 120 Mtr x Rs.45 = Rs.5,400', '#eff6ff'),
      status: 'Approved',
      approvedBy: 'Sagar Manohar',
      workspaceId: 'jmpl',
      createdByUid: uid,
    },
    {
      id: 'elec_sample_2',
      date: today,
      staffName: 'Vikas Kale',
      supplierName: 'Shree Ganesh Hardware & Electric',
      materialName: 'MCB',
      quantity: 12,
      unit: 'Pcs',
      ratePerUnit: 260,
      totalAmount: 3120,
      billNumber: 'SGE-881',
      paymentMode: 'Udhar',
      remark: '32A DP MCB for warehouse board',
      billPhoto: makeSampleSvgPhoto('TAX INVOICE', 'Shree Ganesh Hardware & Electric', '12 Pcs MCB x Rs.260 = Rs.3,120', '#fefce8'),
      status: 'Pending',
      workspaceId: 'jmpl',
      createdByUid: uid,
    },
  ];
}

export function buildSampleFuelExpenses(uid: string): Omit<FuelExpense, 'createdAt'>[] {
  const today = todayIsoDate();
  return [
    {
      id: 'fuel_sample_1',
      dateTime: `${today}T09:15`,
      date: today,
      vehicleNumber: 'MH05DK9775',
      vehicleType: 'Tempo',
      fuelType: 'Diesel',
      driverName: 'Balasaheb Gaikwad',
      previousKm: 118120,
      currentKm: 118400,
      litres: 35,
      ratePerLitre: 92.5,
      totalAmount: 3237.5,
      mileage: 8.0,
      pumpName: 'HPCL Highway Pump, Bhiwandi',
      location: 'Bhiwandi Bypass',
      paymentMode: 'Fleet Card',
      odometerPhoto: makeSampleSvgPhoto('ODOMETER READING', 'Vehicle: MH05DK9775', 'ODO: 118,400 KM', '#f0fdf4'),
      vehiclePhoto: makeSampleSvgPhoto('VEHICLE NUMBER PLATE', 'Eicher Tempo', 'PLATE: MH 05 DK 9775', '#eff6ff'),
      receiptPhoto: makeSampleSvgPhoto('FUEL RECEIPT', 'HPCL Highway Pump', '35.0 L Diesel @ 92.50 = Rs.3,237.50', '#f8fafc'),
      remark: 'Pune delivery trip diesel',
      status: 'Approved',
      approvedBy: 'Sagar Manohar',
      workspaceId: 'jmpl',
      createdByUid: uid,
    },
    {
      id: 'fuel_sample_2',
      dateTime: `${today}T10:40`,
      date: today,
      vehicleNumber: 'MH04KN4441',
      vehicleType: 'Bike',
      fuelType: 'Petrol',
      driverName: 'Rajesh Patil',
      previousKm: 41940,
      currentKm: 42180,
      litres: 4.5,
      ratePerLitre: 104.2,
      totalAmount: 468.9,
      mileage: 53.33,
      pumpName: 'IndianOil Kapurbawdi',
      location: 'Thane West',
      paymentMode: 'UPI',
      odometerPhoto: makeSampleSvgPhoto('ODOMETER READING', 'Vehicle: MH04KN4441', 'ODO: 42,180 KM', '#f0fdf4'),
      vehiclePhoto: makeSampleSvgPhoto('VEHICLE NUMBER PLATE', 'Shine 125 Bike', 'PLATE: MH 04 KN 4441', '#eff6ff'),
      remark: 'Daily field inspection',
      status: 'Pending',
      workspaceId: 'jmpl',
      createdByUid: uid,
    },
    {
      id: 'fuel_sample_3',
      dateTime: `${today}T11:20`,
      date: today,
      vehicleNumber: 'MH05GA1614',
      vehicleType: 'Tempo',
      fuelType: 'Diesel',
      driverName: 'Tushar Bhoir',
      previousKm: 63950,
      currentKm: 64200,
      litres: 20,
      ratePerLitre: 92.5,
      totalAmount: 1850,
      mileage: 12.5,
      pumpName: 'BPCL Taloja MIDC',
      location: 'Taloja Phase 2',
      paymentMode: 'Cash',
      odometerPhoto: makeSampleSvgPhoto('ODOMETER READING', 'Vehicle: MH05GA1614', 'ODO: 64,200 KM', '#f0fdf4'),
      vehiclePhoto: makeSampleSvgPhoto('VEHICLE NUMBER PLATE', 'Bolero Pickup', 'PLATE: MH 05 GA 1614', '#eff6ff'),
      remark: 'Navde site material drop',
      status: 'Approved',
      approvedBy: 'Vikas Kale',
      workspaceId: 'jmpl',
      createdByUid: uid,
    },
  ];
}

export function buildSampleOfficeItStock(uid: string): Omit<OfficeItStock, 'createdAt'>[] {
  const today = todayIsoDate();
  return [
    {
      id: 'offit_sample_1',
      date: today,
      category: 'IT',
      itemName: 'Printer Ink',
      quantity: 4,
      rate: 650,
      totalAmount: 2600,
      shopName: 'Prime IT Solutions, Thane',
      billNo: 'PIT-2091',
      paymentMode: 'UPI',
      billPhoto: makeSampleSvgPhoto('IT HARDWARE BILL', 'Prime IT Solutions', '4x Printer Ink @ 650 = Rs.2,600', '#eff6ff'),
      warrantyTillDate: '2027-11-20',
      assignedTo: 'Accounts Desk',
      remark: 'Epson L3250 color set',
      status: 'Approved',
      approvedBy: 'Sagar Manohar',
      workspaceId: 'jmpl',
      createdByUid: uid,
    },
    {
      id: 'offit_sample_2',
      date: today,
      category: 'Office',
      itemName: 'Paper',
      quantity: 10,
      rate: 285,
      totalAmount: 2850,
      shopName: 'Om Stationery Mart',
      billNo: 'OSM-774',
      paymentMode: 'Cash',
      billPhoto: makeSampleSvgPhoto('OFFICE STATIONERY BILL', 'Om Stationery Mart', '10 Reams A4 Paper @ 285 = Rs.2,850', '#fefce8'),
      assignedTo: 'Head Office',
      remark: 'JK Copier 75 GSM A4',
      status: 'Pending',
      workspaceId: 'jmpl',
      createdByUid: uid,
    },
  ];
}

export function buildSampleDailyStatuses(uid: string): Omit<VehicleDailyStatus, 'createdAt'>[] {
  const today = todayIsoDate();
  const cities = ['Thane', 'Bhiwandi', 'Navi Mumbai', 'Vasai', 'Pune', 'Panvel', 'Kalyan', 'Taloja'];
  const addresses = [
    'Wagle Estate Road No 16',
    'Bhiwandi Bypass Highway',
    'Navde Phata MIDC',
    'Vasai East Industrial Area',
    'Chakan MIDC Phase 2',
    'Kalamboli Steel Market',
    'Kalyan Shilphata Road',
    'Taloja MIDC Plot C-42',
  ];

  // Exact match to Photo-style summary:
  // Live: 20 (Bike 12 + Tempo 8), Not Updated: 13 (7 remaining Bikes + 5 remaining Tempos + 1 JCB) => Total 33!
  let bikeCount = 0;
  let tempoCount = 0;

  return DEFAULT_FLEET_VEHICLES.map((v, idx) => {
    let isLive = false;
    if (v.type === 'Bike') {
      bikeCount += 1;
      isLive = bikeCount <= 12;
    } else if (v.type === 'Tempo') {
      tempoCount += 1;
      isLive = tempoCount <= 8;
    }

    const status = isLive
      ? idx % 4 === 3
        ? 'Thamblele'
        : 'Chalu'
      : 'Mahiti Nahi';

    return {
      id: `vds_${v.vehicleNumber}_${today}`,
      vehicleNumber: v.vehicleNumber,
      type: v.type,
      model: v.model,
      driver: v.driver,
      date: today,
      hasGps: isLive ? true : v.hasGps,
      km: isLive ? 42 + ((idx * 17) % 185) : 0,
      lastUpdate: isLive ? `${today} ${String(8 + (idx % 10)).padStart(2, '0')}:${String((idx * 13) % 60).padStart(2, '0')}` : 'Update Nahi',
      city: isLive ? cities[idx % cities.length] : '-',
      address: isLive ? addresses[idx % addresses.length] : 'GPS Offline / Aaj Update Nahi',
      status,
      workspaceId: 'jmpl',
      createdByUid: uid,
    };
  });
}
