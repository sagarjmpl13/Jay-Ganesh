export interface GpsStampData {
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
  address: string;
  city: string;
  capturedAtText: string;
  capturedIso: string;
  timeZoneLabel: string;
  status: 'resolved' | 'denied' | 'unavailable';
}

export function formatGpsTimestamp(date = new Date(), timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZoneName: 'short',
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

export function formatCoords(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null) return 'GPS Coordinates Unavailable';
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `Lat ${Math.abs(lat).toFixed(6)}° ${latDir}  |  Long ${Math.abs(lng).toFixed(6)}° ${lngDir}`;
}

async function reverseGeocode(lat: number, lng: number): Promise<{ address: string; city: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`,
      {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
        },
      }
    );
    if (!res.ok) throw new Error('Geocode failed');
    const data = (await res.json()) as {
      display_name?: string;
      address?: Record<string, string>;
    };
    const addr = data.address || {};
    const city =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.municipality ||
      addr.county ||
      addr.state_district ||
      '';
    const street = [addr.house_number, addr.road || addr.pedestrian || addr.amenity]
      .filter(Boolean)
      .join(' ');
    const area = addr.neighbourhood || addr.suburb || addr.quarter || '';
    const parts = [street, area, city, addr.state, addr.postcode].filter(Boolean);
    const uniqueParts = parts.filter((item, idx) => parts.indexOf(item) === idx);
    const fallbackDisplay = data.display_name
      ? data.display_name.split(',').slice(0, 4).map((s) => s.trim()).join(', ')
      : '';
    return {
      address: uniqueParts.join(', ') || fallbackDisplay || `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
      city: city || area || addr.state || '',
    };
  } catch {
    return {
      address: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
      city: '',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchNetworkTimeByCoord(
  lat: number,
  lng: number
): Promise<{ dateTimeIso?: string; timeZone?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1800);
  try {
    const res = await fetch(
      `https://timeapi.io/api/Time/current/coordinate?latitude=${encodeURIComponent(
        lat
      )}&longitude=${encodeURIComponent(lng)}`,
      { signal: controller.signal, headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return {};
    const json = (await res.json()) as { dateTime?: string; timeZone?: string };
    return { dateTimeIso: json.dateTime, timeZone: json.timeZone };
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}

export async function getCurrentGpsData(): Promise<GpsStampData> {
  const localNow = new Date();
  const defaultTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
  const capturedAtText = formatGpsTimestamp(localNow);
  const capturedIso = localNow.toISOString();

  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return {
      latitude: null,
      longitude: null,
      accuracyMeters: null,
      address: 'GPS Not Supported on Device',
      city: '',
      capturedAtText,
      capturedIso,
      timeZoneLabel: defaultTz,
      status: 'unavailable',
    };
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = Math.round(pos.coords.accuracy);
        const [geo, netTime] = await Promise.all([
          reverseGeocode(lat, lng),
          fetchNetworkTimeByCoord(lat, lng),
        ]);
        const stampDate = netTime.dateTimeIso ? new Date(netTime.dateTimeIso) : new Date();
        const validDate = Number.isNaN(stampDate.getTime()) ? new Date() : stampDate;
        const tz = netTime.timeZone || defaultTz;

        resolve({
          latitude: lat,
          longitude: lng,
          accuracyMeters: acc,
          address: geo.address,
          city: geo.city,
          capturedAtText: formatGpsTimestamp(validDate, netTime.timeZone),
          capturedIso: validDate.toISOString(),
          timeZoneLabel: tz,
          status: 'resolved',
        });
      },
      (err) => {
        const freshNow = new Date();
        resolve({
          latitude: null,
          longitude: null,
          accuracyMeters: null,
          address:
            err.code === err.PERMISSION_DENIED
              ? 'Location Permission Denied (Time Stamped)'
              : 'GPS Signal Unavailable (Time Stamped)',
          city: '',
          capturedAtText: formatGpsTimestamp(freshNow),
          capturedIso: freshNow.toISOString(),
          timeZoneLabel: defaultTz,
          status: err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable',
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 7000,
        maximumAge: 15000,
      }
    );
  });
}
