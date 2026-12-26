import jsPDF from 'jspdf';
import type { MaterialItem, StaffMember, UserProfile, Vehicle } from '../types';

const PAGE_W = 1240;
const PAGE_H = 1754;
const MARGIN_X = 60;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const TOP_START_Y = 78;
const MAX_CONTENT_Y = PAGE_H - 96;

const FONT_SANS = '"Plus Jakarta Sans", "Noto Sans Devanagari", system-ui, -apple-system, sans-serif';
const FONT_MONO = '"JetBrains Mono", "Plus Jakarta Sans", "Noto Sans Devanagari", monospace';

interface BilingualBullet {
  labelMr: string;
  labelEn: string;
  descMr: string;
  descEn: string;
}

class BilingualPdfBuilder {
  private pages: HTMLCanvasElement[] = [];
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private y = TOP_START_Y;
  private todayStr: string;

  constructor(todayStr: string) {
    this.todayStr = todayStr;
    this.startPage(true);
  }

  private startPage(isFirst: boolean) {
    const c = document.createElement('canvas');
    c.width = PAGE_W;
    c.height = PAGE_H;
    const ctx = c.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    this.canvas = c;
    this.ctx = ctx;
    this.pages.push(c);

    if (!isFirst) {
      ctx.fillStyle = '#eff6ff';
      ctx.fillRect(0, 0, PAGE_W, 52);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, 50, PAGE_W, 2);

      ctx.fillStyle = '#1e3a8a';
      ctx.font = `700 17px ${FONT_SANS}`;
      ctx.fillText(
        'जय गणेश मनोहर प्रा. लि. (JMPL)  |  Jay Ganesh Pvt. Ltd.  ·  Settings & Admin Manual',
        MARGIN_X,
        33
      );
      this.y = 84;
    } else {
      this.y = 44;
    }
  }

  private ensureSpace(needed: number) {
    if (this.y + needed > MAX_CONTENT_Y) {
      this.startPage(false);
    }
  }

  private wrapLines(text: string, maxWidth: number, font: string): string[] {
    this.ctx.font = font;
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length === 0) return [''];
    const lines: string[] = [];
    let current = words[0];

    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (this.ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
    return lines;
  }

  private drawRoundedRect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill?: string,
    stroke?: string
  ) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  public drawCoverBanner(
    vehiclesCount: number,
    staffCount: number,
    materialsCount: number,
    customSubtitle?: string,
    customMeta?: string
  ) {
    const ctx = this.ctx;
    this.drawRoundedRect(MARGIN_X, this.y, CONTENT_W, 176, 16, '#1e3a8a');

    ctx.fillStyle = '#93c5fd';
    ctx.font = `700 18px ${FONT_SANS}`;
    ctx.fillText('JAY GANESH MANOHAR PRIVATE LTD  ·  जय गणेश मनोहर प्रा. लि.', MARGIN_X + 32, this.y + 42);

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 30px ${FONT_SANS}`;
    ctx.fillText('Jay Ganesh Pvt. Ltd.', MARGIN_X + 32, this.y + 84);

    ctx.fillStyle = '#dbeafe';
    ctx.font = `600 22px ${FONT_SANS}`;
    ctx.fillText(
      customSubtitle || 'अ‍ॅप सेटिंग्ज, भूमिका व प्रशासकीय मार्गदर्शक (Settings, Roles & Admin Manual)',
      MARGIN_X + 32,
      this.y + 120
    );

    ctx.fillStyle = '#bfdbfe';
    ctx.font = `500 17px ${FONT_MONO}`;
    ctx.fillText(
      customMeta ||
        `Date: ${this.todayStr}   |   Vehicles: ${vehiclesCount}   |   Staff: ${staffCount}   |   Materials: ${materialsCount}   |   मराठी + English`,
      MARGIN_X + 32,
      this.y + 154
    );

    this.y += 202;
  }

  public drawSectionTitle(num: string, titleMr: string, titleEn: string) {
    this.ensureSpace(78);
    const ctx = this.ctx;

    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(MARGIN_X, this.y, 8, 52);

    ctx.fillStyle = '#0f172a';
    ctx.font = `800 24px ${FONT_SANS}`;
    ctx.fillText(`${num}. ${titleMr}`, MARGIN_X + 20, this.y + 24);

    ctx.fillStyle = '#475569';
    ctx.font = `600 18px ${FONT_SANS}`;
    ctx.fillText(titleEn, MARGIN_X + 20, this.y + 49);

    this.y += 68;
  }

  public drawBulletCard(
    headingMr: string,
    headingEn: string,
    bullets: BilingualBullet[],
    bg = '#f8fafc',
    border = '#cbd5e1',
    accent = '#1e40af'
  ) {
    const padX = 24;
    const padY = 20;
    const innerW = CONTENT_W - padX * 2;
    const titleFont = `700 19px ${FONT_SANS}`;
    const mrFont = `600 17px ${FONT_SANS}`;
    const enFont = `400 16px ${FONT_SANS}`;

    // Pre-calculate exact height
    const measured = bullets.map((b) => {
      const mrText = `• ${b.labelMr}: ${b.descMr}`;
      const enText = `  ${b.labelEn}: ${b.descEn}`;
      const mrLines = this.wrapLines(mrText, innerW, mrFont);
      const enLines = this.wrapLines(enText, innerW - 14, enFont);
      const blockH = mrLines.length * 25 + enLines.length * 23 + 12;
      return { mrLines, enLines, blockH };
    });

    const headerH = 38;
    const totalH = padY * 2 + headerH + measured.reduce((s, m) => s + m.blockH, 0);

    this.ensureSpace(totalH + 14);
    this.drawRoundedRect(MARGIN_X, this.y, CONTENT_W, totalH, 12, bg, border);

    const ctx = this.ctx;
    ctx.fillStyle = accent;
    ctx.font = titleFont;
    ctx.fillText(`${headingMr}  (${headingEn})`, MARGIN_X + padX, this.y + padY + 20);

    let cy = this.y + padY + headerH + 10;
    for (const item of measured) {
      ctx.fillStyle = '#0f172a';
      ctx.font = mrFont;
      for (const line of item.mrLines) {
        ctx.fillText(line, MARGIN_X + padX, cy);
        cy += 25;
      }

      ctx.fillStyle = '#475569';
      ctx.font = enFont;
      for (const line of item.enLines) {
        ctx.fillText(line, MARGIN_X + padX + 14, cy);
        cy += 23;
      }
      cy += 12;
    }

    this.y += totalH + 18;
  }

  public drawTable(
    titleMr: string,
    titleEn: string,
    headers: string[],
    rows: string[][],
    colWidths: number[]
  ) {
    this.ensureSpace(110);
    const ctx = this.ctx;

    ctx.fillStyle = '#0f172a';
    ctx.font = `700 19px ${FONT_SANS}`;
    ctx.fillText(`${titleMr}  (${titleEn})`, MARGIN_X, this.y + 18);
    this.y += 30;

    const headerFont = `700 15px ${FONT_SANS}`;
    const cellFont = `500 15px ${FONT_SANS}`;
    const headerH = 38;

    const drawTableHeader = () => {
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(MARGIN_X, this.y, CONTENT_W, headerH);
      ctx.fillStyle = '#ffffff';
      ctx.font = headerFont;
      let cx = MARGIN_X;
      headers.forEach((h, idx) => {
        ctx.fillText(h, cx + 10, this.y + 24);
        cx += colWidths[idx];
      });
      this.y += headerH;
    };

    drawTableHeader();

    if (rows.length === 0) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(MARGIN_X, this.y, CONTENT_W, 38);
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(MARGIN_X, this.y, CONTENT_W, 38);
      ctx.fillStyle = '#64748b';
      ctx.font = cellFont;
      ctx.fillText('कोणतीही नोंद उपलब्ध नाही / No records available.', MARGIN_X + 12, this.y + 24);
      this.y += 52;
      return;
    }

    rows.forEach((row, rIdx) => {
      const wrappedCells = row.map((cell, cIdx) =>
        this.wrapLines(String(cell ?? '-'), Math.max(40, colWidths[cIdx] - 18), cellFont)
      );
      const maxLines = Math.max(...wrappedCells.map((lines) => lines.length), 1);
      const rowH = Math.max(34, maxLines * 22 + 14);

      if (this.y + rowH > MAX_CONTENT_Y) {
        this.startPage(false);
        drawTableHeader();
      }

      ctx.fillStyle = rIdx % 2 === 0 ? '#ffffff' : '#f8fafc';
      ctx.fillRect(MARGIN_X, this.y, CONTENT_W, rowH);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.strokeRect(MARGIN_X, this.y, CONTENT_W, rowH);

      let cx = MARGIN_X;
      ctx.fillStyle = '#0f172a';
      ctx.font = cellFont;
      wrappedCells.forEach((lines, cIdx) => {
        let ly = this.y + 22;
        for (const line of lines) {
          ctx.fillText(line, cx + 10, ly);
          ly += 22;
        }
        if (cIdx > 0) {
          ctx.beginPath();
          ctx.moveTo(cx, this.y);
          ctx.lineTo(cx, this.y + rowH);
          ctx.strokeStyle = '#e2e8f0';
          ctx.stroke();
        }
        cx += colWidths[cIdx];
      });

      this.y += rowH;
    });

    this.y += 22;
  }

  public finalizeAndSave(filename: string) {
    const total = this.pages.length;
    this.pages.forEach((pageCanvas, idx) => {
      const ctx = pageCanvas.getContext('2d');
      if (!ctx) return;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, PAGE_H - 64);
      ctx.lineTo(PAGE_W - MARGIN_X, PAGE_H - 64);
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.font = `500 15px ${FONT_SANS}`;
      ctx.fillText(
        'Jay Ganesh Manohar Private Ltd  ·  Jay Ganesh Pvt. Ltd.',
        MARGIN_X,
        PAGE_H - 36
      );

      const pageText = `Page ${idx + 1} of ${total}  |  पृष्ठ ${idx + 1} / ${total}`;
      const w = ctx.measureText(pageText).width;
      ctx.fillText(pageText, PAGE_W - MARGIN_X - w, PAGE_H - 36);
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    this.pages.forEach((pageCanvas, idx) => {
      if (idx > 0) pdf.addPage();
      const dataUrl = pageCanvas.toDataURL('image/png');
      pdf.addImage(dataUrl, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
    });

    pdf.save(filename);
  }
}

export async function generateSettingsAndManualPdf(
  vehicles: Vehicle[],
  staffMembers: StaffMember[],
  materials: MaterialItem[],
  usersList: UserProfile[],
  isAdmin: boolean
): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const today = new Date().toISOString().slice(0, 10);
  const builder = new BilingualPdfBuilder(today);

  // Cover Header
  builder.drawCoverBanner(vehicles.length, staffMembers.length, materials.length);

  // SECTION 1: USER MANAGEMENT & ROLES
  builder.drawSectionTitle(
    '1',
    'वापरकर्ता व भूमिका व्यवस्थापन',
    'User Management, Login & Role-Based Access Control (RBAC)'
  );
  builder.drawBulletCard(
    'वापरकर्त्यांचे प्रकार व अधिकार',
    'Role Permissions Matrix',
    [
      {
        labelMr: 'Admin (अॅडमिन - पूर्ण अधिकार)',
        labelEn: 'Admin (Full Access)',
        descMr:
          'सर्व ६ स्क्रीनवर पूर्ण प्रवेश. खर्चाच्या नोंदी जोडणे, मंजूर/नाकारणे व डिलीट करणे; वाहने जोडणे/डिलीट करणे; स्टाफ व लॉगिन भूमिका (User Roles) बदलणे; सॅम्पल/सर्व डेटा साफ करणे.',
        descEn:
          'Full access across all 6 screens. Add, approve, reject, or delete any expense; add/delete vehicles; manage staff & user login roles; clear sample demo or all expense entries.',
      },
      {
        labelMr: 'Manager (मॅनेजर - पहा, मंजूर व डिलीट करा)',
        labelEn: 'Manager (Manage & Approve)',
        descMr:
          'सर्व खर्च नोंदी पाहणे, मंजूर/नाकारणे व डिलीट करणे; वाहन अहवाल (GPS) अपडेट करणे; नवीन वाहने, स्टाफ व साहित्य जोडणे; मासिक PDF व Excel रिपोर्ट डाउनलोड करणे.',
        descEn:
          'View, approve, reject, and delete entries; update daily Vahan Ahwal GPS reports; add vehicles, staff, and materials; export monthly PDF and Excel reports.',
      },
      {
        labelMr: 'Staff / Driver (स्टाफ / ड्रायव्हर - फक्त नोंद व फोटो)',
        labelEn: 'Staff / Driver (Add + Photo Upload)',
        descMr:
          'इलेक्ट्रिकल, पेट्रोल/डिझेल आणि ऑफिस/IT खर्चाची नोंद फोटोसह भरणे, स्वतःच्या नोंदी पाहणे व वाहन अहवाल अपडेट करणे. रिपोर्ट/सेटिंग्ज टॅब व इतरांच्या नोंदी डिलीट करण्यास परवानगी नाही.',
        descEn:
          'Submit Electrical, Fuel, and Office/IT expenses with compulsory photos, view own submissions, and update vehicle GPS status. Restricted from Reports/Settings and bulk operations.',
      },
    ],
    '#eff6ff',
    '#bfdbfe',
    '#1e3a8a'
  );

  builder.drawBulletCard(
    'लॉगिन व भूमिका व्यवस्थापन सूचना',
    'Authentication & Managing Staff / User Roles',
    [
      {
        labelMr: 'लॉगिन पद्धती (Google व मोबाईल OTP)',
        labelEn: 'Sign-In Methods',
        descMr:
          'Google Sign-In द्वारे त्वरित पडताळणीकृत प्रवेश मिळतो. मोबाईल + OTP साठी Firebase Console मध्ये Phone Auth सुरू असणे आवश्यक आहे. नवीन वापरकर्ते सुरुवातीला Staff भूमिकेत नोंदणीकृत होतात.',
        descEn:
          'Google Sign-In provides instant verified access. Mobile + OTP requires Phone Auth enabled in Firebase Console. New accounts default to the Staff role.',
      },
      {
        labelMr: 'स्टाफ व भूमिका बदलण्याची पद्धत',
        labelEn: 'How to Add Staff & Update Login Roles',
        descMr:
          'रिपोर्ट/सेटिंग्ज -> स्टाफ व भूमिका व्यवस्थापन येथे जाऊन कर्मचाऱ्याचे नाव, पद (Driver/Staff/Manager/Admin) आणि वाहन जोडा. फक्त Admin वापरकर्त्यांचा लॉगिन Role (admin/manager/staff) थेट बदलू शकतो.',
        descEn:
          'Open Reports & Settings -> Manage Staff & Roles to add staff with role titles and assigned vehicles. Only Admin can promote or change Registered Login Roles.',
      },
    ]
  );

  // SECTION 2: VEHICLE MANAGEMENT & MAINTENANCE
  builder.drawSectionTitle(
    '2',
    'वाहन व्यवस्थापन व देखभाल',
    'Vehicle Fleet Management, Odometer Controls & GPS Tracking'
  );
  builder.drawBulletCard(
    'ताफा, ओडोमीटर व वाहन अहवाल नियम',
    '33-Vehicle Fleet, KM Validation & Vahan Ahwal Maintenance',
    [
      {
        labelMr: 'पूर्व-लोड केलेला ३३ वाहनांचा ताफा',
        labelEn: 'Pre-Loaded 33-Vehicle Fleet',
        descMr:
          '१९ बाईक + १३ टेम्पो + १ जेसीबी = एकूण ३३ वाहने अ‍ॅपमध्ये आधीपासून समाविष्ट आहेत. सेटिंग्ज किंवा इंधन स्क्रीनवरील "+ नवीन वाहन जोडा" द्वारे नवीन वाहने जोडता येतात (फक्त Admin वाहन काढू शकतो).',
        descEn:
          '19 Bikes + 13 Tempos + 1 JCB (33 total) are pre-seeded. Add new vehicles from Settings or "+ Add New Vehicle" on the Fuel screen. Only Admin can delete fleet vehicles.',
      },
      {
        labelMr: 'ओडोमीटर KM तपासणी व मायलेज',
        labelEn: 'Strict Odometer Validation & Auto Mileage',
        descMr:
          'नवीन KM वाचन हे मागील KM पेक्षा कमी टाकता येत नाही (Current KM >= Last KM). नोंद जतन करताच वाहनाचे Last KM आपोआप अपडेट होते आणि मायलेज = (सध्याचे KM - मागील KM) / लिटर मोजले जाते.',
        descEn:
          'Current KM cannot be less than previous KM. Saving a fuel entry automatically updates the vehicle Last KM and computes Mileage = (Current KM - Last KM) / Litre.',
      },
      {
        labelMr: 'दैनिक वाहन अहवाल (GPS स्थिती)',
        labelEn: 'Daily Vahan Ahwal GPS Status',
        descMr:
          '३ तक्त्यांमध्ये अहवाल: बाईक (Live), टेम्पो (Live) आणि आज अपडेट नसलेली वाहने. स्थिती रंग: चालू (हिरवा), थांबलेले (लाल), माहिती नाही (पिवळा). थेट PDF व WhatsApp शेअर उपलब्ध.',
        descEn:
          'Tracks Live Bike, Live Tempo, and Not Updated Today vehicles with Chalu (Green), Thamblele (Red), and Mahiti Nahi (Yellow) badges, PDF export, and WhatsApp share.',
      },
    ],
    '#f0fdf4',
    '#bbf7d0',
    '#166534'
  );

  // SECTION 3: EXPENSE CATEGORIZATION & APPROVALS
  builder.drawSectionTitle(
    '3',
    'खर्च वर्गीकरण व मंजुरी प्रक्रिया',
    'Expense Categorization, Compulsory Photos & Approval / Delete Workflow'
  );
  builder.drawBulletCard(
    '३ मुख्य खर्च विभाग (3-in-1 Modules)',
    'Electrical, Fuel & Office/IT Categories',
    [
      {
        labelMr: '१) इलेक्ट्रिकल मटेरियल खरेदी',
        labelEn: '1) Electrical Material Purchase',
        descMr:
          'दिनांक, कर्मचारी, दुकानदार, साहित्य (Cable, Wire, MCB इ. + नवीन साहित्य जोडा), प्रमाण, एकक (Mtr/Pcs/Box/Kg/Roll), दर, एकूण रक्कम (Auto), पेमेंट प्रकार (Cash/UPI/Bank/Udhar) व अनिवार्य बिल फोटो.',
        descEn:
          'Tracks Date, Staff, Supplier, Material (+ Add New), Qty, Unit, Rate, Auto Total, Bill No, Payment Mode (Cash/UPI/Bank/Udhar), and compulsory Bill Photo.',
      },
      {
        labelMr: '२) पेट्रोल / डिझेल / वाहन खर्च',
        labelEn: '2) Petrol / Diesel / Vehicle Expense',
        descMr:
          'वाहन क्रमांक, ड्रायव्हर, इंधन प्रकार (Petrol/Diesel/EV), KM वाचन, लिटर, दर, एकूण रक्कम (Auto), मायलेज (Auto), पंप नाव, ठिकाण, आणि अनिवार्य ओडोमीटर फोटो + नंबर प्लेट फोटो.',
        descEn:
          'Tracks DateTime, Vehicle, Driver, Fuel Type, KM reading, Litres, Rate, Auto Cost & Mileage, Pump, Location, plus compulsory Odometer and Vehicle Number Plate photos.',
      },
      {
        labelMr: '३) ऑफिस आणि IT साहित्य',
        labelEn: '3) Office & IT Sahitya',
        descMr:
          'विभाग निवडा (Office किंवा IT), साहित्य (Paper, Pen, Laptop, Printer Ink इ. + नवीन वस्तू), संख्या, दर, एकूण रक्कम (Auto), IT साठी वॉरंटी अंतिम तारीख, कोणाला दिले (Assigned To) व अनिवार्य बिल फोटो.',
        descEn:
          'Toggle Office vs IT, Item (+ Add New), Qty, Rate, Auto Total, Shop, Bill No, IT Warranty Till Date, Assigned To, and compulsory Bill Photo.',
      },
      {
        labelMr: 'मंजुरी व डिलीट प्रक्रिया',
        labelEn: 'Approval & Entry Deletion Workflow',
        descMr:
          'Staff ने भरलेल्या नोंदी "प्रलंबित (Pending)" राहतात; Admin/Manager नोंदी आपोआप मंजूर होतात. डॅशबोर्ड आणि सर्व याद्यांमध्ये Admin/Manager साठी "मंजूर/नाकारा" व खात्रीशीर "डिलीट (Delete)" बटण आहे.',
        descEn:
          'Staff entries start as Pending; Admin/Manager entries auto-approve. Admin and Manager roles see Approve/Reject controls and a prominent Delete button with confirmation prompt.',
      },
    ],
    '#fffbeb',
    '#fde68a',
    '#92400e'
  );

  // SECTION 4: REPORT GENERATION & ADMIN TASKS
  builder.drawSectionTitle(
    '4',
    'रिपोर्ट्स तयार करणे व प्रशासकीय कामे',
    'Report Generation, Exports, Go-Live Cleanup & PWA Settings'
  );
  builder.drawBulletCard(
    'फिल्टर्स, ऑटो रिपोर्ट्स व डेटा व्यवस्थापन',
    'Reports, Multi-Format Exports & Administrative Controls',
    [
      {
        labelMr: 'फिल्टर्स व ३ ऑटो रिपोर्ट्स',
        labelEn: 'Filters & 3 Auto-Generated Reports',
        descMr:
          'दिनांक (पासून-पर्यंत), विभाग, वाहन आणि कर्मचारी नुसार फिल्टर करा. ३ स्वयंचलित रिपोर्ट्स: १) वाहननिहाय पेट्रोल + KM + मायलेज, २) पुरवठादारनिहाय इलेक्ट्रिकल व उधार, ३) कर्मचारीनिहाय एकूण खर्च.',
        descEn:
          'Filter by date range, category, vehicle, and staff. Generates: 1) Vehicle Petrol + KM + Mileage, 2) Supplier Electrical + Udhar, and 3) Staff-Wise Expense totals.',
      },
      {
        labelMr: 'PDF व Excel (.xlsx) एक्सपोर्ट',
        labelEn: 'PDF & Excel (.xlsx) Exports',
        descMr:
          'मासिक खर्च PDF, ४-शीट Excel (.xlsx) फाईल (Electrical, Petrol_Diesel, Office_IT, Vahan_Ahwal), वाहन अहवाल Landscape PDF व ही सेटिंग्ज मॅन्युअल PDF एका क्लिकवर डाउनलोड होतात.',
        descEn:
          'One-click exports for Monthly Expense PDF, 4-sheet Excel (.xlsx), color-coded Vahan Ahwal Landscape PDF, and this Settings & Admin Manual PDF.',
      },
      {
        labelMr: 'सॅम्पल डेटा साफ करणे व Live सुरू करणे (फक्त Admin)',
        labelEn: 'Go-Live Data Management (Admin Only)',
        descMr:
          'सेटिंग्ज मधील लाल बॉक्समधून "फक्त सॅम्पल (Demo) नोंदी डिलीट करा" किंवा "सर्व खर्चाच्या नोंदी साफ करा" वापरता येते. यामुळे ३३ वाहने, स्टाफ व साहित्य यादी सुरक्षित राहते.',
        descEn:
          'Use "Delete Sample Demo Entries Only" or "Clear All Expense Entries" in Settings (Admin only) to wipe demo records while keeping your 33 vehicles, staff, and materials intact.',
      },
      {
        labelMr: 'भाषा (मराठी / English) व मोबाईल PWA',
        labelEn: 'Language Toggle & Mobile PWA Install',
        descMr:
          'वरच्या हेडरमधील EN / मराठी बटणाने भाषा त्वरित बदलते. मोबाईलवर होम-स्क्रीन अ‍ॅप (Install App) आणि ऑफलाईन कॅश सपोर्ट उपलब्ध आहे.',
        descEn:
          'Switch Marathi/English anytime from the top bar. Installable as a mobile PWA with offline cached viewing.',
      },
    ]
  );

  // SECTION 5: LIVE MASTER DATA APPENDIX
  builder.drawSectionTitle(
    '5',
    'कंपनी मास्टर डेटा (सध्याची अ‍ॅप यादी)',
    'Live App Settings & Master Data Inventory'
  );

  builder.drawTable(
    `वाहन ताफा यादी (${vehicles.length})`,
    'Fleet Vehicles Master',
    ['Sr.', 'Vehicle No', 'Type', 'Model', 'Driver', 'GPS', 'Last KM'],
    vehicles.map((v, i) => [
      String(i + 1),
      v.vehicleNumber,
      v.type,
      v.model,
      v.driver || '-',
      v.hasGps ? 'Yes' : 'No',
      String(v.lastKm ?? 0),
    ]),
    [60, 195, 105, 250, 260, 90, 160]
  );

  builder.drawTable(
    `स्टाफ व ड्रायव्हर यादी (${staffMembers.length})`,
    'Staff & Drivers Master',
    ['Sr.', 'Name', 'Role Title', 'Assigned Vehicle', 'Status'],
    staffMembers.map((s, i) => [
      String(i + 1),
      s.name,
      s.roleTitle,
      s.assignedVehicle || '-',
      s.active ? 'Active' : 'Inactive',
    ]),
    [70, 380, 220, 290, 160]
  );

  if (isAdmin && usersList.length > 0) {
    builder.drawTable(
      `नोंदणीकृत लॉगिन खाती व भूमिका (${usersList.length})`,
      'Registered Login Accounts & Roles',
      ['Sr.', 'Name', 'Email / Phone', 'App Role'],
      usersList.map((u, i) => [
        String(i + 1),
        u.name,
        u.email || u.phone || '-',
        u.role.toUpperCase(),
      ]),
      [70, 350, 500, 200]
    );
  }

  builder.drawTable(
    `साहित्य यादी (${materials.length})`,
    'Materials & Items Catalog',
    ['Sr.', 'Category', 'Material / Item Name', 'Default Unit'],
    materials.map((m, i) => [
      String(i + 1),
      m.category,
      m.name,
      m.defaultUnit || 'Pcs',
    ]),
    [70, 220, 620, 210]
  );

  builder.finalizeAndSave(`JMPL-Settings-Admin-Manual-${today}.pdf`);
}

export async function generateUserGuidePdf(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const today = new Date().toISOString().slice(0, 10);
  const builder = new BilingualPdfBuilder(today);

  // Cover Banner
  builder.drawCoverBanner(
    33,
    0,
    0,
    'संपूर्ण वापरकर्ता मार्गदर्शक पुस्तिका (Complete App User Guide)',
    `Date: ${today}   |   6 Screens   |   33 Fleet Vehicles   |   Roles: Staff / Manager / Admin   |   मराठी + English`
  );

  // CHAPTER 1: GETTING STARTED
  builder.drawSectionTitle(
    '1',
    'सुरुवात कशी करावी (लॉगिन, भाषा आणि मोबाईल अ‍ॅप)',
    'Getting Started: Sign-In, Language Toggle & Mobile App (PWA) Install'
  );
  builder.drawBulletCard(
    'अ‍ॅपमध्ये प्रवेश व सेटअप',
    'Login, Language & Home-Screen Installation',
    [
      {
        labelMr: 'पायरी १ — सुरक्षित लॉगिन (Google किंवा मोबाईल OTP)',
        labelEn: 'Step 1 — Sign In (Google or Mobile + OTP)',
        descMr:
          'तुमच्या कंपनीच्या Google खात्याने "Google ने लॉगिन करा" दाबा किंवा "मोबाईल + OTP" टॅबमधून +91 सह नंबर टाकून OTP तपासा.',
        descEn:
          'Tap "Sign in with Google" with your verified account, or choose "Mobile + OTP", enter your +91 mobile number, and verify the 6-digit OTP.',
      },
      {
        labelMr: 'पायरी २ — मराठी / English भाषा बदला',
        labelEn: 'Step 2 — Switch Marathi / English Anytime',
        descMr:
          'वरच्या निळ्या पट्टीतील "EN / मराठी" बटणावर क्लिक करून संपूर्ण अ‍ॅप लगेच मराठी किंवा इंग्लिशमध्ये पाहता येते.',
        descEn:
          'Tap the "EN / मराठी" toggle in the top header bar anytime to switch all labels, forms, and reports between Marathi and English.',
      },
      {
        labelMr: 'पायरी ३ — मोबाईल अ‍ॅप म्हणून इन्स्टॉल करा (PWA)',
        labelEn: 'Step 3 — Install on Mobile Home Screen (PWA)',
        descMr:
          'हेडरमधील "Install App" बटण दाबून मोबाईलवर अ‍ॅप सेव्ह करा. नेटवर्क नसतानाही मागील सेव्ह केलेली माहिती ऑफलाईन पाहता येते.',
        descEn:
          'Tap "Install App" in the header to add the app to your Android/iPhone home screen. Previously loaded data remains accessible offline.',
      },
    ],
    '#eff6ff',
    '#bfdbfe',
    '#1e3a8a'
  );

  // CHAPTER 2: DASHBOARD
  builder.drawSectionTitle(
    '2',
    'स्क्रीन १: डॅशबोर्ड (दैनिक व मासिक खर्च आढावा)',
    'Screen 1: Dashboard Overview, Charts & Recent Entries'
  );
  builder.drawBulletCard(
    'डॅशबोर्डवरील मुख्य भाग',
    'Dashboard KPIs, Charts & Quick Actions',
    [
      {
        labelMr: '४ मुख्य कार्ड्स (KPIs)',
        labelEn: '4 Summary Cards',
        descMr:
          '१) आजचा खर्च, २) महिन्याचा एकूण खर्च, ३) चालू (हिरवा) व थांबलेली (लाल) वाहने, आणि ४) मंजुरी प्रलंबित (Pending) नोंदी.',
        descEn:
          'Shows Today’s Expense, Monthly Total, Running (Green) vs Stopped (Red) vehicles, and Pending Approvals count & amount.',
      },
      {
        labelMr: 'चार्ट्स व झटपट बटणे',
        labelEn: 'Charts & Quick Add Shortcuts',
        descMr:
          'वरच्या ३ झटपट बटणांवरून थेट इलेक्ट्रिकल, पेट्रोल/डिझेल किंवा ऑफिस/IT फॉर्म उघडतो. खाली विभागनिहाय Pie Chart आणि वाहननिहाय पेट्रोल Bar Chart दिसतो.',
        descEn:
          'Top quick buttons jump directly to Electrical, Fuel, or Office/IT entry forms. Interactive Pie and Bar charts break down expenses by category and vehicle.',
      },
      {
        labelMr: 'अलीकडील १० नोंदी (फोटो, मंजुरी व डिलीट)',
        labelEn: 'Recent 10 Entries (Photos, Approve/Reject & Delete)',
        descMr:
          '"फोटो पहा" दाबून बिल/ओडोमीटर फोटो तपासा. Admin व Manager येथे Pending नोंदी मंजूर/नाकारू शकतात आणि खात्री करून डिलीट करू शकतात.',
        descEn:
          'Tap "View Photo" to inspect uploaded receipts/odometers. Admin and Manager can Approve, Reject, or Delete entries with confirmation.',
      },
    ]
  );

  // CHAPTER 3: ELECTRICAL PURCHASE
  builder.drawSectionTitle(
    '3',
    'स्क्रीन २: इलेक्ट्रिकल मटेरियल खरेदी नोंद',
    'Screen 2: Electrical Material Purchase Guide'
  );
  builder.drawBulletCard(
    'इलेक्ट्रिकल बिल कसे भरावे?',
    'How to Log an Electrical Material Expense',
    [
      {
        labelMr: 'माहिती भरणे व स्वयंचलित बेरीज',
        labelEn: 'Details & Auto Total Calculation',
        descMr:
          'दिनांक, कर्मचाऱ्याचे नाव आणि दुकानदाराचे नाव टाका. यादीतून साहित्य निवडा (नवीन असल्यास "+ नवीन साहित्य जोडा" वापरा). प्रमाण, एकक (Mtr/Pcs/Box/Kg/Roll) आणि दर टाकल्यावर एकूण रक्कम आपोआप मोजली जाते.',
        descEn:
          'Enter Date, Staff Name, and Supplier/Shop. Pick a material (or "+ Add New Material"). Enter Quantity, Unit, and Rate—Total Amount calculates automatically.',
      },
      {
        labelMr: 'पेमेंट प्रकार व अनिवार्य बिल फोटो',
        labelEn: 'Payment Mode & Compulsory Bill Photo',
        descMr:
          'पेमेंट प्रकार (Cash, UPI, Bank, Udhar), बिल क्रमांक व शेरा भरा. कॅमेरा किंवा गॅलरीतून बिलाचा फोटो अपलोड करणे अनिवार्य आहे; त्याशिवाय नोंद जतन होत नाही.',
        descEn:
          'Select Payment Mode (Cash, UPI, Bank, or Udhar), add Bill No/Remark, and upload the compulsory Bill Photo via Camera or Gallery before saving.',
      },
    ],
    '#f8fafc',
    '#cbd5e1',
    '#1d4ed8'
  );

  // CHAPTER 4: PETROL / DIESEL EXPENSE
  builder.drawSectionTitle(
    '4',
    'स्क्रीन ३: पेट्रोल / डिझेल / वाहन खर्च नोंद',
    'Screen 3: Petrol / Diesel Expense, Odometer & Mileage Guide'
  );
  builder.drawBulletCard(
    'ड्रायव्हर व वाहन इंधन नोंद नियम',
    'Mandatory Fuel Fields, KM Check & Photo Rules',
    [
      {
        labelMr: 'वाहन निवड व KM तपासणी नियम',
        labelEn: 'Vehicle Selection & Odometer Validation',
        descMr:
          '३३ वाहनांच्या यादीतून गाडी क्रमांक निवडा (नवीन गाडीसाठी "+ नवीन वाहन जोडा"). गाडीचा प्रकार व ड्रायव्हर नाव आपोआप येते. नवीन KM वाचन मागील KM पेक्षा कमी टाकता येत नाही.',
        descEn:
          'Choose from the 33-vehicle fleet dropdown (or "+ Add New Vehicle"). Vehicle Type & Driver auto-fill. Current KM must be >= Last Recorded KM.',
      },
      {
        labelMr: '२ अनिवार्य फोटो (ओडोमीटर + नंबर प्लेट)',
        labelEn: '2 Compulsory Photos (Odometer + Vehicle Plate)',
        descMr:
          '१) मीटरवरील KM स्पष्ट दिसणारा ओडोमीटर फोटो (कॅमेरा), २) गाडीची नंबर प्लेट स्पष्ट दिसणारा वाहनाचा फोटो अपलोड करणे बंधनकारक आहे. पंप पावती फोटो पर्यायी आहे.',
        descEn:
          'You MUST upload both: 1) Odometer Photo showing KM reading, and 2) Vehicle Photo clearly showing the Number Plate. Pump receipt photo is optional.',
      },
      {
        labelMr: 'स्वयंचलित रक्कम व मायलेज',
        labelEn: 'Auto Cost & Mileage Calculation',
        descMr:
          'किती लिटर इंधन व प्रति लिटर दर टाकताच एकूण पैसे आणि अंदाजे मायलेज = (सध्याचे KM - मागील KM) / लिटर आपोआप स्क्रीनवर दिसते.',
        descEn:
          'Enter Litres and Rate/L along with Pump Name & Location. Total Cost and Mileage ((Current KM - Last KM) / Litre) compute automatically.',
      },
    ],
    '#f0fdf4',
    '#bbf7d0',
    '#166534'
  );

  // CHAPTER 5: OFFICE & IT SAHITYA
  builder.drawSectionTitle(
    '5',
    'स्क्रीन ४: ऑफिस आणि IT साहित्य खरेदी',
    'Screen 4: Office & IT Stock / Warranty Tracking'
  );
  builder.drawBulletCard(
    'ऑफिस व IT वस्तूंची नोंद',
    'Logging Office Consumables & IT Assets',
    [
      {
        labelMr: 'विभाग निवड (Office किंवा IT)',
        labelEn: 'Switch Between Office and IT',
        descMr:
          'Office (Paper, Pen, File, Chair, Tea इ.) किंवा IT (Laptop, Mouse, Printer Ink, Hard Disk इ.) निवडा. नवीन वस्तूसाठी "+ नवीन वस्तू जोडा" वापरा.',
        descEn:
          'Select Office or IT category, pick or add an item, enter Quantity & Rate for Auto Total, and add Shop Name, Bill No, and Payment Mode.',
      },
      {
        labelMr: 'IT वॉरंटी, वाटप व बिल फोटो',
        labelEn: 'IT Warranty Date, Assigned To & Bill Photo',
        descMr:
          'IT वस्तूंसाठी "वॉरंटी अंतिम तारीख" आणि वस्तू "कोणाला दिले (Assigned To)" ही नोंद भरा. बिलाचा फोटो अपलोड करून "जतन करा" दाबा.',
        descEn:
          'For IT items, enter Warranty Till Date and Assigned To (Staff/Desk), upload the compulsory Bill Photo, and save.',
      },
    ]
  );

  // CHAPTER 6: VAHAN AHWAL
  builder.drawSectionTitle(
    '6',
    'स्क्रीन ५: वाहन अहवाल (दैनिक GPS रिपोर्ट)',
    'Screen 5: Vahan Ahwal — Daily Vehicle GPS Status & Sharing'
  );
  builder.drawBulletCard(
    '३ तक्ते, रंगीत स्थिती व शेअरिंग',
    '3 Live Tables, Status Badges, PDF & WhatsApp Share',
    [
      {
        labelMr: 'अहवाल रचना व रंगीत स्थिती (Status)',
        labelEn: 'Report Summary & Status Colors',
        descMr:
          'निळ्या पट्टीत एकूण लाईव्ह वाहने (बाईक + टेम्पो), आज अपडेट नसलेली वाहने आणि एकूण ३३ ताफा दिसतो. स्थिती: चालू = हिरवा, थांबलेले = लाल, माहिती नाही = पिवळा.',
        descEn:
          'Top blue banner shows Live Vehicles (Bike + Tempo), Not Updated Today, and Total Fleet (33). Badges: Chalu (Green), Thamblele (Red), Mahiti Nahi (Yellow).',
      },
      {
        labelMr: 'स्थिती अपडेट, PDF व WhatsApp शेअर',
        labelEn: 'Quick Update, PDF Download & WhatsApp Share',
        descMr:
          'कोणत्याही वाहनासमोर "स्थिती अपडेट करा" दाबून चालक, GPS, KM, शहर व पत्ता अपडेट करा. वरच्या बटनांनी तारीख/प्रकार/स्थितीनुसार फिल्टर करून PDF डाउनलोड करा किंवा थेट WhatsApp वर सारांश शेअर करा.',
        descEn:
          'Use "Update Status" on any vehicle to update driver, GPS, KM, city, and address. Filter by Date/Type/Status, download the Landscape PDF, or share directly on WhatsApp.',
      },
    ],
    '#eff6ff',
    '#bfdbfe',
    '#1e3a8a'
  );

  // CHAPTER 7: REPORTS, SETTINGS & ROLE GUIDE
  builder.drawSectionTitle(
    '7',
    'स्क्रीन ६: रिपोर्ट्स, सेटिंग्ज आणि अधिकार तक्ता',
    'Screen 6: Reports, Settings & Role Permissions Summary'
  );

  builder.drawTable(
    'भूमिकांनुसार अ‍ॅप अधिकार',
    'Role Permissions Quick Guide',
    ['Feature / सुविधा', 'Staff / Driver', 'Manager', 'Admin'],
    [
      ['Add Electrical / Fuel / Office-IT + Photos (नोंद व फोटो)', 'Yes (Pending)', 'Yes (Auto Approved)', 'Yes (Auto Approved)'],
      ['View Dashboard & Own Entries (डॅशबोर्ड पाहणे)', 'Own Entries Only', 'All Company Data', 'All Company Data'],
      ['Approve / Reject Pending Entries (मंजूर / नाकारणे)', 'No', 'Yes', 'Yes'],
      ['Delete Expense Entries with Prompt (नोंद डिलीट करणे)', 'No', 'Yes', 'Yes'],
      ['Update Vahan Ahwal GPS Status (वाहन अहवाल अपडेट)', 'Yes', 'Yes', 'Yes'],
      ['Reports Filters, Monthly PDF & Excel Export', 'No', 'Yes', 'Yes'],
      ['Add Vehicles, Staff & Materials in Settings', 'No', 'Yes', 'Yes'],
      ['Delete Vehicles & Assign Login User Roles', 'No', 'No', 'Yes (Admin Only)'],
      ['Clear Sample Demo / All Expense Data (डेटा साफ)', 'No', 'No', 'Yes (Admin Only)'],
    ],
    [470, 210, 220, 220]
  );

  builder.drawBulletCard(
    'रिपोर्ट्स आणि सेटिंग्जमधील महत्त्वाच्या टिप्स',
    'Reports & Settings Tips for Managers and Admins',
    [
      {
        labelMr: '३ स्वयंचलित रिपोर्ट्स व एक्सपोर्ट',
        labelEn: '3 Auto Reports, Monthly PDF & Excel (.xlsx)',
        descMr:
          'तारीख, विभाग, वाहन व कर्मचारी फिल्टर लावून १) वाहननिहाय पेट्रोल+मायलेज, २) पुरवठादारनिहाय इलेक्ट्रिकल+उधार आणि ३) कर्मचारीनिहाय खर्च पहा व PDF/Excel मध्ये डाउनलोड करा.',
        descEn:
          'Filter by date, category, vehicle, or staff to view Auto Reports and export Monthly PDF or 4-sheet Excel (.xlsx) workbooks.',
      },
      {
        labelMr: 'खरा कंपनी डेटा सुरू करण्यापूर्वी (फक्त Admin)',
        labelEn: 'Before Going Live — Clean Sample Entries (Admin)',
        descMr:
          'सॅम्पल (Demo) नोंदी काढण्यासाठी सेटिंग्ज मधील "फक्त सॅम्पल (Demo) नोंदी डिलीट करा" बटण वापरा. तुमची ३३ वाहने व साहित्य यादी तशीच सुरक्षित राहील.',
        descEn:
          'Click "Delete Sample Demo Entries Only" in Settings (Admin only) to remove demo records cleanly without touching your 33 vehicles or catalog.',
      },
    ],
    '#fffbeb',
    '#fde68a',
    '#92400e'
  );

  builder.finalizeAndSave(`JMPL-User-Guide-${today}.pdf`);
}

