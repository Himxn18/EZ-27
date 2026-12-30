import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDF from 'pdfkit';
import QRCode from 'qrcode';
import { registrationRepository } from '../repositories/registrationRepository.js';
import { serializeRegistrationView } from './registrationService.js';
import { AppError } from '../utils/errors.js';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const bundledLogoPath = path.join(serverRoot, 'ez-logo.png');
const publicLogoPath = path.resolve(serverRoot, '../public/ez-logo.png');
export const resolvedLogoPath = existsSync(bundledLogoPath) ? bundledLogoPath : publicLogoPath;

function fmtIst(iso) {
  return iso
    ? `${new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST`
    : '—';
}

export function buildTicketQrPayload(reg, siteUrl) {
  const base = String(siteUrl || 'http://localhost:5173').replace(/\/+$/, '');
  const regNo = reg.registration_number || reg.id;
  return JSON.stringify({
    fest: 'ESPLENDIDEZ27',
    regId: regNo,
    hallTicketNo: reg.hall_ticket_number || reg.receipt || null,
    eventCode: reg.event_code || null,
    event: reg.event_details?.event_name || reg.event,
    name: reg.participant?.full_name || reg.name,
    team: reg.team || null,
    size: reg.size || 1,
    amount: reg.total_amount ?? reg.amount ?? 0,
    utr: reg.utr || null,
    status: reg.registration_status || 'CONFIRMED',
    url: `${base}/?reg=${encodeURIComponent(regNo)}`,
  });
}

export async function generateTicketQrDataUrl(reg, siteUrl) {
  return QRCode.toDataURL(buildTicketQrPayload(reg, siteUrl), {
    width: 240,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#1e1035', light: '#ffffff' },
  });
}

export async function generateTicketQrBuffer(reg, siteUrl) {
  return QRCode.toBuffer(buildTicketQrPayload(reg, siteUrl), {
    width: 220,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#1e1035', light: '#ffffff' },
  });
}

