import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  ElectricalPurchase,
  FuelExpense,
  Language,
  MaterialItem,
  OfficeItStock,
  StaffMember,
  UserProfile,
  Vehicle,
  VehicleDailyStatus,
} from '../types';
import { generateSettingsAndManualPdf, generateUserGuidePdf } from './settingsManualPdf';

export function downloadVahanAhwalPdf(
  date: string,
  bikeLive: VehicleDailyStatus[],
  tempoLive: VehicleDailyStatus[],
  notUpdated: VehicleDailyStatus[],
  totalFleet: number,
  lang: Language
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const liveTotal = bikeLive.length + tempoLive.length;

  doc.setFillColor(30, 58, 138);
  doc.rect(10, 8, 277, 18, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text('JAY GANESH MANOHAR PRIVATE LTD - VAHAN AHWAL REPORT', 14, 16);
  doc.setFontSize(10);
  doc.text(
    `Date: ${date}   |   Live Vahane: ${liveTotal} (Bike ${bikeLive.length} + Tempo ${tempoLive.length})   |   Aj Update Naslele: ${notUpdated.length}   |   Ekun Tafa: ${totalFleet}`,
    14,
    22.5
  );

  const mapRows = (rows: VehicleDailyStatus[]) =>
    rows.map((r, i) => [
      String(i + 1),
      r.vehicleNumber,
      r.type,
      r.model,
      r.driver || '-',
      r.hasGps ? (lang === 'mr' ? 'Hoy' : 'Yes') : (lang === 'mr' ? 'Nahi' : 'No'),
      String(r.km),
      r.lastUpdate || '-',
      r.city || '-',
      r.address || '-',
      r.status,
    ]);

  const columns = [
    'A.Kr',
    'Vahan Kramank',
    'Prakar',
    'Model',
    'Driver / Shevra',
    'GPS',
    'Antar (KM)',
    'Shevtse Update',
    'Shahar',
    'Patta',
    'Sthiti',
  ];

  const renderSection = (title: string, rows: VehicleDailyStatus[], startY: number) => {
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.text(title, 10, startY);
    autoTable(doc, {
      startY: startY + 2,
      head: [columns],
      body: mapRows(rows),
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 1.8 },
      headStyles: { fillColor: [29, 78, 216], textColor: 255, fontStyle: 'bold' },
      didParseCell: (hookData) => {
        if (hookData.section === 'body' && hookData.column.index === 10) {
          const val = String(hookData.cell.raw || '');
          if (val === 'Chalu') {
            hookData.cell.styles.fillColor = [220, 252, 231];
            hookData.cell.styles.textColor = [22, 101, 52];
            hookData.cell.styles.fontStyle = 'bold';
          } else if (val === 'Thamblele') {
            hookData.cell.styles.fillColor = [254, 226, 226];
            hookData.cell.styles.textColor = [153, 27, 27];
            hookData.cell.styles.fontStyle = 'bold';
          } else {
            hookData.cell.styles.fillColor = [254, 243, 199];
            hookData.cell.styles.textColor = [146, 64, 14];
            hookData.cell.styles.fontStyle = 'bold';
          }
        }
      },
      margin: { left: 10, right: 10 },
    });
    return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  };

  let nextY = 32;
  nextY = renderSection(`Table 1: Bike - ${bikeLive.length} Vahane (Live)`, bikeLive, nextY);
  if (nextY > 165) {
    doc.addPage();
    nextY = 14;
  }
  nextY = renderSection(`Table 2: Tempo - ${tempoLive.length} Vahane (Live)`, tempoLive, nextY);
  if (nextY > 165) {
    doc.addPage();
    nextY = 14;
  }
  renderSection(`Table 3: Aj Update Naslele Vahane - ${notUpdated.length}`, notUpdated, nextY);

  doc.save(`Vahan-Ahwal-${date}.pdf`);
}

