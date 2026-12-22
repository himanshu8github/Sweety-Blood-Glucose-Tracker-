import type { Role } from '../shared.ts';
import { connect } from './database/connection.ts';
import bcrypt from 'bcryptjs';
import { today } from '../shared.ts';

const db = await connect();

async function demoUser(
  name: string,
  email: string,
  password: string,
  role: Role,
) {
  const user = await db.users.findOneBy({ email });
  if (!user) {
    const result = await db.users.insert({
      name,
      email,
      role,
      passwordHash: await bcrypt.hash(password, 12),
    });
    return { id: String(result.identifiers[0].id), created: true };
  }
  if (user.role !== role) throw Error('Demo account conflict');
  if (
    role === 'patient' &&
    (await bcrypt.compare('SweetyDemo123', user.passwordHash))
  ) {
    await db.users.update(user.id, {
      passwordHash: await bcrypt.hash(password, 12),
    });
  } else if (!(await bcrypt.compare(password, user.passwordHash))) {
    throw Error('Demo account conflict');
  }
  return { id: String(user.id), created: false };
}

try {
  const patient = await demoUser(
    'Himanshu Choudhary',
    'demo@example.com',
    'Sweety@123',
    'patient',
  );

  if (patient.created) {
    const samples = [];
    const end = Date.parse(today());
    for (let i = 0; i < 62; i++) {
      const day = new Date(end - i * 86400000).toISOString().slice(0, 10);
      for (let slot = 0; slot < (i ? 4 : 3); slot++) {
        const value =
          [94, 128, 139, 118][slot] +
          Math.round(12 * Math.sin(i * 1.7 + slot) + 7 * Math.cos(i * 0.5));
        samples.push({ userId: patient.id, day, slot, value });
      }
    }
    await db.readings.insert(samples);
  }

  const doctor = await demoUser(
    'Dr. Meera Shah',
    'doctor@example.com',
    'Doctor@123',
    'doctor',
  );

  await db.assignments
    .createQueryBuilder()
    .insert()
    .values({ doctorId: doctor.id, patientId: patient.id })
    .orIgnore()
    .execute();

  console.log('Demo patient and doctor ready');
} finally {
  await db.close();
}
