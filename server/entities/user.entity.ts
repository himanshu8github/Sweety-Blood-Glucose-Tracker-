import {
  BaseEntity,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Check,
} from "typeorm";
import type { Role, Profile } from "../../shared.ts";

@Entity("users")
@Check("role IN ('patient','doctor')")
export class User extends BaseEntity implements Profile {
  @PrimaryGeneratedColumn() id!: number;
  @Column("text") name!: string;
  @Column("text", { unique: true }) email!: string;
  @Column("text", { name: "password_hash" }) passwordHash!: string;
  @Column("text", { default: "patient" }) role!: Role;
}
