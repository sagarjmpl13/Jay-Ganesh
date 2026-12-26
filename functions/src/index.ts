import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineSecret, defineString } from 'firebase-functions/params';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import nodemailer from 'nodemailer';

const FIRESTORE_DATABASE_ID = 'ai-studio-67c1b926-0abf-4c46-9221-69756bf3c058';

// Secrets configured via Firebase CLI:
// firebase functions:secrets:set SMTP_HOST
// firebase functions:secrets:set SMTP_PORT
// firebase functions:secrets:set SMTP_USER
// firebase functions:secrets:set SMTP_PASS
const smtpHostSecret = defineSecret('SMTP_HOST');
const smtpPortSecret = defineSecret('SMTP_PORT');
const smtpUserSecret = defineSecret('SMTP_USER');
const smtpPassSecret = defineSecret('SMTP_PASS');

const adminAlertEmailParam = defineString('ADMIN_ALERT_EMAIL', {
  default: 'sagarjmpl13@gmail.com',
});

const appUrlParam = defineString('APP_URL', {
  default: 'https://ais-pre-4qxjmgjcrcmbe4p7nfpbhn-1007654335634.asia-southeast1.run.app',
});

const adminApp = getApps().length ? getApp() : initializeApp();
const db = getFirestore(adminApp, FIRESTORE_DATABASE_ID);

type EntryCategory = 'Electrical' | 'Fuel' | 'Office/IT';

interface PendingAlertPayload {
  docId: string;
  category: EntryCategory;
  categoryMarathi: string;
  date: string;
  submittedBy: string;
  title: string;
  details: string;
  totalAmount: number;
  paymentMode: string;
  remark?: string;
}

function escapeHtml(value: unknown): string {
  const str = String(value ?? '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeAppUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Fallback below
  }
  return 'https://ais-pre-4qxjmgjcrcmbe4p7nfpbhn-1007654335634.asia-southeast1.run.app';
}

function formatInr(amount: unknown): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '0';
  return Math.round(num).toLocaleString('en-IN');
}

async function getAdminRecipientEmails(): Promise<string[]> {
  const recipients = new Set<string>();
  const primaryEmail = adminAlertEmailParam.value().trim().toLowerCase();
  if (primaryEmail) {
    recipients.add(primaryEmail);
  }

  try {
    const adminSnap = await db
      .collection('users')
      .where('role', '==', 'admin')
      .where('approved', '==', true)
      .get();

    for (const docSnap of adminSnap.docs) {
      const email = docSnap.get('email');
      if (typeof email === 'string' && email.includes('@')) {
        recipients.add(email.trim().toLowerCase());
      }
    }
  } catch (err) {
    logger.warn('Could not query extra admin emails from Firestore; using primary admin email.', err);
  }

  return Array.from(recipients);
}

