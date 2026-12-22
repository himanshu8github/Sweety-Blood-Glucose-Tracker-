import { connect } from "./db.js";
import bcrypt from "bcryptjs";
import { today } from "../shared.js";
const db = await connect();
try {
  const { rows } = await db.query(
    "INSERT INTO users(name,email,password_hash) VALUES('Himanshu Choudhary','demo@example.com',$1) ON CONFLICT DO NOTHING RETURNING id",
    [await bcrypt.hash("SweetyDemo123", 12)],
  );
  if (rows.length) {
    for (let i = 0; i < 62; i++) {
      for (let slot = 0; slot < (i ? 4 : 3); slot++) {
        await db.query(
          "INSERT INTO readings(user_id,day,slot,value) VALUES($1,$2::date-$3::int,$4,$5)",
          [
            rows[0].id,
            today(),
            i,
            slot,
            [94, 128, 139, 118][slot] +
              Math.round(12 * Math.sin(i * 1.7 + slot) + 7 * Math.cos(i * 0.5)),
          ],
        );
      }
    }
    console.log("Demo created");
  } else console.log("Demo email already exists. No changes made.");
} finally {
  await db.close();
}
