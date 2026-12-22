import { createDataSource } from "./database.config.ts";
import { User, Session, Reading, Assignment } from "../entities/index.ts";
export async function connect(test = false) {
  const source = await createDataSource(test, true);
  try {
    await source.initialize();
  } catch (error) {
    source.releaseLock();
    throw error;
  }
  return {
    users: source.getRepository(User),
    sessions: source.getRepository(Session),
    readings: source.getRepository(Reading),
    assignments: source.getRepository(Assignment),
    async close() {
      await source.destroy();
      source.releaseLock();
    },
  };
}

export type Database = Awaited<ReturnType<typeof connect>>;
