import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { registrationRepository } from '../repositories/registrationRepository.js';
import { AppError } from '../utils/errors.js';
import { generateTicketQrBuffer, generateTicketQrDataUrl, resolvedLogoPath } from './ticketService.js';

const defaultOutboxDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../data/outbox',
);

const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const fmtIst = (iso) =>
  iso
    ? `${new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST`
    : '—';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function buildEmailLayout({ config, badge = '', heading, bodyHtml, logoSrc = '' }) {
  const logoCell = logoSrc
    ? `<td style="width:66px;vertical-align:middle;padding-right:14px;">
         <img src="${esc(logoSrc)}" alt="${esc(config.festName)}" width="54" height="54" style="display:block;width:54px;height:54px;border-radius:12px;border:1px solid rgba(212,180,117,0.45);background:#070A16;object-fit:contain;" />
       </td>`
    : '';
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#07080A;font-family:'Segoe UI',Arial,sans-serif;color:#e4e4d7;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background:#0B0D13;border:1px solid #3b2a66;border-radius:20px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;background:linear-gradient(135deg,#0B1024,#1B1642 60%,#2A1845);border-bottom:2px solid #D4B475;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            ${logoCell}
            <td style="vertical-align:middle;">
              <div style="font-size:10.5px;letter-spacing:1.4px;text-transform:uppercase;color:#D4B475;font-weight:700;">Department of Engineering &amp; Technology, USTM</div>
              <h1 style="margin:6px 0 3px;font-size:26px;color:#ffffff;line-height:1.15;">${esc(config.festName)}</h1>
              <div style="font-size:12px;color:#C4A3FF;font-style:italic;">Where Excellence Meets Absolute Insanity</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 28px;">
        ${badge}
        <h2 style="margin:0 0 12px;font-size:20px;color:#ffffff;">${esc(heading)}</h2>
        ${bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;background:#090A0F;border-top:1px solid #1f1f27;font-size:12px;color:#71717a;">
        Warm regards,<br/><strong style="color:#d4d4d8;">Organising Committee — ${esc(config.festName)}, USTM</strong><br/>
        Helpdesk: esplendidez27@gmail.com · Instagram: @esplendidez_27
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildParticipantEmailContent(kind, reg, token, config, extras = {}) {
  const site = String(config.siteUrl || 'http://localhost:5173').replace(/\/+$/, '');
  const regNo = reg.registration_number || reg.id;
  const eventDisplay = reg.event_code ? `[${reg.event_code}] ${reg.event}` : reg.event;
  const statusUrl = `${site}/?reg=${encodeURIComponent(regNo)}${token ? `#${encodeURIComponent(token)}` : ''}`;

  const logoSrc = extras.logoSrc || `${site}/ez-logo.png`;

  if (kind === 'welcome') {
    return {
      subject: `Registration Received — ${config.festName} (${regNo} · ${eventDisplay})`,
      html: buildEmailLayout({
        config,
        logoSrc,
        heading: `Welcome, ${reg.name}!`,
        bodyHtml: `
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#d4d4d8;">
            Your registration request has been saved. Complete your UPI QR payment and submit your 12-digit UTR using your status link below.
          </p>
          <table width="100%" cellspacing="0" cellpadding="8" style="background:#12141C;border:1px solid #27272a;border-radius:12px;font-size:13px;margin-bottom:18px;">
            <tr><td style="color:#a1a1aa;width:150px;">Registration No.</td><td style="color:#ffffff;font-weight:700;">${esc(regNo)}</td></tr>
            <tr><td style="color:#a1a1aa;">Event</td><td style="color:#ffffff;font-weight:600;">${esc(eventDisplay)}</td></tr>
            <tr><td style="color:#a1a1aa;">Payment Ref</td><td style="color:#e4e4e7;font-family:monospace;">${esc(reg.order_id || '—')}</td></tr>
            <tr><td style="color:#a1a1aa;">Payable Fee</td><td style="color:#C4A3FF;font-weight:700;">₹${esc(reg.amount)}</td></tr>
          </table>
          <a href="${esc(statusUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:linear-gradient(90deg,#B9C6FF,#B4A4FF,#E9A8D6);color:#0B0B1A;font-weight:700;font-size:13.5px;text-decoration:none;">
            Open UPI QR &amp; Complete Payment →
          </a>`,
      }),
    };
  }

  if (kind === 'utr_submitted') {
    return {
      subject: `Payment Submitted for Verification — ${regNo} (${eventDisplay})`,
      html: buildEmailLayout({
        config,
        logoSrc,
        badge: `<div style="display:inline-block;margin-bottom:12px;padding:4px 12px;border-radius:999px;background:rgba(251,191,36,0.16);border:1px solid rgba(251,191,36,0.45);color:#fde68a;font-size:11px;font-weight:700;">⏳ VERIFICATION PENDING</div>`,
        heading: `Payment Details Submitted, ${reg.name}`,
        bodyHtml: `
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#d4d4d8;">
            We received your UPI UTR submission. Our finance organisers are verifying your transaction against the fest bank statement. <strong>Do not pay again.</strong>
          </p>
          <table width="100%" cellspacing="0" cellpadding="8" style="background:#12141C;border:1px solid #27272a;border-radius:12px;font-size:13px;margin-bottom:18px;">
            <tr><td style="color:#a1a1aa;width:150px;">Registration No.</td><td style="color:#ffffff;font-weight:700;">${esc(regNo)}</td></tr>
            <tr><td style="color:#a1a1aa;">Event</td><td style="color:#ffffff;">${esc(eventDisplay)}</td></tr>
            <tr><td style="color:#a1a1aa;">Submitted UTR</td><td style="color:#fde68a;font-family:monospace;font-weight:700;">${esc(reg.utr || '—')}</td></tr>
            <tr><td style="color:#a1a1aa;">Expected Amount</td><td style="color:#C4A3FF;font-weight:700;">₹${esc(reg.amount)}</td></tr>
          </table>
          <a href="${esc(statusUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:linear-gradient(90deg,#B9C6FF,#B4A4FF,#E9A8D6);color:#0B0B1A;font-weight:700;font-size:13.5px;text-decoration:none;">
            Track Verification Status →
          </a>`,
      }),
    };
  }

  if (kind === 'payment_rejected') {
    return {
      subject: `Action Required: Payment Verification Rejected — ${regNo}`,
      html: buildEmailLayout({
        config,
        logoSrc,
        badge: `<div style="display:inline-block;margin-bottom:12px;padding:4px 12px;border-radius:999px;background:rgba(244,63,94,0.16);border:1px solid rgba(251,113,133,0.45);color:#fda4af;font-size:11px;font-weight:700;">⚠ PAYMENT NOT VERIFIED</div>`,
        heading: `Payment Could Not Be Verified`,
        bodyHtml: `
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#d4d4d8;">
            Your submitted UPI payment for <strong>${esc(eventDisplay)}</strong> (${esc(regNo)}) could not be confirmed by the organisers.
          </p>
          <div style="padding:12px 14px;margin-bottom:16px;background:rgba(244,63,94,0.1);border:1px solid rgba(251,113,133,0.35);border-radius:10px;color:#fecdd3;font-size:13px;">
            <strong>Reason:</strong> ${esc(reg.failure_reason || 'Transaction could not be matched in the bank statement.')}
          </div>
          <p style="margin:0 0 16px;font-size:13px;color:#a1a1aa;">
            You do not need to register again. Open your link below to generate a fresh 5-minute UPI QR and submit the correct 12-digit UTR.
          </p>
          <a href="${esc(statusUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:linear-gradient(90deg,#B9C6FF,#B4A4FF,#E9A8D6);color:#0B0B1A;font-weight:700;font-size:13.5px;text-decoration:none;">
            Resubmit Payment / Check Status →
          </a>`,
      }),
    };
  }

  // Default: verified hall_ticket email
  const passNo = reg.hall_ticket_number || reg.receipt || regNo;
  return {
    subject: `Official Hall Ticket Confirmed — ${config.festName} (${eventDisplay} · ${regNo})`,
    html: buildEmailLayout({
      config,
      logoSrc,
      badge: `<div style="display:inline-block;margin-bottom:12px;padding:5px 12px;border-radius:999px;background:rgba(16,185,129,0.16);border:1px solid rgba(52,211,153,0.45);color:#6ee7b7;font-size:11.5px;font-weight:700;">✓ OFFICIAL HALL TICKET · CONFIRMED ENTRY PASS</div>`,
      heading: `Your Seat Is Confirmed, ${reg.name}!`,
      bodyHtml: `
        <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#d4d4d8;">
          Your payment has been verified and your registration is <strong>CONFIRMED</strong>. Present the attached <strong>PDF Hall Ticket</strong> or QR code at campus check-in.
        </p>
        <table width="100%" cellspacing="0" cellpadding="0" style="background:#12141C;border:1px solid #3b2a66;border-radius:16px;overflow:hidden;margin-bottom:20px;">
          <tr>
            <td style="padding:16px;vertical-align:top;">
              <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#9BB4FF;">Hall Ticket No.</div>
              <div style="font-size:19px;font-weight:800;color:#ffffff;margin-bottom:10px;">${esc(passNo)}</div>
              <table width="100%" cellspacing="0" cellpadding="4" style="font-size:12.5px;">
                <tr><td style="color:#a1a1aa;width:110px;">Event</td><td style="color:#ffffff;font-weight:700;">${esc(eventDisplay)}</td></tr>
                <tr><td style="color:#a1a1aa;">Reg No.</td><td style="color:#e4e4e7;font-family:monospace;">${esc(regNo)}</td></tr>
                <tr><td style="color:#a1a1aa;">Team</td><td style="color:#e4e4e7;">${esc(reg.team ? `${reg.team} (${reg.size})` : 'Individual')}</td></tr>
                <tr><td style="color:#a1a1aa;">Amount Paid</td><td style="color:#6ee7b7;font-weight:700;">${reg.amount > 0 ? `₹${esc(reg.amount)}` : 'Free Entry (₹0)'}</td></tr>
                <tr><td style="color:#a1a1aa;">UTR Ref</td><td style="color:#e4e4e7;font-family:monospace;">${esc(reg.utr || '—')}</td></tr>
                <tr><td style="color:#a1a1aa;">Verified</td><td style="color:#e4e4e7;">${esc(fmtIst(reg.verified_at || reg.paid_at))}</td></tr>
              </table>
            </td>
            <td style="width:160px;padding:16px;background:#ffffff;text-align:center;vertical-align:middle;">
              <img src="${esc(extras.qrSrc || '')}" alt="Hall Ticket QR" width="128" height="128" style="display:block;margin:0 auto;" />
              <div style="margin-top:8px;font-size:10px;font-weight:700;color:#4c1d95;">SCAN AT CHECK-IN</div>
            </td>
          </tr>
        </table>
        <a href="${esc(statusUrl)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:linear-gradient(90deg,#B9C6FF,#B4A4FF,#E9A8D6);color:#0B0B1A;font-weight:700;font-size:13.5px;text-decoration:none;">
          Open Interactive Hall Ticket →
        </a>`,
    }),
  };
}

function buildOrganiserAlertEmailContent(kind, reg, config, extras = {}) {
  const site = String(config.siteUrl || 'http://localhost:5173').replace(/\/+$/, '');
  const logoSrc = extras.logoSrc || `${site}/ez-logo.png`;
  const regNo = reg.registration_number || reg.id;
  const eventDisplay = reg.event_code ? `[${reg.event_code}] ${reg.event}` : reg.event;
  const adminUrl =
    kind === 'payment_review'
      ? `${site}/admin?review=${encodeURIComponent(regNo)}`
      : `${site}/admin`;
  const testPrefix = reg.is_test ? '[TEST] ' : '';

  const subject =
    kind === 'payment_review'
      ? `${testPrefix}Verify ₹${reg.amount} UTR — ${reg.name} (${regNo} · UTR ${reg.utr || ''})`
      : `${testPrefix}New Registration — ${reg.name} (${eventDisplay} · ${reg.amount > 0 ? `₹${reg.amount}` : 'Free'})`;

  const html = buildEmailLayout({
    config,
    logoSrc,
    heading:
      kind === 'payment_review'
        ? `${testPrefix}UTR Submitted — Ready for Verification`
        : `${testPrefix}New Event Registration`,
    bodyHtml: `
      <table width="100%" cellspacing="0" cellpadding="6" style="background:#12141C;border:1px solid #27272a;border-radius:10px;font-size:13px;margin-bottom:18px;">
        <tr><td style="color:#a1a1aa;width:140px;">Reg No.</td><td style="color:#ffffff;font-family:monospace;font-weight:700;">${esc(regNo)}</td></tr>
        <tr><td style="color:#a1a1aa;">Participant</td><td style="color:#ffffff;">${esc(reg.name)} · ${esc(reg.mobile)}</td></tr>
        <tr><td style="color:#a1a1aa;">Email</td><td style="color:#e4e4e7;">${esc(reg.email)}</td></tr>
        <tr><td style="color:#a1a1aa;">Event</td><td style="color:#ffffff;font-weight:600;">${esc(eventDisplay)}</td></tr>
        <tr><td style="color:#a1a1aa;">Amount</td><td style="color:#6ee7b7;font-weight:700;">${reg.amount > 0 ? `₹${esc(reg.amount)}` : 'Free Entry'}</td></tr>
        <tr><td style="color:#a1a1aa;">Payment Ref</td><td style="color:#e4e4e7;font-family:monospace;">${esc(reg.order_id || '—')}</td></tr>
        ${reg.utr ? `<tr><td style="color:#a1a1aa;">Submitted UTR</td><td style="color:#fde68a;font-family:monospace;font-weight:700;">${esc(reg.utr)}</td></tr>` : ''}
      </table>
      <a href="${esc(adminUrl)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:linear-gradient(90deg,#B9C6FF,#B4A4FF,#E9A8D6);color:#0B0B1A;font-weight:700;font-size:13px;text-decoration:none;">
        ${kind === 'payment_review' ? 'Verify Payment in Dashboard →' : 'Open Organiser Dashboard →'}
      </a>`,
  });

  return { subject, html };
}

export function createEmailService({
  pool,
  config,
  ticketService,
  outboxDir = defaultOutboxDir,
  customTransporter = null,
  maxAttempts = 3,
  retryDelayMs = config.isTest ? 5 : 400,
} = {}) {
  const pendingTasks = new Set();

  function trackTask(promise) {
    pendingTasks.add(promise);
    const cleanup = () => pendingTasks.delete(promise);
    promise.then(cleanup, cleanup);
    return promise;
  }

  async function flushPending() {
    while (pendingTasks.size > 0) {
      await Promise.allSettled(Array.from(pendingTasks));
    }
  }

  function createSmtpTransport() {
    if (customTransporter) return customTransporter;
    if (config.isTest || !config.smtpUser || !config.smtpPass) return null;
    return nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpPort === 465,
      auth: { user: config.smtpUser, pass: config.smtpPass },
    });
  }

  async function deliverWithRetry({ to, subject, html, attachments = [] }) {
    if (config.mailProvider === 'resend' && config.resendApiKey && !customTransporter) {
      let lastError;
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${config.resendApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: config.smtpFrom,
              to: Array.isArray(to) ? to : [to],
              subject,
              html,
              attachments: attachments
                .filter((a) => !a.cid && a.content)
                .map((a) => ({
                  filename: a.filename,
                  content: Buffer.from(a.content).toString('base64'),
                })),
            }),
          });
          if (!response.ok) {
            throw new Error(`Resend HTTP ${response.status}`);
          }
          const body = await response.json();
          return { ok: true, mode: 'resend', attempts: attempt, messageId: body.id || 'resend' };
        } catch (err) {
          lastError = err;
          if (attempt < maxAttempts) await sleep(retryDelayMs * attempt);
        }
      }
      return { ok: false, mode: 'resend', attempts: maxAttempts, error: lastError?.message || 'Resend failed' };
    }

    const transport = createSmtpTransport();
    if (!transport) {
      return { ok: true, mode: 'preview', attempts: 1 };
    }

    let lastError;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const info = await transport.sendMail({
          from: config.smtpFrom,
          to,
          subject,
          html,
          attachments,
        });
        return { ok: true, mode: 'smtp', attempts: attempt, messageId: info?.messageId || 'sent' };
      } catch (err) {
        lastError = err;
        if (attempt < maxAttempts) await sleep(retryDelayMs * attempt);
      }
    }
    return { ok: false, mode: 'smtp', attempts: maxAttempts, error: lastError?.message || 'SMTP failed' };
  }

  async function claimOnce(idempotencyKey, registrationUuid, action, payload) {
    if (!idempotencyKey) return true;
    const res = await pool.query(
      `
      INSERT INTO audit_logs (registration_id, action, entity_type, entity_id, new_value, idempotency_key)
      VALUES ($1, $2, 'email', $3, $4::jsonb, $5)
      ON CONFLICT (idempotency_key) DO NOTHING
      RETURNING id;
      `,
      [registrationUuid, action, String(registrationUuid), JSON.stringify(payload), idempotencyKey],
    );
    return res.rowCount > 0;
  }

  async function writePreviewHtml(fileName, html) {
    if (config.isTest) return null;
    await fs.mkdir(outboxDir, { recursive: true });
    const fullPath = path.join(outboxDir, fileName);
    await fs.writeFile(fullPath, html, 'utf8');
    return fullPath;
  }

  async function sendParticipantEmail({
    kind,
    registration,
    token = '',
    idempotencyKey = null,
    forceResend = false,
    adminId = null,
  }) {
    if (!registration?.email) return { ok: false, skipped: true };

    if (idempotencyKey && !forceResend) {
      const claimed = await claimOnce(idempotencyKey, registration.registration_uuid, 'EMAIL_CLAIMED', {
        kind,
        to: registration.email,
      });
      if (!claimed) {
        return { ok: true, skipped: true, duplicateBlocked: true };
      }
    }

    const regNo = registration.registration_number || registration.id;
    const attachments = [];
    const canInlineLogo = existsSync(resolvedLogoPath);
    const useCidLogo = canInlineLogo && config.mailProvider !== 'resend';
    const mailLogoSrc = useCidLogo ? 'cid:ez-logo' : undefined;
    let previewHtml;
    let sendHtml;
    let subject;

    if (kind === 'hall_ticket') {
      const { buffer: pdfBuffer, fileName: pdfName } = await ticketService.ensureHallTicketPdf(
        registration.registration_uuid,
      );
      const qrDataUrl = await generateTicketQrDataUrl(registration, config.siteUrl);
      const qrBuffer = await generateTicketQrBuffer(registration, config.siteUrl);

      previewHtml = buildParticipantEmailContent('hall_ticket', registration, token, config, {
        qrSrc: qrDataUrl,
      }).html;

      const mail = buildParticipantEmailContent('hall_ticket', registration, token, config, {
        qrSrc: 'cid:hall-ticket-qr',
        logoSrc: mailLogoSrc,
      });
      subject = mail.subject;
      sendHtml = mail.html;

      attachments.push({ filename: pdfName, content: pdfBuffer, contentType: 'application/pdf' });
      attachments.push({ filename: 'qr.png', content: qrBuffer, cid: 'hall-ticket-qr', contentDisposition: 'inline' });
      if (useCidLogo) {
        attachments.push({ filename: 'ez-logo.png', path: resolvedLogoPath, cid: 'ez-logo', contentDisposition: 'inline' });
      }
    } else {
      const builtPreview = buildParticipantEmailContent(kind, registration, token, config);
      const builtMail = buildParticipantEmailContent(kind, registration, token, config, {
        logoSrc: mailLogoSrc,
      });
      subject = builtMail.subject;
      previewHtml = builtPreview.html;
      sendHtml = builtMail.html;
      if (useCidLogo) {
        attachments.push({ filename: 'ez-logo.png', path: resolvedLogoPath, cid: 'ez-logo', contentDisposition: 'inline' });
      }
    }

    const previewFile = await writePreviewHtml(`${regNo}-${kind}.html`, previewHtml);
    const delivery = await deliverWithRetry({
      to: registration.email,
      subject,
      html: sendHtml,
      attachments,
    });

    await registrationRepository.insertAuditLog(pool, {
      adminId,
      registrationId: registration.registration_uuid,
      action: delivery.ok
        ? delivery.mode === 'preview'
          ? 'EMAIL_PREVIEW_SAVED'
          : forceResend
            ? 'ADMIN_EMAIL_RESENT'
            : 'EMAIL_SENT'
        : 'EMAIL_DELIVERY_FAILED',
      entityType: 'email',
      entityId: registration.registration_uuid,
      newValue: {
        kind,
        to: registration.email,
        mode: delivery.mode,
        attempts: delivery.attempts,
        messageId: delivery.messageId || null,
        error: delivery.error || null,
        previewFile: previewFile ? path.basename(previewFile) : null,
      },
    });

    return { ...delivery, kind, previewFile };
  }

  async function sendOrganiserAlert({ kind, registration, idempotencyKey = null }) {
    const recipients = config.organiserAlertEmails;
    if (!registration || !recipients.length) return { ok: false, skipped: true };

    if (idempotencyKey) {
      const claimed = await claimOnce(
        idempotencyKey,
        registration.registration_uuid,
        'ORGANISER_ALERT_CLAIMED',
        { kind, recipients },
      );
      if (!claimed) {
        return { ok: true, skipped: true, duplicateBlocked: true };
      }
    }

    const regNo = registration.registration_number || registration.id;
    const useCidLogo = existsSync(resolvedLogoPath) && config.mailProvider !== 'resend';
    const previewMail = buildOrganiserAlertEmailContent(kind, registration, config);
    const sendMail = buildOrganiserAlertEmailContent(kind, registration, config, {
      logoSrc: useCidLogo ? 'cid:ez-logo' : undefined,
    });
    const alertAttachments = useCidLogo
      ? [{ filename: 'ez-logo.png', path: resolvedLogoPath, cid: 'ez-logo', contentDisposition: 'inline' }]
      : [];
    await writePreviewHtml(`ALERT-${regNo}-${kind}.html`, previewMail.html);

    const delivery = await deliverWithRetry({
      to: recipients.join(', '),
      subject: sendMail.subject,
      html: sendMail.html,
      attachments: alertAttachments,
    });

    await registrationRepository.insertAuditLog(pool, {
      registrationId: registration.registration_uuid,
      action: delivery.ok
        ? delivery.mode === 'preview'
          ? 'ORGANISER_ALERT_PREVIEW'
          : 'ORGANISER_ALERT_SENT'
        : 'ORGANISER_ALERT_FAILED',
      entityType: 'email',
      entityId: registration.registration_uuid,
      newValue: {
        kind,
        to: recipients,
        mode: delivery.mode,
        attempts: delivery.attempts,
        error: delivery.error || null,
      },
    });

    return delivery;
  }

  function queueTask(fn) {
    return trackTask(
      Promise.resolve()
        .then(fn)
        .catch((err) => {
          console.error('[email] Background notification failed:', err?.message || err);
        }),
    );
  }

  async function readEmailPreview(regNumber) {
    const clean = String(regNumber || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!clean) throw new AppError(400, 'Invalid registration ID.');
    for (const kind of ['hall_ticket', 'payment_rejected', 'utr_submitted', 'welcome']) {
      const filePath = path.join(outboxDir, `${clean}-${kind}.html`);
      if (existsSync(filePath)) {
        return { kind, html: await fs.readFile(filePath, 'utf8') };
      }
    }
    return null;
  }

  return {
    sendParticipantEmail,
    sendOrganiserAlert,
    queueTask,
    flushPending,
    readEmailPreview,
  };
}
