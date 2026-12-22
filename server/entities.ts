import type { Profile, ReadingRecord } from "../shared.ts";
export interface User extends Profile {
  id: number;
  email: string;
  passwordHash: string;
}
interface Session {
  tokenHash: string;
  expires: Date;
  userId: number;
  user: User;
}
interface Reading extends ReadingRecord {
  userId: number;
  user: User;
}
interface Assignment {
  doctorId: number;
  patientId: number;
  doctor: User;
  patient: User;
}
import { EntitySchema } from "typeorm";
const id = { type: Number, primary: true, generated: "increment" as const };
const text = { type: "text" as const };
const userRelation = (name: string) =>
  ({
    type: "many-to-one",
    target: "User",
    joinColumn: { name },
    nullable: false,
    onDelete: "CASCADE",
  }) as const;
export const User = new EntitySchema<User>({
  name: "User",
  tableName: "users",
  columns: {
    id,
    name: text,
    email: { ...text, unique: true },
    passwordHash: { ...text, name: "password_hash" },
    role: { ...text, default: "patient" },
  },
  checks: [{ expression: "role IN ('patient','doctor')" }],
});
export const Session = new EntitySchema<Session>({
  name: "Session",
  tableName: "sessions",
  columns: {
    tokenHash: { ...text, name: "token_hash", primary: true },
    userId: { type: Number, name: "user_id" },
    expires: {
      type: "timestamptz",
      default: () => "now() + interval '7 days'",
    },
  },
  relations: { user: userRelation("user_id") },
});
export const Reading = new EntitySchema<Reading>({
  name: "Reading",
  tableName: "readings",
  columns: {
    id,
    userId: { type: Number, name: "user_id" },
    day: { type: "date" },
    slot: { type: "smallint" },
    value: { type: "integer" },
  },
  relations: { user: userRelation("user_id") },
  uniques: [{ columns: ["userId", "day", "slot"] }],
  checks: [
    { expression: "slot BETWEEN 0 AND 3" },
    { expression: "value BETWEEN 40 AND 600" },
  ],
});
export const Assignment = new EntitySchema<Assignment>({
  name: "Assignment",
  tableName: "assignments",
  columns: {
    doctorId: { name: "doctor_id", type: Number, primary: true },
    patientId: { name: "patient_id", type: Number, primary: true },
  },
  relations: {
    doctor: userRelation("doctor_id"),
    patient: userRelation("patient_id"),
  },
});
