import sql from 'mssql';
import { env } from '../config/env';
import { logger } from '../config/logger';

export type SqlParams = Record<string, unknown>;

let poolPromise: Promise<sql.ConnectionPool> | null = null;

export interface DbConfigOverrides {
  server: string;
  port: number;
  instance: string;
  database: string;
  user: string;
  password: string;
  encrypt: boolean;
  trustServerCertificate: boolean;
  connectionTimeoutMs: number;
  requestTimeoutMs: number;
}

export function buildSqlConfig(overrides?: Partial<DbConfigOverrides>): sql.config {
  const rawInput = (overrides?.server ?? env.DB_SERVER).trim();
  const withoutTcpPrefix = rawInput.replace(/^tcp:/i, '').trim();

  // Support both "host,1433" (Azure copy-paste style) and "host\SQLEXPRESS"
  const commaIndex = withoutTcpPrefix.indexOf(',');
  const hostAndInstance =
    commaIndex >= 0 ? withoutTcpPrefix.slice(0, commaIndex).trim() : withoutTcpPrefix;
  const parsedPortRaw = commaIndex >= 0 ? withoutTcpPrefix.slice(commaIndex + 1).trim() : '';
  const parsedPort = parsedPortRaw ? Number(parsedPortRaw) : NaN;
  const resolvedPort =
    Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535
      ? parsedPort
      : (overrides?.port ?? env.DB_PORT);

  const slashIndex = hostAndInstance.indexOf('\\');
  const serverHost = slashIndex >= 0 ? hostAndInstance.slice(0, slashIndex) : hostAndInstance;
  const parsedInstance = slashIndex >= 0 ? hostAndInstance.slice(slashIndex + 1).trim() : '';
  const isAzureSql = serverHost.toLowerCase().endsWith('.database.windows.net');
  const instanceName = isAzureSql
    ? ''
    : (overrides?.instance ?? env.DB_INSTANCE).trim() || parsedInstance;

  const encrypt = isAzureSql ? true : (overrides?.encrypt ?? env.DB_ENCRYPT);
  const trustServerCertificate =
    overrides?.trustServerCertificate ?? env.DB_TRUST_SERVER_CERT;

  const options: sql.IOptions = {
    encrypt,
    trustServerCertificate,
    enableArithAbort: true,
  };

  if (instanceName.length > 0) {
    options.instanceName = instanceName;
  }

  return {
    server: serverHost,
    port: instanceName.length > 0 ? undefined : resolvedPort,
    database: overrides?.database ?? env.DB_NAME,
    user: overrides?.user ?? env.DB_USER,
    password: overrides?.password ?? env.DB_PASSWORD,
    connectionTimeout: overrides?.connectionTimeoutMs ?? env.DB_CONNECT_TIMEOUT_MS,
    requestTimeout: overrides?.requestTimeoutMs ?? env.DB_REQUEST_TIMEOUT_MS,
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000,
    },
    options,
  };
}

export async function getPool(): Promise<sql.ConnectionPool> {
  if (!poolPromise) {
    const pool = new sql.ConnectionPool(buildSqlConfig());
    pool.on('error', (err) => {
      logger.error({ err }, 'SQL Server pool error');
    });
    poolPromise = pool.connect().catch((err) => {
      poolPromise = null;
      throw err;
    });
  }
  return poolPromise;
}

export async function closePool(): Promise<void> {
  if (!poolPromise) return;
  try {
    const pool = await poolPromise;
    await pool.close();
  } finally {
    poolPromise = null;
  }
}

function bindParams(request: sql.Request, params?: SqlParams): sql.Request {
  if (!params) return request;
  for (const [key, value] of Object.entries(params)) {
    if (Buffer.isBuffer(value)) {
      request.input(key, sql.VarBinary(sql.MAX), value);
    } else {
      request.input(key, value === undefined ? null : value);
    }
  }
  return request;
}

export interface TransactionContext {
  query: <T = Record<string, unknown>>(sqlText: string, params?: SqlParams) => Promise<sql.IResult<T>>;
  executeProc: <T = Record<string, unknown>>(
    procName: string,
    params?: SqlParams,
  ) => Promise<sql.IProcedureResult<T>>;
}

export async function query<T = Record<string, unknown>>(
  sqlText: string,
  params?: SqlParams,
): Promise<sql.IResult<T>> {
  const pool = await getPool();
  const request = bindParams(pool.request(), params);
  return request.query<T>(sqlText);
}

export async function executeProc<T = Record<string, unknown>>(
  procName: string,
  params?: SqlParams,
): Promise<sql.IProcedureResult<T>> {
  const pool = await getPool();
  const request = bindParams(pool.request(), params);
  return request.execute<T>(procName);
}

export async function withTransaction<T>(
  fn: (tx: TransactionContext) => Promise<T>,
): Promise<T> {
  const pool = await getPool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin();

  const txContext: TransactionContext = {
    query: async <R = Record<string, unknown>>(sqlText: string, params?: SqlParams) => {
      const request = bindParams(new sql.Request(transaction), params);
      return request.query<R>(sqlText);
    },
    executeProc: async <R = Record<string, unknown>>(procName: string, params?: SqlParams) => {
      const request = bindParams(new sql.Request(transaction), params);
      return request.execute<R>(procName);
    },
  };

  try {
    const result = await fn(txContext);
    await transaction.commit();
    return result;
  } catch (err) {
    try {
      await transaction.rollback();
    } catch (rollbackErr) {
      logger.warn({ err: rollbackErr }, 'Transaction rollback failed or already aborted');
    }
    throw err;
  }
}

export { sql };
