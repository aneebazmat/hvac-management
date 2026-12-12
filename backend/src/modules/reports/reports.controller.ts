import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import * as service from './reports.service';
import type { DashboardQuery, ReportFilterQuery, ReportKey } from './reports.schema';

export async function getDashboardHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.getDashboardSummary(
      req.query as unknown as DashboardQuery,
      req.user?.role ?? null,
      req.user?.employeeId ?? null,
    );
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function listReportsCatalogHandler(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, service.listAvailableReports(req.user?.role ?? null));
  } catch (err) {
    next(err);
  }
}

export async function getNamedReportHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const key = req.params.key as ReportKey;
    const filters = req.query as unknown as ReportFilterQuery;
    const report = await service.generateReport(key, filters, req.user?.role ?? null);

    if (filters.format === 'csv') {
      const csv = service.formatReportCsv(report);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${key}-report.csv"`);
      res.status(200).send(csv);
      return;
    }

    sendSuccess(res, report);
  } catch (err) {
    next(err);
  }
}