async function sendPendingApprovalEmail(payload: PendingAlertPayload): Promise<void> {
  const smtpHost = smtpHostSecret.value().trim();
  const smtpPortRaw = smtpPortSecret.value().trim();
  const smtpUser = smtpUserSecret.value().trim();
  const smtpPass = smtpPassSecret.value().trim();

  if (!smtpHost || !smtpUser || !smtpPass) {
    logger.error('SMTP secrets are missing. Configure SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS.');
    return;
  }

  const smtpPort = Number(smtpPortRaw || '587');
  const secure = smtpPort === 465;

  const recipients = await getAdminRecipientEmails();
  if (recipients.length === 0) {
    logger.warn('No admin recipient email addresses found; skipping alert.', { docId: payload.docId });
    return;
  }

  const appUrl = safeAppUrl(appUrlParam.value());
  const formattedAmount = formatInr(payload.totalAmount);

  const subject = `[Approval Required] ${payload.category} - ₹${formattedAmount} (${payload.submittedBy})`;

  const textLines = [
    'Jay Ganesh Manohar Private Ltd - Admin Approval Alert',
    'नवीन खर्चाची नोंद Admin मंजुरीसाठी Pending आहे.',
    '',
    `Category / विभाग: ${payload.category} (${payload.categoryMarathi})`,
    `Entry ID: ${payload.docId}`,
    `Date / तारीख: ${payload.date}`,
    `Submitted By / नोंदवणारा: ${payload.submittedBy}`,
    `Item / तपशील: ${payload.title}`,
    `Details: ${payload.details}`,
    `Payment Mode: ${payload.paymentMode}`,
    `Total Amount / रक्कम: ₹${formattedAmount}`,
    ...(payload.remark ? [`Remark / टीप: ${payload.remark}`] : []),
    '',
    `Review & Approve in Dashboard: ${appUrl}`,
  ];

  const html = `
    <div style="font-family: Arial, sans-serif; background:#f8fafc; padding:24px; color:#0f172a;">
      <div style="max-width:580px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; overflow:hidden;">
        <div style="background:#1e3a8a; color:#ffffff; padding:18px 22px;">
          <div style="font-size:12px; opacity:0.85; font-weight:700;">JAY GANESH MANOHAR PRIVATE LTD</div>
          <div style="font-size:18px; font-weight:800; margin-top:4px;">Admin Approval Required · मंजुरी आवश्यक</div>
        </div>
        <div style="padding:20px 22px; font-size:14px; line-height:1.5;">
          <p style="margin:0 0 14px;">
            A new <strong>Pending</strong> entry has been submitted in <strong>${escapeHtml(payload.category)}</strong>
            (${escapeHtml(payload.categoryMarathi)}) and is hidden from Dashboard &amp; Reports until approved.
          </p>
          <table style="width:100%; border-collapse:collapse; font-size:13px; border:1px solid #e2e8f0;">
            <tr>
              <td style="padding:9px 12px; background:#f8fafc; border-bottom:1px solid #e2e8f0; font-weight:700; width:38%;">Category / विभाग</td>
              <td style="padding:9px 12px; border-bottom:1px solid #e2e8f0;">${escapeHtml(payload.category)} (${escapeHtml(payload.categoryMarathi)})</td>
            </tr>
            <tr>
              <td style="padding:9px 12px; background:#f8fafc; border-bottom:1px solid #e2e8f0; font-weight:700;">Date / तारीख</td>
              <td style="padding:9px 12px; border-bottom:1px solid #e2e8f0;">${escapeHtml(payload.date)}</td>
            </tr>
            <tr>
              <td style="padding:9px 12px; background:#f8fafc; border-bottom:1px solid #e2e8f0; font-weight:700;">Submitted By / नाव</td>
              <td style="padding:9px 12px; border-bottom:1px solid #e2e8f0;">${escapeHtml(payload.submittedBy)}</td>
            </tr>
            <tr>
              <td style="padding:9px 12px; background:#f8fafc; border-bottom:1px solid #e2e8f0; font-weight:700;">Item / तपशील</td>
              <td style="padding:9px 12px; border-bottom:1px solid #e2e8f0;"><strong>${escapeHtml(payload.title)}</strong><br/><span style="color:#475569;">${escapeHtml(payload.details)}</span></td>
            </tr>
            <tr>
              <td style="padding:9px 12px; background:#f8fafc; border-bottom:1px solid #e2e8f0; font-weight:700;">Payment Mode</td>
              <td style="padding:9px 12px; border-bottom:1px solid #e2e8f0;">${escapeHtml(payload.paymentMode)}</td>
            </tr>
            <tr>
              <td style="padding:9px 12px; background:#f8fafc; border-bottom:1px solid #e2e8f0; font-weight:700;">Total Amount / एकूण</td>
              <td style="padding:9px 12px; border-bottom:1px solid #e2e8f0; font-size:16px; font-weight:800; color:#b45309;">₹${escapeHtml(formattedAmount)}</td>
            </tr>
            ${
              payload.remark
                ? `<tr>
                    <td style="padding:9px 12px; background:#f8fafc; font-weight:700;">Remark / टीप</td>
                    <td style="padding:9px 12px;">${escapeHtml(payload.remark)}</td>
                  </tr>`
                : ''
            }
          </table>

          <div style="margin-top:20px;">
            <a href="${escapeHtml(appUrl)}" style="display:inline-block; background:#15803d; color:#ffffff; text-decoration:none; font-weight:700; padding:11px 18px; border-radius:8px;">
              Open Dashboard to Approve / Reject →
            </a>
          </div>
          <p style="margin:16px 0 0; font-size:11px; color:#64748b;">
            Entry ID: ${escapeHtml(payload.docId)}
          </p>
        </div>
      </div>
    </div>
  `;

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: Number.isFinite(smtpPort) ? smtpPort : 587,
    secure,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  await transporter.sendMail({
    from: `"JMPL Expense Manager" <${smtpUser}>`,
    to: recipients.join(', '),
    subject,
    text: textLines.join('\n'),
    html,
  });

  logger.info('Sent Pending approval alert email', {
    category: payload.category,
    docId: payload.docId,
    recipientsCount: recipients.length,
  });
}

