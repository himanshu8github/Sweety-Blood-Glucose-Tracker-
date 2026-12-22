import {
  BaseEntity,
  Entity,
  PrimaryColumn,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { User } from "./user.entity.ts";

@Entity("assignments")
export class Assignment extends BaseEntity {
  @PrimaryColumn("integer", { name: "doctor_id" }) doctorId!: number;
  @ManyToOne(() => User, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "doctor_id" })
  doctor!: User;

  @PrimaryColumn("integer", { name: "patient_id" }) patientId!: number;
  @ManyToOne(() => User, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "patient_id" })
  patient!: User;
}
