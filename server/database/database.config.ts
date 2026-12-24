import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { PGliteDriver } from 'typeorm-pglite';
import { createServer } from 'node:net';
import { once } from 'node:events';

// The OS releases this loopback socket even if the terminal is killed.
async function lockLocalDatabase() {
  const lock = createServer((socket) => socket.destroy());
  lock.listen(35432, '127.0.0.1');
  try {
    await once(lock, 'listening');
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !('code' in error) ||
      error.code !== 'EADDRINUSE'
    ) {
      throw error;
    }
    throw new Error(
      'Sweety local database is busy. Stop the other server or seed process first (lock port 35432).',
    );
  }
  lock.unref();
  return lock;
}

config({
  path: [`.env.${process.env.NODE_ENV || 'development'}`, '.env'],
  quiet: true,
});

function serverConnection() {
  const env = process.env;
  if (env.POSTGRES_DB_URL) return { url: env.POSTGRES_DB_URL };
  if (env.DATABASE_URL) return { url: env.DATABASE_URL };
  if (!env.POSTGRES_HOST) return null;
  return {
    host: env.POSTGRES_HOST,
    port: Number(env.POSTGRES_PORT || 5432),
    username: env.POSTGRES_USERNAME,
    password: env.POSTGRES_PASSWORD,
    database: env.POSTGRES_DATABASE,
  };
}

const resolvePath = (pattern: string) =>
  fileURLToPath(new URL(pattern, import.meta.url)).replaceAll('\\', '/');

export async function createDataSource(runMigrations = false, inMemory = false) {
  const postgres = inMemory ? null : serverConnection();
  const lock = !postgres && !inMemory ? await lockLocalDatabase() : null;

  const source = new DataSource({
    type: 'postgres',
    ...(postgres ?? {
      driver: new PGliteDriver({
        dataDir: inMemory ? 'memory://' : '.data',
        parsers: { 1082: (value: string) => value },
      }).driver,
    }),
    entities: [resolvePath('../entities/*.entity.ts')],
    migrations: [resolvePath('./migrations/*.ts')],
    synchronize: false,
    migrationsRun: runMigrations,
    logging: process.env.DB_LOGGING === 'true',
  });

  return Object.assign(source, { releaseLock: () => lock?.close() });
}