export function downloadMonthlyExpensePdf(
  fromDate: string,
  toDate: string,
  electrical: ElectricalPurchase[],
  fuel: FuelExpense[],
  officeIt: OfficeItStock[]
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const elecSum = electrical.reduce((s, e) => s + e.totalAmount, 0);
  const fuelSum = fuel.reduce((s, f) => s + f.totalAmount, 0);
  const offSum = officeIt.reduce((s, o) => s + o.totalAmount, 0);
  const grand = elecSum + fuelSum + offSum;

  doc.setFillColor(30, 58, 138);
  doc.rect(10, 8, 190, 20, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text('JAY GANESH MANOHAR PRIVATE LTD - EXPENSE REPORT', 14, 16);
  doc.setFontSize(9.5);
  doc.text(
    `Period: ${fromDate || 'All'} to ${toDate || 'All'}  |  Grand Total: Rs. ${grand.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
    14,
    23
  );

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text(
    `Electrical: Rs. ${elecSum.toFixed(2)}   |   Petrol/Diesel: Rs. ${fuelSum.toFixed(2)}   |   Office & IT: Rs. ${offSum.toFixed(2)}`,
    12,
    35
  );

  autoTable(doc, {
    startY: 40,
    head: [['Date', 'Category', 'Details / Vehicle', 'Staff / Driver', 'Mode', 'Status', 'Amount (Rs.)']],
    body: [
      ...electrical.map((e) => [
        e.date,
        'Electrical',
        `${e.materialName} (${e.supplierName})`,
        e.staffName,
        e.paymentMode,
        e.status,
        e.totalAmount.toFixed(2),
      ]),
      ...fuel.map((f) => [
        f.date,
        `Fuel (${f.fuelType})`,
        `${f.vehicleNumber} · ${f.litres}L`,
        f.driverName,
        f.paymentMode,
        f.status,
        f.totalAmount.toFixed(2),
      ]),
      ...officeIt.map((o) => [
        o.date,
        o.category,
        `${o.itemName} (${o.shopName || '-'})`,
        o.assignedTo || '-',
        o.paymentMode,
        o.status,
        o.totalAmount.toFixed(2),
      ]),
    ],
    styles: { fontSize: 8 },
    headStyles: { fillColor: [29, 78, 216], textColor: 255 },
    margin: { left: 10, right: 10 },
  });

  doc.save(`JMPL-Expense-Report-${fromDate || 'all'}.pdf`);
}

export async function downloadSettingsPdf(
  vehicles: Vehicle[],
  staffMembers: StaffMember[],
  materials: MaterialItem[],
  usersList: UserProfile[],
  isAdmin: boolean
): Promise<void> {
  await generateSettingsAndManualPdf(vehicles, staffMembers, materials, usersList, isAdmin);
}

export async function downloadUserGuidePdf(): Promise<void> {
  await generateUserGuidePdf();
}

// ============================================================
// Zero-dependency multi-sheet .xlsx OOXML writer
// ============================================================
function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(idx: number): string {
  let s = '';
  let n = idx + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function buildWorksheetXml(rows: (string | number)[][]): string {
  const rowXml = rows
    .map((row, rIdx) => {
      const cells = row
        .map((val, cIdx) => {
          const ref = `${colLetter(cIdx)}${rIdx + 1}`;
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}" t="n"><v>${val}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(String(val ?? ''))}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowXml}</sheetData></worksheet>`;
}

function crc32Bytes(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZipBlob(files: { name: string; content: string }[]): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32Bytes(dataBytes);

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    localParts.push(local, dataBytes);
    centralParts.push(central);
    offset += local.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd] as BlobPart[], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function exportExpensesToExcel(
  electrical: ElectricalPurchase[],
  fuel: FuelExpense[],
  officeIt: OfficeItStock[],
  dailyStatuses: VehicleDailyStatus[]
) {
  const sheets: { name: string; rows: (string | number)[][] }[] = [
    {
      name: 'Electrical',
      rows: [
        ['Date', 'Staff', 'Supplier', 'Material', 'Qty', 'Unit', 'Rate', 'Total (Rs)', 'Bill No', 'Payment Mode', 'Status', 'Remark'],
        ...electrical.map((e) => [
          e.date,
          e.staffName,
          e.supplierName,
          e.materialName,
          e.quantity,
          e.unit,
          e.ratePerUnit,
          e.totalAmount,
          e.billNumber || '',
          e.paymentMode,
          e.status,
          e.remark || '',
        ]),
      ],
    },
    {
      name: 'Petrol_Diesel',
      rows: [
        ['DateTime', 'Vehicle No', 'Type', 'Fuel Type', 'Driver', 'Prev KM', 'Current KM', 'Litres', 'Rate', 'Total (Rs)', 'Mileage (km/L)', 'Pump', 'Location', 'Payment Mode', 'Status'],
        ...fuel.map((f) => [
          f.dateTime,
          f.vehicleNumber,
          f.vehicleType,
          f.fuelType,
          f.driverName,
          f.previousKm,
          f.currentKm,
          f.litres,
          f.ratePerLitre,
          f.totalAmount,
          f.mileage,
          f.pumpName,
          f.location || '',
          f.paymentMode,
          f.status,
        ]),
      ],
    },
    {
      name: 'Office_IT',
      rows: [
        ['Date', 'Category', 'Item', 'Qty', 'Rate', 'Total (Rs)', 'Shop', 'Bill No', 'Payment Mode', 'Warranty Till', 'Assigned To', 'Status'],
        ...officeIt.map((o) => [
          o.date,
          o.category,
          o.itemName,
          o.quantity,
          o.rate,
          o.totalAmount,
          o.shopName || '',
          o.billNo || '',
          o.paymentMode,
          o.warrantyTillDate || '',
          o.assignedTo || '',
          o.status,
        ]),
      ],
    },
    {
      name: 'Vahan_Ahwal',
      rows: [
        ['Sr No', 'Vehicle No', 'Type', 'Model', 'Driver', 'GPS', 'KM', 'Last Update', 'City', 'Address', 'Status'],
        ...dailyStatuses.map((v, i) => [
          i + 1,
          v.vehicleNumber,
          v.type,
          v.model,
          v.driver,
          v.hasGps ? 'Yes' : 'No',
          v.km,
          v.lastUpdate,
          v.city,
          v.address,
          v.status,
        ]),
      ],
    },
  ];

  const files: { name: string; content: string }[] = [
    {
      name: '[Content_Types].xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${sheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n  ')}
</Types>`,
    },
    {
      name: '_rels/.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    },
    {
      name: 'xl/workbook.xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheets
      .map(
        (s, i) =>
          `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join('\n    ')}
  </sheets>
</workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('\n  ')}
</Relationships>`,
    },
    ...sheets.map((s, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      content: buildWorksheetXml(s.rows),
    })),
  ];

  const blob = createZipBlob(files);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `JMPL-Kharcha-Report-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildWhatsAppSummaryText(
  date: string,
  bikeLive: VehicleDailyStatus[],
  tempoLive: VehicleDailyStatus[],
  notUpdated: VehicleDailyStatus[],
  totalFleet: number,
  lang: Language
): string {
  const chaluCount = [...bikeLive, ...tempoLive].filter((v) => v.status === 'Chalu').length;
  const stoppedCount = [...bikeLive, ...tempoLive].filter((v) => v.status === 'Thamblele').length;

  if (lang === 'mr') {
    return [
      `*जय गणेश मनोहर प्रा. लि. - वाहन अहवाल (${date})*`,
      `• एकूण लाईव्ह वाहने: ${bikeLive.length + tempoLive.length} (Bike ${bikeLive.length} + Tempo ${tempoLive.length})`,
      `• चालू (Green): ${chaluCount} | थांबलेले (Red): ${stoppedCount}`,
      `• आज अपडेट नसलेले: ${notUpdated.length}`,
      `• एकूण ताफा: ${totalFleet}`,
    ].join('\n');
  }
  return [
    `*Jay Ganesh Manohar Private Ltd - Vahan Ahwal (${date})*`,
    `• Live Vehicles: ${bikeLive.length + tempoLive.length} (Bike ${bikeLive.length} + Tempo ${tempoLive.length})`,
    `• Chalu (Green): ${chaluCount} | Thamblele (Red): ${stoppedCount}`,
    `• Not Updated Today: ${notUpdated.length}`,
    `• Total Fleet: ${totalFleet}`,
  ].join('\n');
}

function escapeCsvCell(value: string | number | boolean): string {
  let str = String(value ?? '');
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(str) && !/^-\d+(\.\d+)?$/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadVahanAhwalCsv(
  date: string,
  rows: VehicleDailyStatus[],
  lang: Language
): void {
  const headers = [
    'Sr. No',
    'Date',
    'Vehicle Number',
    'Type',
    'Model',
    'Driver',
    'GPS',
    'Distance (KM)',
    'Last Update',
    'City',
    'Address',
    'Status',
  ];

  const csvRows = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r, index) =>
      [
        index + 1,
        r.date || date,
        r.vehicleNumber,
        r.type,
        r.model,
        r.driver || '-',
        r.hasGps ? (lang === 'mr' ? 'होय' : 'Yes') : (lang === 'mr' ? 'नाही' : 'No'),
        r.km,
        r.lastUpdate || '-',
        r.city || '-',
        r.address || '-',
        r.status,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  const csvContent = '\uFEFF' + csvRows.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Vahan-Ahwal-${date}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

