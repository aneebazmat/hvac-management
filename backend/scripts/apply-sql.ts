import fs from 'node:fs';
import path from 'node:path';
import { closePool, getPool } from '../src/db/pool';

/**
 * Strips SQL line comments (-- ...) and block comments (/* ... *\/) while preserving string literals.
 */
export function stripSqlComments(sqlText: string): string {
  let result = '';
  let i = 0;
  let inSingleQuote = false;

  while (i < sqlText.length) {
    const ch = sqlText[i] ?? '';
    const next = sqlText[i + 1] ?? '';

    if (inSingleQuote) {
      result += ch;
      if (ch === "'" && next === "'") {
        result += next;
        i += 2;
        continue;
      }
      if (ch === "'") {
        inSingleQuote = false;
      }
      i += 1;
      continue;
    }

    if (ch === "'") {
      inSingleQuote = true;
      result += ch;
      i += 1;
      continue;
    }

    if (ch === '-' && next === '-') {
      while (i < sqlText.length && sqlText[i] !== '\n') {
        i += 1;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (i < sqlText.length && !(sqlText[i] === '*' && sqlText[i + 1] === '/')) {
        i += 1;
      }
      i += 2;
      result += ' ';
      continue;
    }

    result += ch;
    i += 1;
  }

  return result;
}

/**
 * Validates SQL content against forbidden destructive statements.
 * Refuses: DROP TABLE, ALTER TABLE, TRUNCATE, and DELETE/UPDATE without a WHERE clause.
 */
export function validateSqlSafety(sqlText: string): { safe: boolean; reason?: string } {
  const cleaned = stripSqlComments(sqlText);

  if (/\bDROP\s+TABLE\b/i.test(cleaned)) {
    return { safe: false, reason: 'Forbidden statement detected: DROP TABLE' };
  }
  if (/\bALTER\s+TABLE\b/i.test(cleaned)) {
    return { safe: false, reason: 'Forbidden statement detected: ALTER TABLE' };
  }
  if (/\bTRUNCATE\b/i.test(cleaned)) {
    return { safe: false, reason: 'Forbidden statement detected: TRUNCATE' };
  }

  const batches = splitSqlBatches(cleaned);
  for (const batch of batches) {
    const statements = batch
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    for (const stmt of statements) {
      if (/^\s*DELETE\b/i.test(stmt) && !/\bWHERE\b/i.test(stmt)) {
        return { safe: false, reason: 'Forbidden statement detected: DELETE without WHERE' };
      }
      if (/^\s*UPDATE\b/i.test(stmt) && !/\bWHERE\b/i.test(stmt)) {
        return { safe: false, reason: 'Forbidden statement detected: UPDATE without WHERE' };
      }
    }
  }

  return { safe: true };
}

/**
 * Splits a SQL Server script on standalone GO lines (case-insensitive).
 */
export function splitSqlBatches(sqlText: string): string[] {
  return sqlText
    .split(/^\s*GO\s*(?:--.*)?$/gim)
    .map((batch) => batch.trim())
    .filter((batch) => batch.length > 0);
}

/**
 * Returns true if a batch only switches databases (`USE [dbname];`),
 * which Azure SQL Database forbids (EngineEdition = 5).
 */
export function isStandaloneUseBatch(batch: string): boolean {
  const cleaned = stripSqlComments(batch).trim();
  return /^USE\s+(?:\[[^\]]+\]|[A-Za-z0-9_]+)\s*;?$/i.test(cleaned);
}

async function main(): Promise<void> {
  const targetArg = process.argv[2];
  if (!targetArg) {
    console.error('Usage: npm run db:apply -- <path-to-sql-file>');
    process.exit(1);
  }

  const resolvedPath = path.resolve(process.cwd(), targetArg);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`SQL file not found: ${resolvedPath}`);
    process.exit(1);
  }

  const rawSql = fs.readFileSync(resolvedPath, 'utf8');
  const safety = validateSqlSafety(rawSql);
  if (!safety.safe) {
    console.error(`REFUSED (${resolvedPath}): ${safety.reason}`);
    process.exit(1);
  }

  const batches = splitSqlBatches(rawSql);
  if (batches.length === 0) {
    console.log('No SQL batches to execute.');
    return;
  }

  console.log(`Applying ${batches.length} SQL batch(es) from ${resolvedPath}...`);
  const pool = await getPool();

  try {
    const editionRes = await pool
      .request()
      .query<{ EngineEdition: number }>(`SELECT CAST(SERVERPROPERTY('EngineEdition') AS INT) AS EngineEdition`);
    const isAzureSql = editionRes.recordset[0]?.EngineEdition === 5;

    for (let i = 0; i < batches.length; i += 1) {
      const batch = batches[i];
      if (!batch) continue;
      if (isAzureSql && isStandaloneUseBatch(batch)) {
        console.log(`  [Batch ${i + 1}/${batches.length}] SKIPPED standalone USE statement (Azure SQL)`);
        continue;
      }
      const result = await pool.request().batch(batch);
      const affected = result.rowsAffected.reduce((sum, count) => sum + count, 0);
      console.log(`  [Batch ${i + 1}/${batches.length}] OK (rowsAffected=${affected})`);
    }
    console.log('SQL script applied successfully.');
  } finally {
    await closePool();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Failed to apply SQL script:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
