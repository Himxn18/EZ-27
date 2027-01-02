import fs from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDF from 'pdfkit';
import QRCode from 'qrcode';
import { registrationRepository } from '../repositories/registrationRepository.js';
import { serializeRegistrationView } from './registrationService.js';
import { AppError } from '../utils/errors.js';

const ticketServiceFilePath = fileURLToPath(import.meta.url);
const ticketTemplateMtimeMs = existsSync(ticketServiceFilePath) ? statSync(ticketServiceFilePath).mtimeMs : 0;
const serverRoot = path.resolve(path.dirname(ticketServiceFilePath), '../..');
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

const EVENT_TAGLINES_BY_ID = Object.freeze({
  1: 'Speed of thought, precision of footwork under the floodlights.',
  4: 'Ten pairs of boots, one unyielding rope, united in grit.',
  5: 'Crisp rallies, measured pace, and command of the court.',
  6: 'Collective rhythm, towering reach, and decisive net play.',
  8: 'Pure leverage, poised focus, and measured strength.',
  9: 'Iron discipline, chalked resolve, and the measure of total strength.',
  10: 'Tactical composure across shrinking zones and final standings.',
  11: 'Coordinated drafts, lane mastery, and disciplined execution.',
  12: 'Clean builds, composed finishing, and ninety minutes of poise.',
  13: 'From problem statement to working prototype under strict deadlines.',
  16: 'Reasoned argument, civic clarity, and command of the floor.',
  17: 'Curiosity tested across science, letters, and contemporary lore.',
  18: 'Discipline in motion, choreography shaped by rhythm and grace.',
  19: 'Breath, tonal poise, and resonance across the amphitheatre.',
  20: 'Tailored silhouettes, stage presence, and curated craftsmanship.',
  21: 'Artisan costume craft and character embodiment on stage.',
  23: 'Sixty-four squares of quiet foresight and deliberate calculation.',
  24: 'Crisp possession, sharp transitions, and tactical duels.',
  25: 'Rapid conception, structural integrity, and hands-on craft.',
  26: 'From sharp inquiry to scalable engineering grounded in purpose.',
  27: 'Steady tracing, clean logic, and current brought to life.',
  28: 'One evening of campus resonance, spotlight, and shared celebration.',
  29: "End-to-end verification pass for Esplendidez '27 systems.",
  30: 'Timing, seamcraft, and nerve-steady chases to the final over.',
  31: 'Precision driving, custom chassis work, and goals in the bot arena.',
  32: 'Raw torque, balance, and mechanical dominance inside the dohyo ring.',
  33: 'Calibrated optics, control logic, and swift autonomous pathfinding.',
});

export function getEventTagline(reg) {
  const byId = EVENT_TAGLINES_BY_ID[Number(reg?.event_id ?? reg?.event_details?.id)];
  if (byId) return byId;
  const code = String(reg?.event_code || '').toUpperCase();
  if (code.startsWith('SPORTS')) return 'Skill, sportsmanship, and fair play across the USTM arena.';
  if (code.startsWith('ESPORTS')) return 'Sharp coordination, reflexes, and bracket mastery.';
  if (code.startsWith('TECH')) return 'Applied engineering, sharp logic, and inventive craft.';
  if (code.startsWith('LIT')) return 'Clarity of thought, eloquence, and swift reasoning.';
  if (code.startsWith('CULT')) return 'Artistry, presence, and expressive command of the main stage.';
  return "Official competitor credential for Esplendidez '27 at USTM.";
}

