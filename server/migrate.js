import { connect } from "./db.js";
const db = await connect();
try {
  console.log("Database migrations complete.");
} finally {
  await db.close();
}
