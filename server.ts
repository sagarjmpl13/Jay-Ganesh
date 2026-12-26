import express from 'express';
import fs from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import 'dotenv/config';

interface FirebaseConfigFile {
  projectId?: string;
}

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let firebaseProjectId = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const raw = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as FirebaseConfigFile;
    firebaseProjectId = (raw.projectId || '').trim();
  } catch {
    firebaseProjectId = '';
  }
}

const adminApp =
  getApps().length > 0
    ? getApp()
    : initializeApp(firebaseProjectId ? { projectId: firebaseProjectId } : undefined);

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

function normalizeVehicleNo(raw: unknown): string {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 24);
}

function normalizeVehicleType(raw: unknown): 'Bike' | 'Tempo' | 'JCB' {
  const val = String(raw ?? '').toLowerCase();
  if (val.includes('jcb')) return 'JCB';
  if (val.includes('tempo') || val.includes('eicher') || val.includes('bolero') || val.includes('pickup')) {
    return 'Tempo';
  }
  return 'Bike';
}

function normalizeStatus(raw: unknown): 'Chalu' | 'Thamblele' | 'Mahiti Nahi' {
  const val = String(raw ?? '').toLowerCase().trim();
  if (
    val.includes('chalu') ||
    val.includes('running') ||
    val.includes('moving') ||
    val.includes('live') ||
    val.includes('active') ||
    val.includes('चालू')
  ) {
    return 'Chalu';
  }
  if (
    val.includes('thamb') ||
    val.includes('stop') ||
    val.includes('idle') ||
    val.includes('park') ||
    val.includes('halt') ||
    val.includes('off') ||
    val.includes('थांब')
  ) {
    return 'Thamblele';
  }
  return 'Mahiti Nahi';
}

async function startServer() {
  const app = express();
  const httpServer = createHttpServer(app);
  const PORT = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/vahan-ahwal/extract', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!idToken) {
        res.status(401).json({ error: 'Authentication required. Please sign in again.' });
        return;
      }

      try {
        await getAuth(adminApp).verifyIdToken(idToken);
      } catch {
        res.status(401).json({ error: 'Invalid or expired session token. Please sign in again.' });
        return;
      }

      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const body = (req.body || {}) as {
        imageBase64?: unknown;
        mimeType?: unknown;
        selectedDate?: unknown;
        knownVehicles?: unknown;
      };

      const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const rawMime = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : 'image/jpeg';
      const selectedDate = typeof body.selectedDate === 'string' ? body.selectedDate.trim() : '';

      if (!rawBase64 || rawBase64.length > 10_000_000) {
        res.status(400).json({ error: 'Please upload a valid report image under 8 MB.' });
        return;
      }

      const mimeType = ALLOWED_MIME_TYPES.has(rawMime)
        ? rawMime === 'image/jpg'
          ? 'image/jpeg'
          : rawMime
        : 'image/jpeg';

      const knownList = Array.isArray(body.knownVehicles)
        ? body.knownVehicles
            .slice(0, 60)
            .map((v) => {
              const item = v as Record<string, unknown>;
              return `${String(item.vehicleNumber || '')} (${String(item.type || '')} - ${String(item.model || '')}, Driver: ${String(item.driver || '')})`;
            })
            .join('\n')
        : '';

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = [
        'Extract the daily vehicle GPS status report (Vahan Ahwal) from this image.',
        selectedDate ? `Target report date context: ${selectedDate}.` : '',
        knownList
          ? `Master fleet reference (match vehicle numbers cleanly without spaces):\n${knownList}`
          : '',
        'Rules:',
        '1. Return every vehicle row visible in the image (whether running/Chalu, stopped/Thamblele, or not updated/Mahiti Nahi).',
        '2. Normalize vehicleNumber without spaces/hyphens (e.g., MH04KN4441).',
        '3. Map status strictly to one of: "Chalu", "Thamblele", or "Mahiti Nahi".',
        '4. Map type strictly to one of: "Bike", "Tempo", or "JCB".',
        '5. Extract numeric km (0 if missing), boolean hasGps, driver name, model, lastUpdate timestamp/string, city, and address.',
        '6. If a report date is shown in the image header (e.g. DD/MM/YYYY or YYYY-MM-DD), convert it to YYYY-MM-DD in reportDate; otherwise return empty string.',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: rawBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          systemInstruction:
            'You are a precise fleet data extraction assistant for Jay Ganesh Manohar Private Ltd. Read tabular GPS screenshots, WhatsApp vehicle reports, or printed sheets in English or Marathi and return exact structured JSON.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reportDate: {
                type: Type.STRING,
                description: 'Report date in YYYY-MM-DD format if visible, else empty string.',
              },
              vehicles: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    vehicleNumber: { type: Type.STRING },
                    type: { type: Type.STRING },
                    model: { type: Type.STRING },
                    driver: { type: Type.STRING },
                    hasGps: { type: Type.BOOLEAN },
                    km: { type: Type.NUMBER },
                    lastUpdate: { type: Type.STRING },
                    city: { type: Type.STRING },
                    address: { type: Type.STRING },
                    status: { type: Type.STRING },
                  },
                  required: ['vehicleNumber', 'status'],
                },
              },
            },
            required: ['vehicles'],
          },
        },
      });

      const jsonText = (response.text || '{}').trim();
      const parsed = JSON.parse(jsonText) as {
        reportDate?: unknown;
        vehicles?: Array<Record<string, unknown>>;
      };

      const rawReportDate = typeof parsed.reportDate === 'string' ? parsed.reportDate.trim() : '';
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(rawReportDate) ? rawReportDate : '';

      const deduped = new Map<
        string,
        {
          vehicleNumber: string;
          type: 'Bike' | 'Tempo' | 'JCB';
          model: string;
          driver: string;
          hasGps: boolean;
          km: number;
          lastUpdate: string;
          city: string;
          address: string;
          status: 'Chalu' | 'Thamblele' | 'Mahiti Nahi';
        }
      >();

      for (const item of Array.isArray(parsed.vehicles) ? parsed.vehicles : []) {
        const vehicleNumber = normalizeVehicleNo(item.vehicleNumber);
        if (vehicleNumber.length < 4) continue;

        const kmRaw = Number(item.km);
        const km = Number.isFinite(kmRaw) && kmRaw >= 0 ? Math.round(kmRaw * 10) / 10 : 0;

        deduped.set(vehicleNumber, {
          vehicleNumber,
          type: normalizeVehicleType(item.type),
          model: String(item.model ?? '').trim().slice(0, 80),
          driver: String(item.driver ?? '').trim().slice(0, 100),
          hasGps: typeof item.hasGps === 'boolean' ? item.hasGps : true,
          km,
          lastUpdate: String(item.lastUpdate ?? '').trim().slice(0, 40),
          city: String(item.city ?? '').trim().slice(0, 80) || '-',
          address: String(item.address ?? '').trim().slice(0, 240) || '-',
          status: normalizeStatus(item.status),
        });
      }

      res.json({
        reportDate: validDate,
        vehicles: Array.from(deduped.values()),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to extract vehicle report from image.';
      const status = msg.includes('403') || msg.includes('PERMISSION_DENIED')
        ? 403
        : msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')
        ? 429
        : 500;
      res.status(status).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    app.get('/dev-sw.js', (_req, res) => {
      res.type('application/javascript');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
        self.addEventListener('install', () => self.skipWaiting());
        self.addEventListener('activate', (event) => {
          event.waitUntil((async () => {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
            await self.registration.unregister();
            const clients = await self.clients.matchAll({ type: 'window' });
            for (const client of clients) client.navigate(client.url);
          })());
        });
      `);
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
