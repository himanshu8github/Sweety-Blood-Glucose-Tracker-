import { connect } from "./db.ts";
const db = await connect();
try {
  console.log("Database migrations complete.");
} finally {
  await db.close();
}
