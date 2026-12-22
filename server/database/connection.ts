import { createDataSource } from './database.config.ts';
import {
  UserEntity,
  SessionEntity,
  ReadingEntity,
  AssignmentEntity,
} from '../entities/index.ts';

export async function connect() {
  const source = await createDataSource(true);
  try {
    await source.initialize();
  } catch (error) {
    source.releaseLock();
    throw error;
  }

  return {
    source,
    users: source.getRepository(UserEntity),
    sessions: source.getRepository(SessionEntity),
    readings: source.getRepository(ReadingEntity),
    assignments: source.getRepository(AssignmentEntity),
    async close() {
      await source.destroy();
      source.releaseLock();
    },
  };
}

export type Database = Awaited<ReturnType<typeof connect>>;
