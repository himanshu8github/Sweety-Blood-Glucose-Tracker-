import { connect } from "./db.js";
import bcrypt from "bcryptjs";
import { today } from "../shared.js";
const db = await connect();
try {
  const { rows } = await db.query(
    "INSERT INTO users(name,email,password_hash) VALUES('Himanshu Choudhary','demo@example.com',$1) ON CONFLICT DO NOTHING RETURNING id",
    [await bcrypt.hash("Sweety@123", 12)],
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
  }
  const patient = (
    await db.query(
      "SELECT * FROM users WHERE email='demo@example.com' AND role='patient'",
    )
  ).rows[0];
  if (!patient) throw Error("Demo account conflict");
  if (await bcrypt.compare("SweetyDemo123", patient.password_hash)) {
    await db.query("UPDATE users SET password_hash=$1 WHERE id=$2", [
      await bcrypt.hash("Sweety@123", 12),
      patient.id,
    ]);
  } else if (!(await bcrypt.compare("Sweety@123", patient.password_hash)))
    throw Error("Demo account conflict");
  await db.query(
    "INSERT INTO users(name,email,password_hash,role) VALUES('Dr. Meera Shah','doctor@example.com',$1,'doctor') ON CONFLICT DO NOTHING",
    [await bcrypt.hash("Doctor@123", 12)],
  );
  const doctor = (
    await db.query(
      "SELECT * FROM users WHERE email='doctor@example.com' AND role='doctor'",
    )
  ).rows[0];
  if (!doctor || !(await bcrypt.compare("Doctor@123", doctor.password_hash)))
    throw Error("Doctor account conflict");
  await db.query(
    "INSERT INTO assignments VALUES($1,$2) ON CONFLICT DO NOTHING",
    [doctor.id, patient.id],
  );
  console.log("Demo patient and doctor ready");
} finally {
  await db.close();
}
