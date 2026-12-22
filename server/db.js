import "dotenv/config";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";

export async function connect(test = false) {
  const pool = !test && process.env.DATABASE_URL;
  const db = pool
    ? new pg.Pool({ connectionString: pool })
    : new PGlite(test ? "memory://" : ".data");
  const schema = await readFile(
    new URL("./schema.sql", import.meta.url),
    "utf8",
  );
  if (pool) await db.query(schema);
  else await db.exec(schema);
  return {
    query: db.query.bind(db),
    close: () => (pool ? db.end() : db.close()),
  };
}
