import { createDataSource } from './database.config.ts';

// The TypeORM CLI controls migration execution.
export default await createDataSource(false);
