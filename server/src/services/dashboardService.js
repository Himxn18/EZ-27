import fs from 'node:fs/promises';
import { generateNextEventCode } from '../config/eventsCatalog.js';
import { withTransaction } from '../db/pool.js';
import { dashboardRepository } from '../repositories/dashboardRepository.js';
import { registrationRepository } from '../repositories/registrationRepository.js';
import {
  parseCreateAdminInput,
  parseCreateEventInput,
  parseRegistrationListQuery,
  parseUpdateAdminInput,
  parseUpdateEventInput,
} from '../schemas/adminDashboardSchema.js';
import { serializeEvent } from '../routes/eventRoutes.js';
import { serializeRegistrationView } from './registrationService.js';
import { AppError } from '../utils/errors.js';
import { ADMIN_ROLES, csvCell, hashPassword, ROLE_PERMISSIONS } from '../utils/security.js';

function mapJoinedRow(row) {
  const membersList = row.extra_members
    ? String(row.extra_members)
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean)
        .map((name, idx) => ({ id: `m-${idx}`, member_name: name, member_role: 'MEMBER' }))
    : [];

  const syntheticMembers = row.team_id
    ? [{ id: 'leader', member_name: row.full_name, member_role: 'LEADER' }, ...membersList]
    : [];

  return serializeRegistrationView({ row, members: syntheticMembers });
}

function serializeAdminSummary(admin) {
  return {
    id: admin.id,
    name: admin.name,
    username: admin.username,
    email: admin.email,
    role: admin.role,
    permissions: Array.from(ROLE_PERMISSIONS[admin.role] || []),
    is_active: Boolean(admin.is_active),
    created_at: admin.created_at,
    updated_at: admin.updated_at,
  };
}

function normalizeSummaryNumbers(summary) {
  return {
    total_live_registrations: Number(summary.total_live_registrations || 0),
    test_registrations: Number(summary.test_registrations || 0),
    total_registrations: Number(summary.total_registrations || 0),
    confirmed_registrations: Number(summary.confirmed_registrations || 0),
    pending_payments: Number(summary.pending_payments || 0),
    pending_verification: Number(summary.pending_verification || 0),
    verified_payments: Number(summary.verified_payments || 0),
    rejected_payments: Number(summary.rejected_payments || 0),
    refunded_payments: Number(summary.refunded_payments || 0),
    hall_tickets_issued: Number(summary.hall_tickets_issued || 0),
    total_expected_collection: Number(summary.total_expected_collection || 0),
    total_verified_collection: Number(summary.total_verified_collection || 0),
  };
}

