import crypto from 'node:crypto';
import { calculateEventFee } from '../config/eventsCatalog.js';
import { withTransaction } from '../db/pool.js';
import { registrationRepository } from '../repositories/registrationRepository.js';
import { parseRegistrationInput } from '../schemas/registrationSchema.js';
import { AppError } from '../utils/errors.js';
import { generateAccessToken, hashAccessToken } from '../utils/security.js';

function mapLegacyUiStatus(row) {
  if (row.registration_status === 'CONFIRMED') return 'PAID';
  if (row.payment_status === 'REFUNDED') return 'REFUNDED';
  return 'PENDING';
}

function mapLegacyPaymentStatus(row) {
  const status = row.latest_payment_status || row.payment_status;
  if (status === 'SUBMITTED') return 'REVIEW';
  if (status === 'VERIFIED') return 'PAID';
  if (status === 'REJECTED') return 'FAILED';
  return status || 'PENDING';
}

export function serializeRegistrationView({ row, members = [] }) {
  const nonLeaderMembers = members
    .filter((m) => m.member_role !== 'LEADER')
    .map((m) => m.member_name);
  const teamSize = Math.max(1, members.length || 1);
  const totalAmount = Number(row.total_amount);

  return {
    // Primary PostgreSQL structured response
    registration_uuid: row.registration_uuid,
    registration_number: row.registration_number,
    registration_status: row.registration_status,
    payment_status: mapLegacyPaymentStatus(row),
    raw_payment_status: row.payment_status,
    total_amount: totalAmount,
    registered_at: row.registered_at,
    verified_at: row.reg_verified_at || row.payment_verified_at || null,
    hall_ticket_number: row.hall_ticket_number || null,
    is_test: Boolean(row.is_test),
    participant: {
      id: row.user_id,
      full_name: row.full_name,
      email: row.email,
      phone_number: row.phone_number,
      college_name: row.college_name,
      course: row.course,
      state: row.state,
      city: row.city,
    },
    event_details: {
      id: Number(row.event_id),
      event_code: row.event_code || null,
      event_name: row.event_name,
      event_category: row.event_category,
      registration_fee: Number(row.registration_fee),
      group_fee: Number(row.group_fee || 0),
      per_member: Boolean(row.per_member),
      registration_type: row.registration_type,
    },
    team_details: row.team_id
      ? {
          id: row.team_id,
          team_name: row.team_name,
          size: teamSize,
          members: members.map((m) => ({
            id: m.id,
            name: m.member_name,
            role: m.member_role,
          })),
        }
      : null,
    payment: row.payment_id
      ? {
          id: row.payment_id,
          payment_reference: row.payment_reference,
          upi_transaction_id: row.upi_transaction_id || null,
          expected_amount: Number(row.expected_amount),
          submitted_amount: row.submitted_amount !== null ? Number(row.submitted_amount) : null,
          payment_method: row.payment_method,
          payment_app: row.payment_app || null,
          payment_status: row.latest_payment_status,
          qr_valid: Boolean(
            row.latest_payment_status === 'PENDING' &&
              row.upi_uri &&
              !row.qr_invalidated_at &&
              (!row.expires_at || new Date(row.expires_at).getTime() > Date.now()),
          ),
          checkout_completed: Boolean(
            row.registration_status === 'CONFIRMED' ||
              row.latest_payment_status === 'SUBMITTED' ||
              row.latest_payment_status === 'VERIFIED',
          ),
          upi_uri:
            row.latest_payment_status === 'PENDING' && !row.qr_invalidated_at
              ? row.upi_uri || null
              : null,
          qr_invalidated_at: row.qr_invalidated_at || null,
          transaction_date: row.transaction_date || null,
          submitted_at: row.payment_submitted_at || null,
          verified_at: row.payment_verified_at || null,
          rejection_reason: row.rejection_reason || null,
        }
      : null,

    // Flattened keys matching existing React Status / HallTicket / Admin UI
    id: row.registration_number,
    status: mapLegacyUiStatus(row),
    event_id: Number(row.event_id),
    event_code: row.event_code || null,
    event: row.event_name,
    name: row.full_name,
    email: row.email,
    mobile: row.phone_number,
    college: row.college_name,
    course: row.course,
    state: row.state,
    city: row.city,
    team: row.team_name || '',
    size: teamSize,
    members: nonLeaderMembers.join(', '),
    amount: totalAmount,
    order_id: row.payment_reference || null,
    utr: row.upi_transaction_id || null,
    method: row.payment_method || null,
    payment_app: row.payment_app || null,
    upi_uri:
      row.latest_payment_status === 'PENDING' && !row.qr_invalidated_at
        ? row.upi_uri || null
        : null,
    receipt: row.hall_ticket_number || null,
    created: row.registered_at,
    payment_created: row.payment_created_at || null,
    paid_at: row.reg_verified_at || row.payment_verified_at || null,
    failure_reason: row.rejection_reason || null,
  };
}