const TRIGGER_SECRETS = [smtpHostSecret, smtpPortSecret, smtpUserSecret, smtpPassSecret];

export const onElectricalPendingCreated = onDocumentCreated(
  {
    document: 'electrical_purchase/{docId}',
    database: FIRESTORE_DATABASE_ID,
    secrets: TRIGGER_SECRETS,
  },
  async (event) => {
    const data = event.data?.data();
    if (!data || data.status !== 'Pending') return;

    await sendPendingApprovalEmail({
      docId: event.params.docId,
      category: 'Electrical',
      categoryMarathi: 'इलेक्ट्रिकल खरेदी',
      date: String(data.date || '-'),
      submittedBy: String(data.staffName || 'Staff'),
      title: `${String(data.materialName || 'Material')} (${String(data.quantity ?? 0)} ${String(data.unit || '')})`,
      details: `Supplier: ${String(data.supplierName || '-')}`,
      totalAmount: Number(data.totalAmount || 0),
      paymentMode: String(data.paymentMode || '-'),
      remark: typeof data.remark === 'string' && data.remark.trim() ? data.remark.trim() : undefined,
    });
  }
);

export const onFuelPendingCreated = onDocumentCreated(
  {
    document: 'fuel_expenses/{docId}',
    database: FIRESTORE_DATABASE_ID,
    secrets: TRIGGER_SECRETS,
  },
  async (event) => {
    const data = event.data?.data();
    if (!data || data.status !== 'Pending') return;

    await sendPendingApprovalEmail({
      docId: event.params.docId,
      category: 'Fuel',
      categoryMarathi: 'पेट्रोल / डिझेल खर्च',
      date: String(data.dateTime || data.date || '-'),
      submittedBy: String(data.driverName || 'Driver'),
      title: `${String(data.vehicleNumber || '-')} · ${String(data.fuelType || '')} (${String(data.litres ?? 0)} L)`,
      details: `Pump: ${String(data.pumpName || '-')} · KM: ${String(data.previousKm ?? 0)} → ${String(data.currentKm ?? 0)}`,
      totalAmount: Number(data.totalAmount || 0),
      paymentMode: String(data.paymentMode || '-'),
      remark: typeof data.remark === 'string' && data.remark.trim() ? data.remark.trim() : undefined,
    });
  }
);

export const onOfficeItPendingCreated = onDocumentCreated(
  {
    document: 'office_it_stock/{docId}',
    database: FIRESTORE_DATABASE_ID,
    secrets: TRIGGER_SECRETS,
  },
  async (event) => {
    const data = event.data?.data();
    if (!data || data.status !== 'Pending') return;

    await sendPendingApprovalEmail({
      docId: event.params.docId,
      category: 'Office/IT',
      categoryMarathi: 'ऑफिस व आयटी स्टॉक',
      date: String(data.date || '-'),
      submittedBy: String(data.assignedTo || 'Office Staff'),
      title: `${String(data.itemName || 'Item')} (x${String(data.quantity ?? 0)}) [${String(data.category || 'Office')}]`,
      details: `Shop: ${String(data.shopName || '-')}`,
      totalAmount: Number(data.totalAmount || 0),
      paymentMode: String(data.paymentMode || '-'),
      remark: typeof data.remark === 'string' && data.remark.trim() ? data.remark.trim() : undefined,
    });
  }
);
