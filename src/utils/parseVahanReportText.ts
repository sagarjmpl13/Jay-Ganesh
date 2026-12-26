import type { Vehicle, VehicleStatus, VehicleType } from '../types';

export interface ParsedVahanRow {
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
}

export interface ParsedVahanResult {
  reportDate: string;
  vehicles: ParsedVahanRow[];
}

function normalizeVehicleNo(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);
}

const VEHICLE_NO_REGEX = /\b([A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{0,3}[\s-]?\d{3,4})\b/i;

function extractVehicleNoFromText(text: string): string {
  const match = text.match(VEHICLE_NO_REGEX);
  if (!match) return '';
  return normalizeVehicleNo(match[1]);
}

function normalizeStatus(raw: string): VehicleStatus {
  const val = raw.toLowerCase().trim();
  if (!val) return 'Chalu';
  if (
    val.includes('mahiti') ||
    val.includes('no data') ||
    val.includes('no info') ||
    val.includes('not updat') ||
    val.includes('no update') ||
    val.includes('offline') ||
    val.includes('inactive') ||
    val.includes('disconnect') ||
    val.includes('माहिती नाही') ||
    val.includes('अपडेट नाही')
  ) {
    return 'Mahiti Nahi';
  }
  if (
    val.includes('thamb') ||
    val.includes('stop') ||
    val.includes('idle') ||
    val.includes('park') ||
    val.includes('halt') ||
    val === 'off' ||
    val.includes('ignition off') ||
    val.includes('थांब')
  ) {
    return 'Thamblele';
  }
  if (
    val.includes('chalu') ||
    val.includes('run') ||
    val.includes('mov') ||
    val.includes('live') ||
    val.includes('active') ||
    val === 'on' ||
    val.includes('ignition on') ||
    val.includes('चालू')
  ) {
    return 'Chalu';
  }
  return 'Chalu';
}

function normalizeType(raw: string): VehicleType {
  const val = raw.toLowerCase();
  if (val.includes('jcb')) return 'JCB';
  if (
    val.includes('tempo') ||
    val.includes('eicher') ||
    val.includes('bolero') ||
    val.includes('pickup') ||
    val.includes('truck')
  ) {
    return 'Tempo';
  }
  return 'Bike';
}

function parseBoolGps(raw: string, fallback: boolean): boolean {
  const val = raw.toLowerCase().trim();
  if (!val) return fallback;
  if (val === 'no' || val === 'nahi' || val === 'false' || val === '0' || val === 'नाही' || val === 'off') {
    return false;
  }
  if (val === 'yes' || val === 'hoy' || val === 'true' || val === '1' || val === 'होय' || val === 'on') {
    return true;
  }
  return fallback;
}

function parseKmNumber(raw: string): number {
  const cleaned = raw.replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  if (!cleaned) return 0;
  const num = Number(cleaned[0]);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 10) / 10 : 0;
}

function detectDateInText(text: string): string {
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];
  const dmyMatch = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  if (dmyMatch) {
    const dd = dmyMatch[1].padStart(2, '0');
    const mm = dmyMatch[2].padStart(2, '0');
    const yyyy = dmyMatch[3];
    if (Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) {
      return `${yyyy}-${mm}-${dd}`;
    }
  }
  return '';
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  if (delimiter === '\t') {
    return line.split('\t').map((cell) => cell.trim());
  }
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

type ColumnKey =
  | 'vehicleNumber'
  | 'type'
  | 'model'
  | 'driver'
  | 'gps'
  | 'km'
  | 'lastUpdate'
  | 'city'
  | 'address'
  | 'status';

