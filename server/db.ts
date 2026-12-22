import "dotenv/config";
import "reflect-metadata";
import { DataSource } from "typeorm";
import { PGliteDriver } from "typeorm-pglite";
import { User, Reading, Session, Assignment } from "./entities.ts";
import { Initial1797900000000 } from "./migrations/Initial1797900000000.ts";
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

export async function connect(test = false) {
  const pool = !test && process.env.DATABASE_URL;
  const lock = !pool && !test ? await lockLocalDatabase() : null;

  const source = new DataSource({
    type: "postgres",
    ...(pool
      ? { url: pool }
      : {
          driver: new PGliteDriver({
            dataDir: test ? "memory://" : ".data",
            parsers: { 1082: (value: string) => value },
          }).driver,
        }),
    entities: [User, Reading, Session, Assignment],
    synchronize: false,
    migrationsRun: true,
    migrations: [Initial1797900000000],
  });
  try {
    await source.initialize();
  } catch (error) {
    lock?.close();
    throw error;
  }
  return {
    users: source.getRepository(User),
    sessions: source.getRepository(Session),
    readings: source.getRepository(Reading),
    assignments: source.getRepository(Assignment),
    async close() {
      await source.destroy();
      lock?.close();
    },
  };
}

export type Database = Awaited<ReturnType<typeof connect>>;