export async function buildHallTicketPdfBuffer(reg, config) {
  const qrBuffer = await generateTicketQrBuffer(reg, config.siteUrl);
  const regNo = reg.registration_number || reg.id;
  const passNo = reg.hall_ticket_number || reg.receipt || regNo;
  const eventDisplay = reg.event_code ? `[${reg.event_code}] ${reg.event}` : reg.event;

  return new Promise((resolve, reject) => {
    const doc = new PDF({ size: 'A4', margin: 42 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Branded dark obsidian & violet header matching ESPLENDIDEZ '27 theme
    doc.rect(0, 0, 595, 138).fill('#0B0D13');
    doc.rect(0, 135, 595, 4).fill('#9333EA');
    if (existsSync(resolvedLogoPath)) {
      doc.image(resolvedLogoPath, 42, 26, { fit: [78, 78] });
    }

    doc.fillColor('#C4A3FF').fontSize(8.5).text('DEPARTMENT OF ENGINEERING & TECHNOLOGY, USTM PRESENTS', 135, 28, { width: 418 });
    doc.fillColor('#FFFFFF').fontSize(26).text(config.festName || "ESPLENDIDEZ '27", 135, 44);
    doc.fillColor('#F2A6D0').fontSize(10).text('Where Excellence Meets Absolute Insanity', 135, 76);
    doc.fillColor('#9BB4FF').fontSize(10.5).text('OFFICIAL HALL TICKET & PAYMENT CONFIRMATION', 135, 96);

    doc.roundedRect(42, 156, 511, 46, 8).fill('#F5F3FF').stroke('#C4A3FF');
    doc.fillColor('#5B21B6').fontSize(9).text('HALL TICKET NUMBER', 56, 165);
    doc.fillColor('#1E1035').fontSize(15).text(passNo, 56, 178);
    doc.fillColor('#5B21B6').fontSize(9).text('STATUS', 260, 165);
    doc.fillColor('#047857').fontSize(13).text('CONFIRMED & VERIFIED', 260, 179);
    doc.fillColor('#5B21B6').fontSize(9).text('AMOUNT PAID', 445, 165);
    doc.fillColor('#1E1035').fontSize(14).text(reg.amount > 0 ? `INR ${reg.amount}` : 'FREE ENTRY', 445, 179);

    const qrBoxX = 398;
    const qrBoxY = 220;
    doc.roundedRect(qrBoxX, qrBoxY, 155, 192, 10).fill('#FFFFFF').stroke('#D8B4FE');
    doc.image(qrBuffer, qrBoxX + 17, qrBoxY + 14, { fit: [120, 120] });
    doc.fillColor('#5B21B6').fontSize(8.5).text('SCAN AT ENTRY DESK', qrBoxX + 10, qrBoxY + 142, { width: 135, align: 'center' });
    doc.fillColor('#111827').fontSize(9.5).text(regNo, qrBoxX + 10, qrBoxY + 157, { width: 135, align: 'center' });
    doc.fillColor('#6B7280').fontSize(8).text(passNo, qrBoxX + 10, qrBoxY + 172, { width: 135, align: 'center' });

    doc.y = 222;
    const pdfSafe = (v) => String(v ?? '').replace(/₹/g, 'Rs.');
    const fields = [
      ['Registration No.', regNo],
      ['Event', pdfSafe(eventDisplay)],
      ['Participant', reg.name],
      ['Email', reg.email],
      ['Mobile', reg.mobile],
      ['College / Inst.', reg.college],
      ['Course & Dept.', reg.course || '-'],
      ['City / State', [reg.city, reg.state].filter(Boolean).join(', ') || '-'],
      ['Participation', reg.team ? `Team "${reg.team}" (${reg.size})` : 'Individual'],
      ['Team Members', reg.members || '-'],
      ['Payment Ref', reg.order_id || '-'],
      ['Transaction (UTR)', reg.utr || '-'],
      ['Payment Method', reg.method || 'DYNAMIC_UPI_QR'],
      ['Verified At', fmtIst(reg.verified_at || reg.paid_at)],
      ['Venue & Dates', `${config.festVenue || 'Department of Engineering & Technology, USTM'} · ${config.festDates || '2027'}`],
    ];

    for (const [label, value] of fields) {
      const y = doc.y;
      doc.fillColor('#6B7280').fontSize(9.5).text(label, 42, y, { width: 112 });
      doc.fillColor('#111827').fontSize(9.5).text(String(value), 158, y, { width: 224 });
      doc.moveDown(0.45);
    }

    doc.y = Math.max(doc.y + 14, 440);
    doc.roundedRect(42, doc.y, 511, 78, 8).fill('#FAF5FF').stroke('#E9D5FF');
    const noteY = doc.y + 12;
    doc.fillColor('#5B21B6').fontSize(10).text("Welcome from the ESPLENDIDEZ '27 Organising Committee", 56, noteY);
    doc.fillColor('#374151').fontSize(9).text(
      '1. Carry this Hall Ticket (digital QR or printed PDF) along with a valid college ID card to the registration/event desk.\n' +
        '2. Report at your event venue at least 30 minutes prior to the scheduled round.\n' +
        '3. For assistance, contact esplendidez27@gmail.com or Instagram @esplendidez_27.',
      56,
      noteY + 16,
      { width: 483 },
    );

    doc.end();
  });
}

function safeTicketFilename(registrationNumber) {
  const clean = String(registrationNumber || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!clean) throw new AppError(400, 'Invalid registration number.');
  return `${clean}-hall-ticket.pdf`;
}

export function createTicketService({ pool, config }) {
  async function ensureHallTicketPdf(registrationUuid, { skipDiskCache = false } = {}) {
    const detail = await registrationRepository.findRegistrationDetailByUuid(pool, registrationUuid);
    if (!detail) {
      throw new AppError(404, 'Registration not found.');
    }

    const serialized = serializeRegistrationView(detail);
    if (serialized.registration_status !== 'CONFIRMED' || serialized.raw_payment_status !== 'VERIFIED') {
      throw new AppError(409, 'Hall ticket is only issued after payment verification.');
    }

    const fileName = safeTicketFilename(serialized.registration_number);
    const targetDir = path.resolve(config.hallTicketDir);
    const targetPath = path.join(targetDir, fileName);

    if (!targetPath.startsWith(targetDir + path.sep)) {
      throw new AppError(400, 'Invalid ticket storage path.');
    }

    if (!skipDiskCache && existsSync(targetPath)) {
      const existingBuffer = await fs.readFile(targetPath);
      return { buffer: existingBuffer, fileName, filePath: targetPath, registration: serialized };
    }

    const buffer = await buildHallTicketPdfBuffer(serialized, config);
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(targetPath, buffer);

    if (detail.row.hall_ticket_path !== targetPath) {
      await pool.query('UPDATE registrations SET hall_ticket_path = $2, updated_at = NOW() WHERE id = $1', [
        detail.row.registration_uuid,
        targetPath,
      ]);
    }

    return { buffer, fileName, filePath: targetPath, registration: serialized };
  }

  async function getHallTicketQr(registrationUuid) {
    const detail = await registrationRepository.findRegistrationDetailByUuid(pool, registrationUuid);
    if (!detail) {
      throw new AppError(404, 'Registration not found.');
    }
    const serialized = serializeRegistrationView(detail);
    if (serialized.registration_status !== 'CONFIRMED' || serialized.raw_payment_status !== 'VERIFIED') {
      throw new AppError(409, 'Hall ticket QR unlocks once payment is verified.');
    }
    const qrDataUrl = await generateTicketQrDataUrl(serialized, config.siteUrl);
    return {
      qrDataUrl,
      hallTicketNumber: serialized.hall_ticket_number,
      eventCode: serialized.event_code,
      festDates: config.festDates,
      festVenue: config.festVenue,
    };
  }

  return {
    ensureHallTicketPdf,
    getHallTicketQr,
  };
}
