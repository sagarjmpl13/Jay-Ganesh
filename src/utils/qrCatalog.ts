import QRCode from 'qrcode';

export interface ParsedQrPayload {
  raw: string;
  itemName: string;
  categoryHint?: 'Electrical' | 'Office' | 'IT';
  unitHint?: 'Mtr' | 'Pcs' | 'Box' | 'Kg' | 'Roll';
  entryIdHint?: string;
  billHint?: string;
  searchTerm: string;
}

const VALID_UNITS = new Set(['Mtr', 'Pcs', 'Box', 'Kg', 'Roll']);

function normalizeCategory(rawCat: unknown): 'Electrical' | 'Office' | 'IT' | undefined {
  if (typeof rawCat !== 'string') return undefined;
  const c = rawCat.trim().toLowerCase();
  if (c === 'electrical' || c === 'elec') return 'Electrical';
  if (c === 'office') return 'Office';
  if (c === 'it') return 'IT';
  return undefined;
}

function normalizeUnit(rawUnit: unknown): 'Mtr' | 'Pcs' | 'Box' | 'Kg' | 'Roll' | undefined {
  if (typeof rawUnit !== 'string') return undefined;
  const trimmed = rawUnit.trim();
  if (VALID_UNITS.has(trimmed)) {
    return trimmed as 'Mtr' | 'Pcs' | 'Box' | 'Kg' | 'Roll';
  }
  return undefined;
}

export function parseQrMaterialPayload(rawInput: string): ParsedQrPayload {
  const raw = rawInput.trim();

  // 1) Try structured JSON payload
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const obj = JSON.parse(raw) as Record<string, unknown>;
      const itemName = String(
        obj.name ?? obj.itemName ?? obj.materialName ?? obj.item ?? obj.material ?? ''
      ).trim();
      const entryIdHint =
        typeof obj.id === 'string'
          ? obj.id.trim()
          : typeof obj.entryId === 'string'
          ? obj.entryId.trim()
          : undefined;
      const billHint =
        typeof obj.billNo === 'string'
          ? obj.billNo.trim()
          : typeof obj.billNumber === 'string'
          ? obj.billNumber.trim()
          : undefined;
      const categoryHint = normalizeCategory(obj.category ?? obj.cat);
      const unitHint = normalizeUnit(obj.unit);
      const searchTerm = itemName || entryIdHint || billHint || raw;

      return {
        raw,
        itemName,
        categoryHint,
        unitHint,
        entryIdHint,
        billHint,
        searchTerm,
      };
    } catch {
      // Fall through to delimiter / URL / plain text parsing
    }
  }

  // 2) Try JMPL:Category:Name[:UnitOrId] delimited format
  if (raw.toUpperCase().startsWith('JMPL:')) {
    const parts = raw.split(':').map((p) => p.trim());
    const categoryHint = normalizeCategory(parts[1]);
    const itemName = parts[2] || '';
    const extra = parts[3] || '';
    const unitHint = normalizeUnit(extra);
    const entryIdHint = !unitHint && extra ? extra : undefined;
    return {
      raw,
      itemName,
      categoryHint,
      unitHint,
      entryIdHint,
      searchTerm: itemName || entryIdHint || raw,
    };
  }

  // 3) Try URL query params (e.g. https://.../?item=Laptop&cat=IT&id=offit_...)
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    try {
      const url = new URL(raw);
      const itemName =
        url.searchParams.get('material') ||
        url.searchParams.get('item') ||
        url.searchParams.get('name') ||
        '';
      const categoryHint = normalizeCategory(url.searchParams.get('category') || url.searchParams.get('cat'));
      const unitHint = normalizeUnit(url.searchParams.get('unit'));
      const entryIdHint = url.searchParams.get('id') || undefined;
      if (itemName || entryIdHint) {
        return {
          raw,
          itemName: itemName.trim(),
          categoryHint,
          unitHint,
          entryIdHint,
          searchTerm: itemName.trim() || entryIdHint || raw,
        };
      }
    } catch {
      // Fall through
    }
  }

  // 4) Plain text (either entry ID like elec_... / offit_... or material name like "Cable" / "Laptop")
  const looksLikeEntryId = /^(elec|offit|mat)_[a-zA-Z0-9_-]+$/i.test(raw);
  return {
    raw,
    itemName: looksLikeEntryId ? '' : raw,
    entryIdHint: looksLikeEntryId ? raw : undefined,
    searchTerm: raw,
  };
}

export function buildItemQrValue(params: {
  category: 'Electrical' | 'Office' | 'IT';
  name: string;
  unit?: string;
  entryId?: string;
}): string {
  const payload: Record<string, unknown> = {
    jmpl: 1,
    category: params.category,
    name: params.name,
  };
  if (params.unit) payload.unit = params.unit;
  if (params.entryId) payload.id = params.entryId;
  return JSON.stringify(payload);
}

export async function generateQrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 320,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}
