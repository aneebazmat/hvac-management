import { NextFunction, Request, Response } from 'express';
import { query } from '../../db/pool';
import { sendSuccess } from '../../utils/response';

export async function getHealth(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await query<{ ok: number }>('SELECT 1 AS ok');
    const isOk = result.recordset[0]?.ok === 1;

    sendSuccess(res, {
      status: isOk ? 'ok' : 'degraded',
      database: isOk ? 'connected' : 'unexpected_result',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
}