function mapHeaderToKey(header: string): ColumnKey | null {
  const h = header.toLowerCase().trim();
  if (!h) return null;
  if (
    h.includes('vehicle no') ||
    h.includes('vehicle number') ||
    h.includes('veh no') ||
    h.includes('reg') ||
    h.includes('vahan') ||
    h.includes('वाहन क्रमांक') ||
    h.includes('क्रमांक') ||
    h === 'vehicle'
  ) {
    return 'vehicleNumber';
  }
  if (h.includes('type') || h.includes('prakar') || h.includes('प्रकार')) return 'type';
  if (h.includes('model') || h.includes('मॉडेल')) return 'model';
  if (h.includes('driver') || h.includes('चालक')) return 'driver';
  if (h === 'gps' || h.includes('gps')) return 'gps';
  if (h.includes('km') || h.includes('distance') || h.includes('odometer') || h.includes('अंतर')) return 'km';
  if (h.includes('update') || h.includes('time') || h.includes('shevt') || h.includes('वेळ')) return 'lastUpdate';
  if (h.includes('city') || h.includes('town') || h.includes('shahar') || h.includes('शहर')) return 'city';
  if (h.includes('address') || h.includes('location') || h.includes('patta') || h.includes('पत्ता')) return 'address';
  if (
    h.includes('status') ||
    h.includes('sthiti') ||
    h.includes('state') ||
    h.includes('ignition') ||
    h.includes('स्थिती')
  ) {
    return 'status';
  }
  return null;
}

