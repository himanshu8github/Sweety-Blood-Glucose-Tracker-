import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import "reflect-metadata";
import { DataSource } from "typeorm";
import { PGliteDriver } from "typeorm-pglite";
import { createServer } from "node:net";
import { once } from "node:events";

// The OS releases this loopback socket even if the terminal is killed.
async function lockLocalDatabase() {
  const lock = createServer((socket) => socket.destroy());
  lock.listen(35432, "127.0.0.1");
  try {
    await once(lock, "listening");
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !("code" in error) ||
      error.code !== "EADDRINUSE"
    )
      throw error;
    throw new Error(
      "Sweety database busy. Stop the other server or seed process first (local lock port 35432).",
    );
  }
  lock.unref();
  return lock;
}

config({
  path: [".env." + (process.env.NODE_ENV || "development"), ".env"],
  quiet: true,
});

function serverConnection() {
  const env = process.env;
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
const path = (pattern: string) =>
  fileURLToPath(new URL(pattern, import.meta.url)).replaceAll("\\", "/");

export async function createDataSource(test = false, runMigrations = false) {
  const postgres = test ? null : serverConnection();
  const lock = !test && !postgres ? await lockLocalDatabase() : null;
  const source = new DataSource({
    type: "postgres",
    ...(postgres ?? {
      driver: new PGliteDriver({
        dataDir: test ? "memory://" : ".data",
        parsers: { 1082: (value: string) => value },
      }).driver,
    }),
    entities: [path("../entities/*.entity.ts")],
    migrations: [path("../migrations/*.ts")],
    synchronize: false,
    migrationsRun: runMigrations,
    logging: process.env.DB_LOGGING === "true",
  });
  return Object.assign(source, { releaseLock: () => lock?.close() });
}