export function createDashboardService({ pool, cacheService = null }) {
  async function getDashboard({ cacheMeta = null } = {}) {
    const cacheKey = 'admin:dashboard:summary';
    if (cacheService) {
      const cached = await cacheService.getJson(cacheKey);
      if (cached.hit && cached.value) {
        if (cacheMeta) cacheMeta.hit = true;
        return cached.value;
      }
    }

    const { summary, eventStats } = await dashboardRepository.getDashboardMetrics(pool);
    const pendingVerifications = await dashboardRepository.findFilteredRegistrations(
      pool,
      { paymentStatus: 'SUBMITTED', scope: 'all', limit: 50, offset: 0, page: 1 },
      { paginate: true },
    );

    const payload = {
      stats: normalizeSummaryNumbers(summary),
      event_stats: eventStats.map((e) => ({
        ...e,
        event_id: Number(e.event_id),
        registration_fee: Number(e.registration_fee),
        group_fee: Number(e.group_fee || 0),
        verified_collection: Number(e.verified_collection || 0),
      })),
      pending_verifications: pendingVerifications.rows.map(mapJoinedRow),
    };

    if (cacheService) {
      await cacheService.setJson(cacheKey, payload, 30);
      if (cacheMeta) cacheMeta.hit = false;
    }

    return payload;
  }

  async function listRegistrations(rawQuery = {}) {
    const filters = parseRegistrationListQuery(rawQuery);
    const { rows, total } = await dashboardRepository.findFilteredRegistrations(pool, filters, {
      paginate: true,
    });

    return {
      items: rows.map(mapJoinedRow),
      total,
      page: filters.page,
      limit: filters.limit,
      total_pages: Math.max(1, Math.ceil(total / filters.limit)),
    };
  }

  async function getRegistrationDetail(identifier) {
    const auth = await registrationRepository.findAccessAuthByIdentifier(pool, identifier);
    if (!auth) throw new AppError(404, 'Registration not found.');

    const detail = await registrationRepository.findRegistrationDetailByUuid(pool, auth.id);
    if (!detail) throw new AppError(404, 'Registration not found.');

    const auditTimeline = await dashboardRepository.findRecentAuditLogs(pool, {
      registrationUuid: auth.id,
      limit: 100,
    });

    return {
      ...serializeRegistrationView(detail),
      audit_timeline: auditTimeline,
    };
  }

  async function getLegacyAdminData(admin) {
    const [dashboard, allRegs, events, logs] = await Promise.all([
      getDashboard(),
      dashboardRepository.findFilteredRegistrations(
        pool,
        parseRegistrationListQuery({ scope: 'all', limit: 500, page: 1 }),
        { paginate: false },
      ),
      dashboardRepository.findAllEvents(pool),
      dashboardRepository.findRecentAuditLogs(pool, { limit: 300 }),
    ]);

    return {
      admin: serializeAdminSummary(admin),
      stats: dashboard.stats,
      event_stats: dashboard.event_stats,
      rows: allRegs.rows.map(mapJoinedRow),
      events: events.map(serializeEvent),
      logs: logs.map((l) => ({
        ...l,
        detail: l.new_value ? JSON.stringify(l.new_value) : l.old_value ? JSON.stringify(l.old_value) : '',
      })),
    };
  }

  async function exportRegistrationsCsv(rawQuery = {}, { admin, ipAddress = null } = {}) {
    const filters = parseRegistrationListQuery(rawQuery);
    const { rows } = await dashboardRepository.findFilteredRegistrations(pool, filters, {
      paginate: false,
    });
    const serialized = rows.map(mapJoinedRow);

    const headers = [
      'Registration No.',
      'Test Run',
      'Event Code',
      'Event Name',
      'Participant Name',
      'Email',
      'Mobile',
      'College',
      'Course',
      'State',
      'City',
      'Team',
      'Size',
      'Members',
      'Amount',
      'Registration Status',
      'Payment Status',
      'Payment Ref',
      'UTR',
      'Hall Ticket No.',
      'Registered At',
      'Verified At',
      'Rejection / Note',
    ];

    const lines = [
      headers.map(csvCell).join(','),
      ...serialized.map((r) =>
        [
          r.registration_number,
          r.is_test ? 'YES' : 'NO',
          r.event_code || '',
          r.event,
          r.name,
          r.email,
          r.mobile,
          r.college,
          r.course,
          r.state,
          r.city,
          r.team,
          r.size,
          r.members,
          r.amount,
          r.registration_status,
          r.raw_payment_status,
          r.order_id || '',
          r.utr || '',
          r.hall_ticket_number || '',
          r.registered_at,
          r.verified_at || '',
          r.failure_reason || '',
        ]
          .map(csvCell)
          .join(','),
      ),
    ];

    if (admin) {
      await registrationRepository.insertAuditLog(pool, {
        adminId: admin.id,
        action: 'CSV_EXPORTED',
        entityType: 'registration',
        entityId: 'export',
        newValue: { exported_rows: serialized.length },
        ipAddress,
      });
    }

    return lines.join('\n');
  }

  async function listEvents() {
    const events = await dashboardRepository.findAllEvents(pool);
    return events.map(serializeEvent);
  }

  async function createEvent(rawBody, { admin, ipAddress = null } = {}) {
    const input = parseCreateEventInput(rawBody);

    const created = await withTransaction(pool, async (client) => {
      const existingEvents = await dashboardRepository.findAllEvents(client);
      const existingCodes = existingEvents.map((e) => e.event_code);
      const eventCode =
        input.event_code || generateNextEventCode(input.event_category, existingCodes);

      const eventRow = await dashboardRepository.createEvent(client, {
        ...input,
        event_code: eventCode,
      });

      await registrationRepository.insertAuditLog(client, {
        adminId: admin.id,
        action: 'EVENT_CREATED',
        entityType: 'event',
        entityId: String(eventRow.id),
        newValue: {
          id: eventRow.id,
          event_code: eventRow.event_code,
          event_name: eventRow.event_name,
          registration_fee: Number(eventRow.registration_fee),
        },
        ipAddress,
      });

      return eventRow;
    });

    if (cacheService) {
      await Promise.all([
        cacheService.delPrefix('events:'),
        cacheService.del('admin:dashboard:summary'),
      ]);
    }
    return serializeEvent(created);
  }

  async function updateEvent(eventIdParam, rawBody, { admin, ipAddress = null } = {}) {
    const eventId = Number(eventIdParam);
    if (!Number.isInteger(eventId) || eventId < 1) {
      throw new AppError(400, 'Invalid event ID.');
    }
    const updates = parseUpdateEventInput(rawBody);

    const updated = await withTransaction(pool, async (client) => {
      const existing = await registrationRepository.findEventById(client, eventId);
      if (!existing) throw new AppError(404, 'Event not found.');

      const nextRow = await dashboardRepository.updateEvent(client, eventId, updates);
      await registrationRepository.insertAuditLog(client, {
        adminId: admin.id,
        action: 'EVENT_UPDATED',
        entityType: 'event',
        entityId: String(eventId),
        oldValue: {
          registration_fee: Number(existing.registration_fee),
          group_fee: Number(existing.group_fee || 0),
          registration_status: existing.registration_status,
        },
        newValue: {
          registration_fee: Number(nextRow.registration_fee),
          group_fee: Number(nextRow.group_fee || 0),
          registration_status: nextRow.registration_status,
        },
        ipAddress,
      });

      return nextRow;
    });

    if (cacheService) {
      await Promise.all([
        cacheService.delPrefix('events:'),
        cacheService.del('admin:dashboard:summary'),
      ]);
    }
    return serializeEvent(updated);
  }

  async function listAdmins() {
    const list = await dashboardRepository.listAdmins(pool);
    return list.map(serializeAdminSummary);
  }

  async function createAdmin(rawBody, { admin, ipAddress = null } = {}) {
    const input = parseCreateAdminInput(rawBody);
    const passwordHash = await hashPassword(input.password);

    try {
      const created = await withTransaction(pool, async (client) => {
        const row = await dashboardRepository.createAdmin(client, {
          name: input.name,
          username: input.username || null,
          email: input.email,
          passwordHash,
          role: input.role,
        });

        await registrationRepository.insertAuditLog(client, {
          adminId: admin.id,
          action: 'ADMIN_CREATED',
          entityType: 'admin',
          entityId: row.id,
          newValue: { email: row.email, username: row.username, role: row.role },
          ipAddress,
        });

        return row;
      });
      return serializeAdminSummary(created);
    } catch (err) {
      if (err?.code === '23505') {
        throw new AppError(409, 'An admin account with that email or username already exists.');
      }
      throw err;
    }
  }

  async function updateAdmin(targetAdminId, rawBody, { admin, ipAddress = null } = {}) {
    const input = parseUpdateAdminInput(rawBody);
    const passwordHash = input.password ? await hashPassword(input.password) : null;

    const updated = await withTransaction(pool, async (client) => {
      const target = await dashboardRepository.findAdminForUpdate(client, targetAdminId);
      if (!target) throw new AppError(404, 'Admin account not found.');

      const demotingOrDeactivating =
        (input.is_active === false && target.is_active) ||
        (input.role && input.role !== ADMIN_ROLES.SUPER_ADMIN && target.role === ADMIN_ROLES.SUPER_ADMIN);

      if (demotingOrDeactivating) {
        if (String(target.id) === String(admin.id)) {
          throw new AppError(400, 'You cannot deactivate or demote your own currently signed-in account.');
        }
        if (target.role === ADMIN_ROLES.SUPER_ADMIN) {
          const remaining = await dashboardRepository.countOtherActiveSuperAdmins(client, target.id);
          if (remaining < 1) {
            throw new AppError(400, 'At least one active SUPER_ADMIN account is required.');
          }
        }
      }

      const row = await dashboardRepository.updateAdmin(client, target.id, {
        name: input.name,
        role: input.role,
        isActive: input.is_active,
        passwordHash,
      });

      await registrationRepository.insertAuditLog(client, {
        adminId: admin.id,
        action: 'ADMIN_UPDATED',
        entityType: 'admin',
        entityId: target.id,
        oldValue: { role: target.role, is_active: target.is_active },
        newValue: {
          role: row.role,
          is_active: row.is_active,
          password_changed: Boolean(passwordHash),
        },
        ipAddress,
      });

      return row;
    });

    return serializeAdminSummary(updated);
  }

  async function deleteRegistration(identifier, { admin, onlyTest = false, ipAddress = null } = {}) {
    const auth = await registrationRepository.findAccessAuthByIdentifier(pool, identifier);
    if (!auth) throw new AppError(404, 'Registration not found.');

    const deleted = await withTransaction(pool, async (client) => {
      const checkRes = await client.query(
        'SELECT id, registration_number, is_test, registration_status, team_id, hall_ticket_path FROM registrations WHERE id = $1 FOR UPDATE',
        [auth.id],
      );
      if (checkRes.rowCount === 0) throw new AppError(404, 'Registration not found.');
      const regRow = checkRes.rows[0];

      if (onlyTest && !regRow.is_test) {
        throw new AppError(403, 'Only TEST registrations can be deleted via this action.');
      }

      const removed = await dashboardRepository.deleteRegistrationCascade(client, regRow.id, regRow);
      await registrationRepository.insertAuditLog(client, {
        adminId: admin.id,
        action: 'ADMIN_DELETED_REGISTRATION',
        entityType: 'registration',
        entityId: regRow.id,
        oldValue: {
          registration_number: regRow.registration_number,
          registration_status: regRow.registration_status,
          is_test: regRow.is_test,
        },
        ipAddress,
      });
      return removed;
    });

    if (deleted?.hall_ticket_path) {
      void fs.rm(deleted.hall_ticket_path, { force: true }).catch(() => {});
    }
    if (cacheService) {
      await Promise.all([
        cacheService.del(`reg:view:${auth.id}`),
        cacheService.del('admin:dashboard:summary'),
      ]);
    }
    return { deleted: deleted.registration_number };
  }

  async function cleanupUnneededRegistrations({ admin, ipAddress = null } = {}) {
    const removedList = await withTransaction(pool, async (client) => {
      const targets = await dashboardRepository.findCleanupTargets(client);
      if (targets.length === 0) return [];

      const removed =
        targets.length > 1
          ? await dashboardRepository.deleteRegistrationsBulk(client, targets)
          : [await dashboardRepository.deleteRegistrationCascade(client, targets[0].id, targets[0])].filter(Boolean);

      await registrationRepository.insertAuditLog(client, {
        adminId: admin.id,
        action: 'ADMIN_CLEANUP',
        entityType: 'registration',
        entityId: 'bulk_cleanup',
        newValue: { deleted_count: removed.length },
        ipAddress,
      });
      return removed;
    });

    for (const item of removedList) {
      if (item.hall_ticket_path) {
        void fs.rm(item.hall_ticket_path, { force: true }).catch(() => {});
      }
    }
    if (cacheService && removedList.length > 0) {
      await Promise.all([
        cacheService.del(...removedList.map((item) => `reg:view:${item.id}`)),
        cacheService.del('admin:dashboard:summary'),
      ]);
    }

    return { deleted: removedList.length };
  }

  async function listAuditLogs(rawLimit = 200) {
    const limit = Math.min(500, Math.max(1, Number(rawLimit) || 200));
    return dashboardRepository.findRecentAuditLogs(pool, { limit });
  }

  return {
    getDashboard,
    listRegistrations,
    getRegistrationDetail,
    getLegacyAdminData,
    exportRegistrationsCsv,
    listEvents,
    createEvent,
    updateEvent,
    listAdmins,
    createAdmin,
    updateAdmin,
    deleteRegistration,
    cleanupUnneededRegistrations,
    listAuditLogs,
  };
}