function toNormalizedAlnum(text) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .toUpperCase();
}

export function buildHumanRegistrationNumber({ eventName, teamName, fullName }) {
  const withoutParens = String(eventName || '').replace(/\(.*?\)/g, ' ');
  const cleanedEventWords = toNormalizedAlnum(withoutParens)
    .replace(/\b(COMPETITION|CONTEST|TOURNAMENT|SHOWCASE|PAYMENT|SHOW)\b/g, ' ')
    .replace(/\s+/g, '');
  const fallbackEventWords = toNormalizedAlnum(withoutParens).replace(/\s+/g, '');
  const eventSlug = (cleanedEventWords || fallbackEventWords || 'EVENT').slice(0, 10);

  const rawSubject = String(teamName || '').trim() || String(fullName || '').trim() || 'GUEST';
  const subjectSlug = toNormalizedAlnum(rawSubject).replace(/\s+/g, '') || 'GUEST';
  const maxSubjectLen = Math.max(8, Math.min(11, 18 - eventSlug.length));
  const code4 = crypto.randomBytes(2).toString('hex').toUpperCase();

  return `EZ27-${eventSlug}-${subjectSlug.slice(0, maxSubjectLen)}-${code4}`;
}

export function createRegistrationService({
  pool,
  emailService = null,
  cacheService = null,
  captchaService = null,
}) {
  async function registerParticipant(rawBody, { ipAddress = null } = {}) {
    if (captchaService?.isRequired()) {
      await captchaService.verifyAndConsume({
        captchaId: rawBody?.captcha_id,
        captchaAnswer: rawBody?.captcha_answer,
      });
    }

    const input = parseRegistrationInput(rawBody);

    let createdResult;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        createdResult = await withTransaction(pool, async (client) => {
          // Advisory locks prevent race conditions for identical email or phone registrations on the same event.
          await registrationRepository.acquireAdvisoryLock(client, `reg:email:${input.event_id}:${input.email}`);
          await registrationRepository.acquireAdvisoryLock(client, `reg:phone:${input.event_id}:${input.phone_number}`);

          const eventRow = await registrationRepository.findEventById(client, input.event_id);
          if (!eventRow) {
            throw new AppError(404, 'Event not found.');
          }
          if (eventRow.registration_status !== 'OPEN' || Number(eventRow.registration_fee) < 0) {
            throw new AppError(400, 'Registration for this event is not open yet.');
          }

          const participantCount = 1 + input.team_members.length;
          if (
            participantCount < Number(eventRow.min_team_size) ||
            participantCount > Number(eventRow.maximum_team_size)
          ) {
            throw new AppError(
              400,
              `This event requires ${eventRow.min_team_size} to ${eventRow.maximum_team_size} participants.`,
            );
          }

          if (participantCount > 1 && !input.team_name) {
            throw new AppError(400, 'Enter a team name for multi-member participation.');
          }

          const duplicate = await registrationRepository.findActiveRegistrationByEmailOrPhone(
            client,
            eventRow.id,
            input.email,
            input.phone_number,
          );
          if (duplicate) {
            throw new AppError(
              409,
              `This email or mobile number is already registered for ${eventRow.event_name} (Reg ID: ${duplicate.registration_number}). You can still register for other events using the same details.`,
            );
          }

          const userRow = await registrationRepository.upsertUser(client, input);

          let teamRow = null;
          if (participantCount > 1 || input.team_name) {
            teamRow = await registrationRepository.createTeam(client, {
              teamName: input.team_name || `${input.full_name}'s Team`,
              leaderId: userRow.id,
              leaderName: input.full_name,
              eventId: eventRow.id,
              memberNames: input.team_members,
            });
          }

          // Amount is always computed strictly from the PostgreSQL event record.
          const totalAmount = calculateEventFee(eventRow, participantCount);
          const isFree = totalAmount === 0;
          const isTest = eventRow.id === 29 || /\btest\b/i.test(eventRow.event_name);

          const registrationNumber = buildHumanRegistrationNumber({
            eventName: eventRow.event_name,
            teamName: input.team_name,
            fullName: input.full_name,
          });
          const rawAccessToken = generateAccessToken();
          const accessTokenHash = hashAccessToken(rawAccessToken);
          const hallTicketNumber = isFree
            ? await registrationRepository.allocateHallTicketNumber(client)
            : null;
          const verifiedAt = isFree ? new Date().toISOString() : null;

          const registrationRow = await registrationRepository.createRegistration(client, {
            registrationNumber,
            userId: userRow.id,
            eventId: eventRow.id,
            teamId: teamRow?.id || null,
            registrationStatus: isFree ? 'CONFIRMED' : 'PENDING_PAYMENT',
            paymentStatus: isFree ? 'VERIFIED' : 'PENDING',
            totalAmount,
            verifiedAt,
            hallTicketNumber,
            accessTokenHash,
            isTest,
          });

          const paymentReference = isFree ? `${registrationNumber}-FREE` : `${registrationNumber}-1`;
          const paymentRow = await registrationRepository.createPayment(client, {
            registrationId: registrationRow.id,
            paymentReference,
            expectedAmount: totalAmount,
            submittedAmount: isFree ? 0 : null,
            paymentMethod: isFree ? 'FREE_ENTRY' : 'DYNAMIC_UPI_QR',
            paymentStatus: isFree ? 'VERIFIED' : 'PENDING',
            verifiedAt,
          });

          await registrationRepository.insertAuditLog(client, {
            registrationId: registrationRow.id,
            action: isFree ? 'FREE_REGISTRATION_CONFIRMED' : isTest ? 'TEST_REGISTERED' : 'REGISTERED',
            entityType: 'registration',
            entityId: registrationRow.id,
            newValue: {
              registration_number: registrationNumber,
              event_id: eventRow.id,
              total_amount: totalAmount,
              team_size: participantCount,
              payment_reference: paymentReference,
              is_test: isTest,
            },
            ipAddress,
          });

          const detail = await registrationRepository.findRegistrationDetailByUuid(client, registrationRow.id);
          return {
            detail,
            accessToken: rawAccessToken,
            paymentId: paymentRow.id,
          };
        });
        break;
      } catch (err) {
        if (
          err?.code === '23505' &&
          err?.constraint === 'registrations_registration_number_key' &&
          attempt < 2
        ) {
          continue;
        }
        if (err?.code === '23505') {
          throw new AppError(
            409,
            'This email or mobile number is already registered for this event. You can still register for other events using the same details.',
          );
        }
        throw err;
      }
    }

    const serialized = serializeRegistrationView(createdResult.detail);
    if (cacheService) {
      await cacheService.del('admin:dashboard:summary');
    }
    if (emailService) {
      const regUuid = serialized.registration_uuid;
      const accessToken = createdResult.accessToken;
      const isFree = serialized.total_amount === 0;
      emailService.queueTask(() =>
        Promise.allSettled([
          emailService.sendParticipantEmail({
            kind: isFree ? 'hall_ticket' : 'welcome',
            registration: serialized,
            token: accessToken,
            idempotencyKey: isFree ? `MAIL:hall_ticket:${regUuid}` : `MAIL:welcome:${regUuid}`,
          }),
          emailService.sendOrganiserAlert({
            kind: 'new_registration',
            registration: serialized,
            idempotencyKey: `MAIL:alert_new:${regUuid}`,
          }),
        ]),
      );
    }

    return {
      ...serialized,
      token: createdResult.accessToken,
      access_token: createdResult.accessToken,
    };
  }

  async function getRegistrationByIdentifier(identifier, { cacheMeta = null } = {}) {
    const authRecord = await registrationRepository.findAccessAuthByIdentifier(pool, identifier);
    if (!authRecord) {
      throw new AppError(404, 'Registration not found.');
    }
    const cacheKey = `reg:view:${authRecord.id}`;
    if (cacheService) {
      const cached = await cacheService.getJson(cacheKey);
      if (cached.hit && cached.value) {
        if (cacheMeta) cacheMeta.hit = true;
        return cached.value;
      }
    }

    const detail = await registrationRepository.findRegistrationDetailByUuid(pool, authRecord.id);
    if (!detail) {
      throw new AppError(404, 'Registration not found.');
    }
    const view = serializeRegistrationView(detail);
    if (cacheService) {
      await cacheService.setJson(cacheKey, view, 20);
      if (cacheMeta) cacheMeta.hit = false;
    }
    return view;
  }

  return {
    registerParticipant,
    getRegistrationByIdentifier,
  };
}