export function parseVahanReportText(
  rawText: string,
  knownVehicles: Vehicle[]
): ParsedVahanResult {
  const text = rawText.replace(/^\uFEFF/, '').trim();
  if (!text) {
    return { reportDate: '', vehicles: [] };
  }

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const reportDate = detectDateInText(lines.slice(0, 4).join(' '));
  const fleetMap = new Map(knownVehicles.map((v) => [normalizeVehicleNo(v.vehicleNumber), v]));
  const deduped = new Map<string, ParsedVahanRow>();

  // Determine delimiter if tabular
  const tabLines = lines.filter((l) => l.includes('\t')).length;
  const commaLines = lines.filter((l) => l.includes(',')).length;
  const semiLines = lines.filter((l) => l.includes(';')).length;
  const pipeLines = lines.filter((l) => l.includes('|')).length;

  let delimiter: string | null = null;
  if (tabLines >= 1 && tabLines >= commaLines) delimiter = '\t';
  else if (commaLines >= 1) delimiter = ',';
  else if (semiLines >= 1) delimiter = ';';
  else if (pipeLines >= 1) delimiter = '|';

  let columnMap: (ColumnKey | null)[] | null = null;
  let startIndex = 0;

  if (delimiter && lines.length >= 2) {
    const firstCells = splitDelimitedLine(lines[0], delimiter);
    const mappedHeader = firstCells.map(mapHeaderToKey);
    const matchedHeaders = mappedHeader.filter(Boolean).length;
    if (matchedHeaders >= 2) {
      columnMap = mappedHeader;
      startIndex = 1;
    } else if (lines.length >= 3) {
      // Check line 1 in case line 0 is a title banner like "JMPL Vahan Ahwal 2026-11-25"
      const secondCells = splitDelimitedLine(lines[1], delimiter);
      const mappedSecond = secondCells.map(mapHeaderToKey);
      if (mappedSecond.filter(Boolean).length >= 2) {
        columnMap = mappedSecond;
        startIndex = 2;
      }
    }
  }

  for (let i = startIndex; i < lines.length; i += 1) {
    const line = lines[i];

    if (delimiter && columnMap) {
      const cells = splitDelimitedLine(line, delimiter);
      const record: Partial<Record<ColumnKey, string>> = {};
      columnMap.forEach((key, idx) => {
        if (key && idx < cells.length) {
          record[key] = cells[idx];
        }
      });

      const vNo = extractVehicleNoFromText(record.vehicleNumber || line);
      if (vNo.length < 4) continue;

      const master = fleetMap.get(vNo);
      const statusText = record.status || '';
      const status = statusText
        ? normalizeStatus(statusText)
        : normalizeStatus(line);

      const kmVal = record.km ? parseKmNumber(record.km) : 0;
      const addressVal = (record.address || '').trim().slice(0, 240);
      const cityVal = (record.city || '').trim().slice(0, 80);

      deduped.set(vNo, {
        vehicleNumber: master?.vehicleNumber || vNo,
        type: master?.type || normalizeType(record.type || record.model || ''),
        model: (record.model || master?.model || 'Vehicle').trim().slice(0, 80),
        driver: (record.driver || master?.driver || '').trim().slice(0, 100),
        hasGps: parseBoolGps(record.gps || '', master?.hasGps ?? true),
        km: kmVal,
        lastUpdate: (record.lastUpdate || '').trim().slice(0, 40),
        city: cityVal || '-',
        address: addressVal || (cityVal ? cityVal : '-'),
        status,
      });
      continue;
    }

    // Headerless delimited or free-form text line
    const parts = delimiter
      ? splitDelimitedLine(line, delimiter)
      : line.split(/\s+-\s+|\s{2,}/).map((p) => p.trim()).filter(Boolean);

    const vNo = extractVehicleNoFromText(line);
    if (vNo.length < 4) continue;

    const master = fleetMap.get(vNo);
    let status: VehicleStatus = normalizeStatus(line);
    let km = 0;
    let city = '-';
    let address = '-';
    let lastUpdate = '';
    let driver = master?.driver || '';

    for (const part of parts) {
      const lower = part.toLowerCase();
      if (extractVehicleNoFromText(part) === vNo && part.length <= 20) continue;
      if (
        /^(chalu|running|moving|live|thamblele|stopped|idle|parked|halt|mahiti nahi|not updated|offline|चालू|थांबलेले|माहिती नाही)$/i.test(
          part.trim()
        )
      ) {
        status = normalizeStatus(part);
        continue;
      }
      if (/\bkm\b/i.test(lower) || /^\d+(?:\.\d+)?$/.test(part.trim())) {
        const parsed = parseKmNumber(part);
        if (parsed > 0 && parsed < 50000) {
          km = parsed;
        }
        continue;
      }
      if (/\d{1,2}:\d{2}/.test(part)) {
        lastUpdate = part.slice(0, 40);
        continue;
      }
      if (city === '-' && part.length > 1 && part.length <= 40) {
        city = part.slice(0, 80);
      } else if (address === '-' && part.length > 2) {
        address = part.slice(0, 240);
      } else if (!driver && part.length > 2 && part.length <= 50) {
        driver = part.slice(0, 100);
      }
    }

    if (km === 0) {
      const kmInline = line.match(/(\d+(?:\.\d+)?)\s*km\b/i);
      if (kmInline) {
        km = parseKmNumber(kmInline[1]);
      }
    }

    deduped.set(vNo, {
      vehicleNumber: master?.vehicleNumber || vNo,
      type: master?.type || normalizeType(line),
      model: master?.model || 'Vehicle',
      driver,
      hasGps: master?.hasGps ?? true,
      km,
      lastUpdate,
      city,
      address: address !== '-' ? address : city,
      status,
    });
  }

  return {
    reportDate,
    vehicles: Array.from(deduped.values()),
  };
}

export function buildSampleVahanCsvTemplate(vehicles: Vehicle[]): string {
  const header = 'Vehicle No,Type,Model,Driver,GPS,KM,Last Update,City,Address,Status';
  const rows = vehicles.slice(0, 5).map(
    (v, idx) =>
      `${v.vehicleNumber},${v.type},"${v.model}","${v.driver}",${v.hasGps ? 'Yes' : 'No'},${
        idx === 0 ? 48 : idx === 1 ? 32 : 0
      },18:30,Thane,"Wagle Estate, Thane",${idx < 2 ? 'Chalu' : 'Thamblele'}`
  );
  return `${header}\n${rows.join('\n')}`;
}
