import { query, type SqlParams, type TransactionContext } from '../db/pool';

export interface LinkedRowCheck {
  table: string;
  where: string;
}

export async function hasAnyLinkedRow(
  checks: LinkedRowCheck[],
  params: SqlParams,
  tx?: TransactionContext,
): Promise<boolean> {
  const exec = tx ? tx.query : query;
  for (const check of checks) {
    const res = await exec<{ Found: number }>(
      `SELECT TOP 1 1 AS Found FROM ${check.table} WHERE ${check.where}`,
      params,
    );
    if (res.recordset.length > 0) return true;
  }
  return false;
}
