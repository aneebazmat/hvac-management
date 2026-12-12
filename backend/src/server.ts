import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { closePool, getPool } from './db/pool';

async function start(): Promise<void> {
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'HVAC Management API listening');
  });

  getPool()
    .then(() => {
      logger.info('Connected to SQL Server database');
    })
    .catch((err) => {
      logger.warn(
        { err },
        'Initial SQL Server connection failed; requests will retry on demand',
      );
    });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'Shutting down server');
    server.close(async () => {
      await closePool();
      logger.info('Shutdown complete');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void start();
