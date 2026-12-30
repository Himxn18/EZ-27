const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const paymentRepository = {
  async findAccessAuthByPaymentOrRegIdentifier(client, identifier) {
    const cleanId = String(identifier || '').trim();
    if (!cleanId) return null;
    const isUuid = UUID_RE.test(cleanId);

    // Match registration UUID / registration_number OR payment UUID / payment_reference
    const res = await client.query(
      isUuid
        ? `
          SELECT DISTINCT r.id, r.registration_number, r.access_token_hash
          FROM registrations r
          LEFT JOIN payments p ON p.registration_id = r.id
          WHERE r.id = $1 OR r.registration_number = $2 OR p.id = $1 OR p.payment_reference = $2
          LIMIT 1;
        `
        : `
          SELECT DISTINCT r.id, r.registration_number, r.access_token_hash
          FROM registrations r
          LEFT JOIN payments p ON p.registration_id = r.id
          WHERE r.registration_number = $1 OR p.payment_reference = $1
          LIMIT 1;
        `,
      isUuid ? [cleanId, cleanId] : [cleanId],
    );
    return res.rows[0] || null;
  },

  async findRegistrationForUpdate(client, registrationUuid) {
    const res = await client.query(
      `
      SELECT r.*, e.event_name
      FROM registrations r
      JOIN events e ON e.id = r.event_id
      WHERE r.id = $1
      FOR UPDATE OF r;
      `,
      [registrationUuid],
    );
    return res.rows[0] || null;
  },

  async findLatestPaymentForUpdate(client, registrationUuid) {
    const res = await client.query(
      `
      SELECT *
      FROM payments
      WHERE registration_id = $1
      ORDER BY created_at DESC
      LIMIT 1
      FOR UPDATE;
      `,
      [registrationUuid],
    );
    return res.rows[0] || null;
  },

  async countPaymentsForRegistration(client, registrationUuid) {
    const res = await client.query(
      'SELECT COUNT(*)::int AS total FROM payments WHERE registration_id = $1',
      [registrationUuid],
    );
    return Number(res.rows[0]?.total || 0);
  },

  async activatePaymentQr(client, { paymentId, upiUri, qrGeneratedAt, expiresAt }) {
    const res = await client.query(
      `
      UPDATE payments
      SET upi_uri = $2,
          qr_generated_at = $3,
          expires_at = $4,
          updated_at = NOW()
      WHERE id = $1
      RETURNING *;
      `,
      [paymentId, upiUri, qrGeneratedAt, expiresAt],
    );
    return res.rows[0];
  },

  async expirePendingPayment(client, paymentId) {
    await client.query(
      `
      UPDATE payments
      SET payment_status = 'REJECTED',
          qr_invalidated_at = COALESCE(qr_invalidated_at, NOW()),
          rejection_reason = 'Dynamic UPI QR session expired (5-minute timeout). Generate a fresh QR to retry.',
          updated_at = NOW()
      WHERE id = $1 AND payment_status = 'PENDING';
      `,
      [paymentId],
    );
  },

  async createFreshPaymentAttempt(client, data) {
    const res = await client.query(
      `
      INSERT INTO payments (
        registration_id,
        payment_reference,
        expected_amount,
        payment_method,
        payment_status,
        upi_uri,
        qr_generated_at,
        expires_at
      )
      VALUES ($1, $2, $3, 'DYNAMIC_UPI_QR', 'PENDING', $4, $5, $6)
      RETURNING *;
      `,
      [
        data.registrationId,
        data.paymentReference,
        data.expectedAmount,
        data.upiUri,
        data.qrGeneratedAt,
        data.expiresAt,
      ],
    );
    return res.rows[0];
  },

  async findDuplicateActiveUtr(client, utr, excludePaymentId) {
    const res = await client.query(
      `
      SELECT id, registration_id, payment_reference, payment_status
      FROM payments
      WHERE upi_transaction_id = $1
        AND payment_status IN ('SUBMITTED', 'VERIFIED')
        AND id <> $2
      LIMIT 1;
      `,
      [utr, excludePaymentId],
    );
    return res.rows[0] || null;
  },

  async markPaymentSubmitted(
    client,
    { paymentId, registrationId, utr, submittedAmount, transactionDate, paymentApp = '' },
  ) {
    const payRes = await client.query(
      `
      UPDATE payments
      SET upi_transaction_id = $2,
          submitted_amount = $3,
          transaction_date = $4,
          payment_app = COALESCE(NULLIF($5, ''), payment_app),
          payment_status = 'SUBMITTED',
          qr_invalidated_at = NOW(),
          expires_at = NOW(),
          submitted_at = NOW(),
          rejection_reason = NULL,
          updated_at = NOW()
      WHERE id = $1 AND payment_status = 'PENDING'
      RETURNING *;
      `,
      [paymentId, utr, submittedAmount, transactionDate, paymentApp],
    );
    if (payRes.rowCount === 0) return null;

    await client.query(
      `
      UPDATE registrations
      SET registration_status = 'PENDING_VERIFICATION',
          payment_status = 'SUBMITTED',
          updated_at = NOW()
      WHERE id = $1;
      `,
      [registrationId],
    );

    return payRes.rows[0];
  },

  async findPaymentStatusSummary(client, identifier) {
    const cleanId = String(identifier || '').trim();
    const isUuid = UUID_RE.test(cleanId);
    const res = await client.query(
      isUuid
        ? `
          SELECT p.*, r.registration_number, r.registration_status, r.total_amount
          FROM payments p
          JOIN registrations r ON r.id = p.registration_id
          WHERE p.id = $1 OR p.payment_reference = $2 OR r.id = $1 OR r.registration_number = $2
          ORDER BY p.created_at DESC
          LIMIT 1;
        `
        : `
          SELECT p.*, r.registration_number, r.registration_status, r.total_amount
          FROM payments p
          JOIN registrations r ON r.id = p.registration_id
          WHERE p.payment_reference = $1 OR r.registration_number = $1
          ORDER BY p.created_at DESC
          LIMIT 1;
        `,
      isUuid ? [cleanId, cleanId] : [cleanId],
    );
    return res.rows[0] || null;
  },
};
