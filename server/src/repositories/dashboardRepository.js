const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function mapPaymentFilterStatus(raw) {
  const s = String(raw || '').toUpperCase();
  if (s === 'REVIEW') return 'SUBMITTED';
  if (s === 'PAID') return 'VERIFIED';
  if (s === 'FAILED') return 'REJECTED';
  return s;
}

function buildRegistrationFilterSql(filters) {
  const conditions = [];
  const params = [];

  if (filters.scope === 'live') {
    conditions.push('r.is_test = FALSE');
  } else if (filters.scope === 'test') {
    conditions.push('r.is_test = TRUE');
  }

  if (filters.eventId) {
    params.push(Number(filters.eventId));
    conditions.push(`r.event_id = $${params.length}`);
  } else if (filters.eventCode) {
    params.push(filters.eventCode.toUpperCase());
    conditions.push(`UPPER(e.event_code) = $${params.length}`);
  }

  if (filters.registrationStatus) {
    params.push(filters.registrationStatus);
    conditions.push(`r.registration_status = $${params.length}`);
  }

  if (filters.paymentStatus) {
    params.push(mapPaymentFilterStatus(filters.paymentStatus));
    conditions.push(`COALESCE(p.payment_status, r.payment_status) = $${params.length}`);
  }

  if (filters.dateFrom) {
    params.push(filters.dateFrom);
    conditions.push(`(r.registered_at AT TIME ZONE 'Asia/Kolkata')::date >= $${params.length}::date`);
  }
  if (filters.dateTo) {
    params.push(filters.dateTo);
    conditions.push(`(r.registered_at AT TIME ZONE 'Asia/Kolkata')::date <= $${params.length}::date`);
  }

  if (filters.search) {
    params.push(`%${filters.search.toLowerCase()}%`);
    const idx = params.length;
    conditions.push(`(
      LOWER(r.registration_number) LIKE $${idx}
      OR LOWER(COALESCE(r.hall_ticket_number, '')) LIKE $${idx}
      OR LOWER(u.full_name) LIKE $${idx}
      OR LOWER(u.email) LIKE $${idx}
      OR LOWER(u.phone_number) LIKE $${idx}
      OR LOWER(u.college_name) LIKE $${idx}
      OR LOWER(COALESCE(p.payment_reference, '')) LIKE $${idx}
      OR LOWER(COALESCE(p.upi_transaction_id, '')) LIKE $${idx}
      OR LOWER(COALESCE(e.event_code, '')) LIKE $${idx}
      OR LOWER(e.event_name) LIKE $${idx}
    )`);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { whereSql, params };
}

const REGISTRATION_BASE_JOINS = `
  FROM registrations r
  JOIN users u ON u.id = r.user_id
  JOIN events e ON e.id = r.event_id
  LEFT JOIN teams t ON t.id = r.team_id
  LEFT JOIN LATERAL (
    SELECT *
    FROM payments pay
    WHERE pay.registration_id = r.id
    ORDER BY pay.created_at DESC
    LIMIT 1
  ) p ON TRUE
  LEFT JOIN LATERAL (
    SELECT
      COUNT(*)::int AS team_member_count,
      COALESCE(STRING_AGG(tm.member_name, ', ' ORDER BY CASE WHEN tm.member_role = 'LEADER' THEN 0 ELSE 1 END, tm.created_at ASC) FILTER (WHERE tm.member_role <> 'LEADER'), '') AS extra_members
    FROM team_members tm
    WHERE tm.team_id = r.team_id
  ) tm_agg ON r.team_id IS NOT NULL
`;

export const dashboardRepository = {
  async getDashboardMetrics(client) {
    const kpiRes = await client.query(`
      SELECT
        COUNT(*) FILTER (WHERE is_test = FALSE)::int AS total_live_registrations,
        COUNT(*) FILTER (WHERE is_test = TRUE)::int AS test_registrations,
        COUNT(*)::int AS total_registrations,
        COUNT(*) FILTER (WHERE is_test = FALSE AND registration_status = 'CONFIRMED')::int AS confirmed_registrations,
        COUNT(*) FILTER (WHERE is_test = FALSE AND registration_status = 'PENDING_PAYMENT')::int AS pending_payments,
        COUNT(*) FILTER (WHERE is_test = FALSE AND registration_status = 'PENDING_VERIFICATION')::int AS pending_verification,
        COUNT(*) FILTER (WHERE is_test = FALSE AND payment_status = 'VERIFIED')::int AS verified_payments,
        COUNT(*) FILTER (WHERE is_test = FALSE AND payment_status = 'REJECTED')::int AS rejected_payments,
        COUNT(*) FILTER (WHERE is_test = FALSE AND payment_status = 'REFUNDED')::int AS refunded_payments,
        COUNT(*) FILTER (WHERE is_test = FALSE AND hall_ticket_number IS NOT NULL)::int AS hall_tickets_issued,
        COALESCE(SUM(total_amount) FILTER (WHERE is_test = FALSE AND registration_status NOT IN ('CANCELLED', 'REJECTED')), 0)::numeric(12,2) AS total_expected_collection,
        COALESCE(SUM(total_amount) FILTER (WHERE is_test = FALSE AND registration_status = 'CONFIRMED'), 0)::numeric(12,2) AS total_verified_collection
      FROM registrations;
    `);

    const eventStatsRes = await client.query(`
      SELECT
        e.id AS event_id,
        e.event_code,
        e.event_name,
        e.event_category,
        e.registration_fee,
        e.group_fee,
        e.per_member,
        e.min_team_size,
        e.maximum_team_size,
        e.registration_status,
        COUNT(r.id) FILTER (WHERE r.is_test = FALSE)::int AS total_registrations,
        COUNT(r.id) FILTER (WHERE r.is_test = FALSE AND r.registration_status = 'CONFIRMED')::int AS confirmed_registrations,
        COUNT(r.id) FILTER (WHERE r.is_test = FALSE AND r.registration_status = 'PENDING_VERIFICATION')::int AS pending_verification,
        COUNT(r.id) FILTER (WHERE r.is_test = FALSE AND r.registration_status = 'PENDING_PAYMENT')::int AS pending_payment,
        COALESCE(SUM(r.total_amount) FILTER (WHERE r.is_test = FALSE AND r.registration_status = 'CONFIRMED'), 0)::numeric(12,2) AS verified_collection
      FROM events e
      LEFT JOIN registrations r ON r.event_id = e.id
      GROUP BY e.id
      ORDER BY e.id ASC;
    `);

    return {
      summary: kpiRes.rows[0],
      eventStats: eventStatsRes.rows,
    };
  },

  async findFilteredRegistrations(client, filters, { paginate = true } = {}) {
    const { whereSql, params } = buildRegistrationFilterSql(filters);

    let total = null;
    if (paginate) {
      const countRes = await client.query(
        `
        SELECT COUNT(*)::int AS total
        FROM registrations r
        JOIN users u ON u.id = r.user_id
        JOIN events e ON e.id = r.event_id
        LEFT JOIN LATERAL (
          SELECT pay.payment_status, pay.payment_reference, pay.upi_transaction_id
          FROM payments pay
          WHERE pay.registration_id = r.id
          ORDER BY pay.created_at DESC
          LIMIT 1
        ) p ON TRUE
        ${whereSql};
        `,
        params,
      );
      total = Number(countRes.rows[0]?.total || 0);
    }

    const queryParams = [...params];
    let limitClause = '';
    if (paginate) {
      queryParams.push(filters.limit, filters.offset);
      limitClause = `LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}`;
    }

    const rowsRes = await client.query(
      `
      SELECT
        r.id AS registration_uuid,
        r.registration_number,
        r.user_id,
        r.event_id,
        r.team_id,
        r.registration_status,
        r.payment_status,
        r.total_amount,
        r.registered_at,
        r.verified_at AS reg_verified_at,
        r.hall_ticket_number,
        r.hall_ticket_path,
        r.is_test,
        u.full_name,
        u.email,
        u.phone_number,
        u.college_name,
        u.course,
        u.state,
        u.city,
        e.event_code,
        e.event_name,
        e.event_category,
        e.registration_fee,
        e.group_fee,
        e.per_member,
        e.registration_type,
        t.team_name,
        COALESCE(tm_agg.team_member_count, 1)::int AS team_size,
        COALESCE(tm_agg.extra_members, '') AS extra_members,
        p.id AS payment_id,
        p.payment_reference,
        p.upi_transaction_id,
        p.expected_amount,
        p.submitted_amount,
        p.payment_method,
        p.payment_app,
        p.payment_status AS latest_payment_status,
        p.upi_uri,
        p.qr_invalidated_at,
        p.transaction_date,
        p.submitted_at AS payment_submitted_at,
        p.verified_at AS payment_verified_at,
        p.rejection_reason,
        p.created_at AS payment_created_at
      ${REGISTRATION_BASE_JOINS}
      ${whereSql}
      ORDER BY r.registered_at DESC
      ${limitClause};
      `,
      queryParams,
    );

    return { rows: rowsRes.rows, total: total ?? rowsRes.rowCount };
  },

  async findRecentAuditLogs(client, { registrationUuid = null, limit = 300 } = {}) {
    const res = await client.query(
      `
      SELECT
        a.id,
        a.admin_id,
        adm.email AS admin_email,
        adm.username AS admin_username,
        r.registration_number AS reg_id,
        a.action,
        a.entity_type,
        a.entity_id,
        a.old_value,
        a.new_value,
        a.ip_address,
        a.created_at AS at
      FROM audit_logs a
      LEFT JOIN admins adm ON adm.id = a.admin_id
      LEFT JOIN registrations r ON r.id = a.registration_id
      ${registrationUuid ? 'WHERE a.registration_id = $1' : ''}
      ORDER BY a.created_at DESC
      LIMIT ${registrationUuid ? '$2' : '$1'};
      `,
      registrationUuid ? [registrationUuid, limit] : [limit],
    );
    return res.rows;
  },

  async findAllEvents(client) {
    const res = await client.query('SELECT * FROM events ORDER BY id ASC');
    return res.rows;
  },

  async createEvent(client, input) {
    const maxIdRes = await client.query('SELECT COALESCE(MAX(id), 30)::int AS max_id FROM events');
    const nextId = Number(maxIdRes.rows[0].max_id) + 1;

    const res = await client.query(
      `
      INSERT INTO events (
        id, event_code, event_name, event_description, event_category,
        registration_fee, group_fee, per_member, registration_type,
        min_team_size, maximum_team_size, registration_status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *;
      `,
      [
        nextId,
        input.event_code,
        input.event_name,
        input.event_description,
        input.event_category,
        input.registration_fee,
        input.group_fee,
        input.per_member,
        input.registration_type,
        input.min_team_size,
        input.maximum_team_size,
        input.registration_status,
      ],
    );
    return res.rows[0];
  },

  async updateEvent(client, eventId, updates) {
    const res = await client.query(
      `
      UPDATE events
      SET registration_fee = $2,
          group_fee = $3,
          per_member = $4,
          min_team_size = $5,
          maximum_team_size = $6,
          registration_type = $7,
          registration_status = $8,
          event_description = COALESCE($9, event_description),
          updated_at = NOW()
      WHERE id = $1
      RETURNING *;
      `,
      [
        eventId,
        updates.registration_fee,
        updates.group_fee,
        updates.per_member,
        updates.min_team_size,
        updates.maximum_team_size,
        updates.registration_type,
        updates.registration_status,
        updates.event_description ?? null,
      ],
    );
    return res.rows[0] || null;
  },

  async listAdmins(client) {
    const res = await client.query(
      `
      SELECT id, name, username, email, role, is_active, created_at, updated_at
      FROM admins
      ORDER BY created_at ASC;
      `,
    );
    return res.rows;
  },

  async createAdmin(client, { name, username, email, passwordHash, role }) {
    const res = await client.query(
      `
      INSERT INTO admins (name, username, email, password_hash, role, is_active)
      VALUES ($1, $2, LOWER($3), $4, $5, TRUE)
      RETURNING id, name, username, email, role, is_active, created_at, updated_at;
      `,
      [name, username || null, email, passwordHash, role],
    );
    return res.rows[0];
  },

  async findAdminForUpdate(client, adminId) {
    if (!UUID_RE.test(String(adminId || ''))) return null;
    const res = await client.query('SELECT * FROM admins WHERE id = $1 FOR UPDATE', [adminId]);
    return res.rows[0] || null;
  },

  async countOtherActiveSuperAdmins(client, excludeAdminId) {
    const res = await client.query(
      `
      SELECT COUNT(*)::int AS total
      FROM admins
      WHERE role = 'SUPER_ADMIN' AND is_active = TRUE AND id <> $1;
      `,
      [excludeAdminId],
    );
    return Number(res.rows[0]?.total || 0);
  },

  async updateAdmin(client, adminId, { name, role, isActive, passwordHash }) {
    const res = await client.query(
      `
      UPDATE admins
      SET name = COALESCE($2, name),
          role = COALESCE($3, role),
          is_active = COALESCE($4, is_active),
          password_hash = COALESCE($5, password_hash),
          updated_at = NOW()
      WHERE id = $1
      RETURNING id, name, username, email, role, is_active, created_at, updated_at;
      `,
      [adminId, name ?? null, role ?? null, isActive ?? null, passwordHash ?? null],
    );
    return res.rows[0] || null;
  },

  async deleteRegistrationCascade(client, regUuid, preloadedTarget = null) {
    let target = preloadedTarget;
    if (!target || !('team_id' in target)) {
      const existing = await client.query(
        'SELECT id, registration_number, team_id, hall_ticket_path FROM registrations WHERE id = $1 FOR UPDATE',
        [regUuid],
      );
      if (existing.rowCount === 0) return null;
      target = existing.rows[0];
    }

    await client.query('DELETE FROM audit_logs WHERE registration_id = $1', [regUuid]);
    await client.query('DELETE FROM payments WHERE registration_id = $1', [regUuid]);
    await client.query('DELETE FROM registrations WHERE id = $1', [regUuid]);

    if (target.team_id) {
      const sharedTeam = await client.query(
        'SELECT 1 FROM registrations WHERE team_id = $1 LIMIT 1',
        [target.team_id],
      );
      if (sharedTeam.rowCount === 0) {
        await client.query('DELETE FROM teams WHERE id = $1', [target.team_id]);
      }
    }

    return target;
  },

  async findCleanupTargets(client) {
    const res = await client.query(`
      SELECT id, registration_number, team_id, hall_ticket_path
      FROM registrations
      WHERE is_test = TRUE
         OR registration_status IN ('CANCELLED', 'REJECTED')
         OR (registration_status = 'PENDING_PAYMENT' AND payment_status = 'REJECTED');
    `);
    return res.rows;
  },

  async deleteRegistrationsBulk(client, targets) {
    if (!targets.length) return [];
    const regIds = targets.map((t) => t.id);
    const teamIds = Array.from(new Set(targets.map((t) => t.team_id).filter(Boolean)));

    await client.query('DELETE FROM audit_logs WHERE registration_id = ANY($1::uuid[])', [regIds]);
    await client.query('DELETE FROM payments WHERE registration_id = ANY($1::uuid[])', [regIds]);
    await client.query('DELETE FROM registrations WHERE id = ANY($1::uuid[])', [regIds]);

    if (teamIds.length > 0) {
      await client.query(
        `
        DELETE FROM teams t
        WHERE t.id = ANY($1::uuid[])
          AND NOT EXISTS (SELECT 1 FROM registrations r WHERE r.team_id = t.id);
        `,
        [teamIds],
      );
    }

    return targets;
  },
};
