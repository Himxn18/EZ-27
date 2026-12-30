import { Router } from 'express';
import { AppError, asyncHandler } from '../utils/errors.js';

export function createAdminDashboardRouter({ dashboardService, authMiddleware }) {
  const router = Router();
  const { requireAdmin, requirePermission } = authMiddleware;

  router.get(
    '/dashboard',
    requireAdmin,
    requirePermission('view_dashboard'),
    asyncHandler(async (_req, res) => {
      const cacheMeta = { hit: false };
      const data = await dashboardService.getDashboard({ cacheMeta });
      res.setHeader('X-Cache', cacheMeta.hit ? 'HIT' : 'MISS');
      res.status(200).json(data);
    }),
  );

  // Compatibility aggregate snapshot endpoint
  router.get(
    '/data',
    requireAdmin,
    requirePermission('view_dashboard'),
    asyncHandler(async (req, res) => {
      res.status(200).json(await dashboardService.getLegacyAdminData(req.admin));
    }),
  );

  router.get(
    '/registrations',
    requireAdmin,
    requirePermission('view_dashboard'),
    asyncHandler(async (req, res) => {
      res.status(200).json(await dashboardService.listRegistrations(req.query));
    }),
  );

  // Export routes MUST stay ahead of /registrations/:id
  const handleCsvExport = asyncHandler(async (req, res) => {
    const csv = await dashboardService.exportRegistrationsCsv(req.query, {
      admin: req.admin,
      ipAddress: req.ip,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="esplendidez27-registrations.csv"');
    res.status(200).send(csv);
  });

  router.get('/registrations/export', requireAdmin, requirePermission('export_csv'), handleCsvExport);
  router.get('/csv', requireAdmin, requirePermission('export_csv'), handleCsvExport);

  router.get(
    '/registrations/:id',
    requireAdmin,
    requirePermission('view_dashboard'),
    asyncHandler(async (req, res) => {
      res.status(200).json(await dashboardService.getRegistrationDetail(req.params.id));
    }),
  );

  router.delete(
    '/registrations/:id',
    requireAdmin,
    requirePermission('delete_registrations'),
    asyncHandler(async (req, res) => {
      const result = await dashboardService.deleteRegistration(req.params.id, {
        admin: req.admin,
        ipAddress: req.ip,
      });
      res.status(200).json(result);
    }),
  );

  router.post(
    '/delete',
    requireAdmin,
    requirePermission('delete_registrations'),
    asyncHandler(async (req, res) => {
      const regId = String(req.body?.regId || req.body?.registration_id || '').trim();
      if (!regId) throw new AppError(400, 'regId is required.');
      res.status(200).json(
        await dashboardService.deleteRegistration(regId, {
          admin: req.admin,
          ipAddress: req.ip,
        }),
      );
    }),
  );

  router.post(
    '/delete-test',
    requireAdmin,
    requirePermission('manage_registrations'),
    asyncHandler(async (req, res) => {
      const regId = String(req.body?.regId || req.body?.registration_id || '').trim();
      if (!regId) throw new AppError(400, 'regId is required.');
      res.status(200).json(
        await dashboardService.deleteRegistration(regId, {
          admin: req.admin,
          onlyTest: true,
          ipAddress: req.ip,
        }),
      );
    }),
  );

  router.post(
    '/cleanup',
    requireAdmin,
    requirePermission('delete_registrations'),
    asyncHandler(async (req, res) => {
      res.status(200).json(
        await dashboardService.cleanupUnneededRegistrations({
          admin: req.admin,
          ipAddress: req.ip,
        }),
      );
    }),
  );

  router.get(
    '/events',
    requireAdmin,
    requirePermission('view_dashboard'),
    asyncHandler(async (_req, res) => {
      res.status(200).json(await dashboardService.listEvents());
    }),
  );

  router.post(
    '/events',
    requireAdmin,
    requirePermission('manage_events'),
    asyncHandler(async (req, res) => {
      const created = await dashboardService.createEvent(req.body, {
        admin: req.admin,
        ipAddress: req.ip,
      });
      res.status(201).json(created);
    }),
  );

  router.patch(
    '/events/:id',
    requireAdmin,
    requirePermission('manage_events'),
    asyncHandler(async (req, res) => {
      const updated = await dashboardService.updateEvent(req.params.id, req.body, {
        admin: req.admin,
        ipAddress: req.ip,
      });
      res.status(200).json(updated);
    }),
  );

  router.post(
    '/event',
    requireAdmin,
    requirePermission('manage_events'),
    asyncHandler(async (req, res) => {
      const updated = await dashboardService.updateEvent(req.body?.id, req.body, {
        admin: req.admin,
        ipAddress: req.ip,
      });
      res.status(200).json(updated);
    }),
  );

  router.get(
    '/admins',
    requireAdmin,
    requirePermission('manage_admins'),
    asyncHandler(async (_req, res) => {
      res.status(200).json(await dashboardService.listAdmins());
    }),
  );

  router.post(
    '/admins',
    requireAdmin,
    requirePermission('manage_admins'),
    asyncHandler(async (req, res) => {
      const created = await dashboardService.createAdmin(req.body, {
        admin: req.admin,
        ipAddress: req.ip,
      });
      res.status(201).json(created);
    }),
  );

  router.patch(
    '/admins/:id',
    requireAdmin,
    requirePermission('manage_admins'),
    asyncHandler(async (req, res) => {
      const updated = await dashboardService.updateAdmin(req.params.id, req.body, {
        admin: req.admin,
        ipAddress: req.ip,
      });
      res.status(200).json(updated);
    }),
  );

  router.get(
    '/audit-logs',
    requireAdmin,
    requirePermission('view_dashboard'),
    asyncHandler(async (req, res) => {
      res.status(200).json(await dashboardService.listAuditLogs(req.query.limit));
    }),
  );

  return router;
}