export async function buildHallTicketPdfBuffer(reg, config) {
  const qrBuffer = await generateTicketQrBuffer(reg, config.siteUrl);
  const regNo = reg.registration_number || reg.id;
  const passNo = reg.hall_ticket_number || reg.receipt || regNo;
  const eventDisplay = reg.event_code ? `[${reg.event_code}] ${reg.event}` : reg.event;
  const eventTagline = getEventTagline(reg);

  return new Promise((resolve, reject) => {
    const doc = new PDF({ size: 'A4', margin: 42 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Classical Deep Midnight Dusk Header with Antique Brass Rules
    doc.rect(0, 0, 595, 134).fill('#0A0F22');
    doc.rect(0, 130, 595, 2).fill('#D4B475');
    doc.rect(0, 134, 595, 2).fill('#6D3DF2');
    if (existsSync(resolvedLogoPath)) {
      doc.image(resolvedLogoPath, 42, 24, { fit: [76, 76] });
    }

    doc.fillColor('#D4B475').fontSize(8.5).text('SCHOOL OF ENGINEERING & TECHNOLOGY · USTM', 132, 26, { width: 290 });
    doc.fillColor('#FAF6EE').font('Helvetica-Bold').fontSize(25).text(config.festName || "ESPLENDIDEZ '27", 132, 42, { width: 290 });
    doc.font('Helvetica-Oblique').fillColor('#C4A3FF').fontSize(9.5).text('Where Excellence Meets Absolute Insanity', 132, 74, { width: 290 });
    doc.font('Helvetica').fillColor('#E2E8F0').fontSize(9.5).text('OFFICIAL COMPETITOR CREDENTIAL & HALL TICKET', 132, 94, { width: 310 });

    // Top-right Official Admit Badge
    doc.roundedRect(436, 30, 117, 42, 6).fill('#121936').stroke('#D4B475');
    doc.font('Helvetica-Bold').fillColor('#F3E7C9').fontSize(8.5).text('ADMIT ONE', 436, 40, { width: 117, align: 'center' });
    doc.font('Helvetica').fillColor('#6EE7B7').fontSize(8).text('CONFIRMED & VERIFIED', 436, 54, { width: 117, align: 'center' });

    // Ivory Event Credential Banner + Event-Specific Tagline (no overlapping columns)
    const bannerY = 148;
    doc.font('Helvetica-Bold').fontSize(14);
    const titleH = doc.heightOfString(String(eventDisplay || ''), { width: 342 });
    doc.font('Helvetica-Oblique').fontSize(9.5);
    const tagH = doc.heightOfString(`"${eventTagline}"`, { width: 342 });
    const bannerH = Math.max(66, 26 + titleH + tagH + 14);

    doc.roundedRect(42, bannerY, 511, bannerH, 8).fill('#FAF7F0').stroke('#D4B475');
    doc.rect(42, bannerY, 5, bannerH).fill('#D4B475');

    doc.font('Helvetica-Bold').fillColor('#6B5022').fontSize(8).text('OFFICIAL EVENT ADMISSION', 58, bannerY + 10, { width: 340 });
    doc.font('Helvetica-Bold').fillColor('#0B1024').fontSize(14).text(String(eventDisplay || ''), 58, bannerY + 22, { width: 342 });
    doc.font('Helvetica-Oblique').fillColor('#475569').fontSize(9.5).text(`"${eventTagline}"`, 58, bannerY + 26 + titleH, { width: 342 });

    // Right column of Event Banner: Fee & Verification isolated at x=415..543
    doc.font('Helvetica-Bold').fillColor('#6B5022').fontSize(8).text('ADMISSION FEE', 415, bannerY + 12, { width: 126, align: 'right' });
    doc.font('Helvetica-Bold').fillColor('#0B1024').fontSize(13).text(reg.amount > 0 ? `INR ${reg.amount}` : 'FREE ENTRY', 415, bannerY + 25, { width: 126, align: 'right' });
    doc.font('Helvetica').fillColor('#047857').fontSize(8.5).text('VERIFIED PASS', 415, bannerY + 44, { width: 126, align: 'right' });

    // Full-Width Non-Overlapping Pass No & Registration ID Strip
    const stripY = bannerY + bannerH + 10;
    doc.font('Helvetica-Bold').fontSize(10.5);
    const passH = doc.heightOfString(String(passNo), { width: 224 });
    const regNoH = doc.heightOfString(String(regNo), { width: 244 });
    const stripH = Math.max(40, 20 + Math.max(passH, regNoH) + 8);

    doc.roundedRect(42, stripY, 511, stripH, 6).fill('#F3EFE6').stroke('#D4B475');
    doc.font('Helvetica-Bold').fillColor('#6B5022').fontSize(7.5).text('HALL TICKET NO.', 54, stripY + 8, { width: 224 });
    doc.font('Helvetica-Bold').fillColor('#0B1024').fontSize(10.5).text(String(passNo), 54, stripY + 19, { width: 224 });

    doc.font('Helvetica-Bold').fillColor('#6B5022').fontSize(7.5).text('REGISTRATION ID', 292, stripY + 8, { width: 248 });
    doc.font('Helvetica-Bold').fillColor('#0B1024').fontSize(10).text(String(regNo), 292, stripY + 19, { width: 248 });

    // Dynamic Body Section: Left Credential Ledger + Right Perforated QR Stub
    const bodyTopY = stripY + stripH + 16;

    // Right QR Stub with dynamically measured height so codes NEVER overlap or clip
    const qrBoxX = 392;
    const qrBoxW = 161;
    const qrInnerW = 141;
    doc.font('Helvetica-Bold').fontSize(8.5);
    const qrRegH = doc.heightOfString(String(regNo), { width: qrInnerW, align: 'center' });
    doc.font('Helvetica').fontSize(8);
    const qrPassH = doc.heightOfString(String(passNo), { width: qrInnerW, align: 'center' });
    const qrBoxH = 14 + 118 + 12 + 14 + qrRegH + 4 + qrPassH + 14;

    doc.roundedRect(qrBoxX, bodyTopY, qrBoxW, qrBoxH, 8).fill('#FAF7F0').stroke('#D4B475');
    doc.image(qrBuffer, qrBoxX + 21, bodyTopY + 14, { fit: [118, 118] });
    doc.font('Helvetica-Bold').fillColor('#6B5022').fontSize(8).text('SCAN AT ENTRY DESK', qrBoxX + 10, bodyTopY + 142, { width: qrInnerW, align: 'center' });
    doc.font('Helvetica-Bold').fillColor('#0B1024').fontSize(8.5).text(String(regNo), qrBoxX + 10, bodyTopY + 156, { width: qrInnerW, align: 'center' });
    doc.font('Helvetica').fillColor('#6B5022').fontSize(8).text(String(passNo), qrBoxX + 10, bodyTopY + 160 + qrRegH, { width: qrInnerW, align: 'center' });

    // Left Credential Details Table (dynamically measured row heights prevent collisions)
    const pdfSafe = (v) => String(v ?? '').replace(/₹/g, 'Rs.');
    const fields = [
      ['Participant', reg.name],
      ['Email', reg.email],
      ['Mobile', reg.mobile],
      ['Institution', reg.college],
      ['Course & Dept.', reg.course || '-'],
      ['City & State', [reg.city, reg.state].filter(Boolean).join(', ') || '-'],
      ['Participation', reg.team ? `Team "${reg.team}" (${reg.size})` : 'Individual'],
      ['Squad Roster', reg.members || '-'],
      ['Payment Ref', reg.order_id || '-'],
      ['UTR Reference', reg.utr || '-'],
      ['Verified At', fmtIst(reg.verified_at || reg.paid_at)],
      ['Venue & Dates', `${config.festVenue || 'Department of Engineering & Technology, USTM'} · ${config.festDates || '2027'}`],
    ];

    let rowY = bodyTopY;
    for (const [label, rawValue] of fields) {
      const value = pdfSafe(rawValue);
      doc.font('Helvetica-Bold').fontSize(8.5);
      const lh = doc.heightOfString(label, { width: 96 });
      doc.font('Helvetica').fontSize(9);
      const vh = doc.heightOfString(value, { width: 230 });
      const stepH = Math.max(lh, vh, 12) + 6;

      doc.font('Helvetica-Bold').fillColor('#64748B').fontSize(8.5).text(label, 42, rowY, { width: 96 });
      doc.font('Helvetica').fillColor('#0F172A').fontSize(9).text(value, 144, rowY, { width: 230 });
      rowY += stepH;
    }

    const noteY = Math.max(rowY + 14, bodyTopY + qrBoxH + 16);
    doc.roundedRect(42, noteY, 511, 82, 8).fill('#F8F5EE').stroke('#D4B475');
    doc.font('Helvetica-Bold').fillColor('#0B1024').fontSize(9.5).text("ENTRY GUIDELINES — ESPLENDIDEZ '27 ORGANISING COMMITTEE", 56, noteY + 12, { width: 483 });
    doc.font('Helvetica').fillColor('#334155').fontSize(8.5).text(
      '1. Present this official Hall Ticket (digital QR or printed copy) with a valid Photo College ID at check-in.\n' +
        '2. Report to your scheduled event desk at least 30 minutes prior to commencement.\n' +
        '3. Official Helpdesk: esplendidez27@gmail.com  ·  Instagram: @esplendidez_27.',
      56,
      noteY + 28,
      { width: 483, lineGap: 2 },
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
      const fileStat = await fs.stat(targetPath).catch(() => null);
      if (fileStat && fileStat.mtimeMs >= ticketTemplateMtimeMs) {
        const existingBuffer = await fs.readFile(targetPath);
        return { buffer: existingBuffer, fileName, filePath: targetPath, registration: serialized };
      }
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
      eventTagline: getEventTagline(serialized),
      festDates: config.festDates,
      festVenue: config.festVenue,
    };
  }

  return {
    ensureHallTicketPdf,
    getHallTicketQr,
  };
}
