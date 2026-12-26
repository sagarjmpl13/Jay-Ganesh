import { formatCoords, type GpsStampData } from './gpsLocation';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const next = `${current} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, 2);
}

/**
 * Burns a GPS Map Camera stamp (Location Address, Lat/Long, Accuracy, Date & Time, Company Tag)
 * cleanly onto the bottom of the captured photo canvas.
 */
export function drawGpsStampOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  gps: GpsStampData,
  extraTag?: string
) {
  const scale = Math.max(0.65, Math.min(1.15, width / 800));
  const margin = Math.round(14 * scale);
  const padX = Math.round(14 * scale);
  const padY = Math.round(11 * scale);
  const pinSize = Math.round(44 * scale);

  const fontTitle = `700 ${Math.round(16 * scale)}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
  const fontMono = `600 ${Math.round(13.5 * scale)}px "JetBrains Mono", monospace`;
  const fontSub = `500 ${Math.round(13 * scale)}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;

  const cardW = width - margin * 2;
  const textMaxW = cardW - padX * 2 - pinSize - Math.round(12 * scale);

  ctx.font = fontTitle;
  const addrLines = wrapCanvasText(
    ctx,
    gps.address || (gps.city ? gps.city : 'Location Captured'),
    textMaxW
  );

  const lineH1 = Math.round(20 * scale);
  const lineH2 = Math.round(18 * scale);
  const cardH = padY * 2 + addrLines.length * lineH1 + lineH2 * 2 + Math.round(8 * scale);
  const cardX = margin;
  const cardY = Math.max(margin, height - cardH - margin);

  // Dark translucent card background
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.beginPath();
  const r = Math.round(10 * scale);
  ctx.moveTo(cardX + r, cardY);
  ctx.lineTo(cardX + cardW - r, cardY);
  ctx.quadraticCurveTo(cardX + cardW, cardY, cardX + cardW, cardY + r);
  ctx.lineTo(cardX + cardW, cardY + cardH - r);
  ctx.quadraticCurveTo(cardX + cardW, cardY + cardH, cardX + cardW - r, cardY + cardH);
  ctx.lineTo(cardX + r, cardY + cardH);
  ctx.quadraticCurveTo(cardX, cardY + cardH, cardX, cardY + cardH - r);
  ctx.lineTo(cardX, cardY + r);
  ctx.quadraticCurveTo(cardX, cardY, cardX + r, cardY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = Math.max(1, scale);
  ctx.stroke();

  // Left GPS Pin Badge
  const badgeX = cardX + padX;
  const badgeY = cardY + Math.round((cardH - pinSize) / 2);
  ctx.fillStyle = gps.status === 'resolved' ? '#059669' : '#d97706';
  ctx.beginPath();
  ctx.arc(badgeX + pinSize / 2, badgeY + pinSize / 2, pinSize / 2, 0, Math.PI * 2);
  ctx.fill();

  // Map Pin silhouette inside badge
  const cx = badgeX + pinSize / 2;
  const cy = badgeY + pinSize / 2;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy - Math.round(3 * scale), Math.round(8 * scale), Math.PI, 0, false);
  ctx.lineTo(cx, cy + Math.round(12 * scale));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = gps.status === 'resolved' ? '#059669' : '#d97706';
  ctx.beginPath();
  ctx.arc(cx, cy - Math.round(3 * scale), Math.round(3.2 * scale), 0, Math.PI * 2);
  ctx.fill();

  // Text lines
  const textX = badgeX + pinSize + Math.round(12 * scale);
  let ty = cardY + padY + Math.round(15 * scale);

  ctx.fillStyle = '#ffffff';
  ctx.font = fontTitle;
  for (const line of addrLines) {
    ctx.fillText(line, textX, ty);
    ty += lineH1;
  }

  ctx.fillStyle = '#fbbf24';
  ctx.font = fontMono;
  const coordLine =
    gps.latitude !== null && gps.longitude !== null
      ? `${formatCoords(gps.latitude, gps.longitude)}${gps.accuracyMeters ? ` (±${gps.accuracyMeters}m)` : ''}`
      : formatCoords(null, null);
  ctx.fillText(coordLine, textX, ty + Math.round(2 * scale), textMaxW);
  ty += lineH2;

  ctx.fillStyle = '#cbd5e1';
  ctx.font = fontSub;
  const tagPart = extraTag ? ` · ${extraTag}` : '';
  const metaLine = `${gps.capturedAtText}  |  JMPL${tagPart}`;
  ctx.fillText(metaLine, textX, ty + Math.round(4 * scale), textMaxW);

  ctx.restore();
}

export function stampAndCompressCanvas(
  canvas: HTMLCanvasElement,
  gps?: GpsStampData | null,
  extraTag?: string
): string {
  const ctx = canvas.getContext('2d');
  if (ctx && gps) {
    drawGpsStampOnCanvas(ctx, canvas.width, canvas.height, gps, extraTag);
  }

  let quality = 0.76;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  while (dataUrl.length > 160000 && quality > 0.3) {
    quality -= 0.08;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }
  return dataUrl;
}

/**
 * Compresses an uploaded/captured image into a crisp JPEG data URL (<= 160KB),
 * optionally burning a GPS + Date/Time watermark stamp onto it so bills,
 * odometers, and vehicle number plates retain verifiable location & time metadata.
 */
export async function compressImageFile(
  file: File,
  gps?: GpsStampData | null,
  extraTag?: string
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(stampAndCompressCanvas(canvas, gps, extraTag));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
