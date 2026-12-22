import {
  BaseEntity,
  Entity,
  PrimaryColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { User } from "./user.entity.ts";

@Entity("sessions")
export class Session extends BaseEntity {
  @PrimaryColumn("text", { name: "token_hash" }) tokenHash!: string;
  @Column("integer", { name: "user_id" }) userId!: number;
  @ManyToOne(() => User, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;
  @Column("timestamptz", { default: () => "now() + interval '7 days'" })
  expires!: Date;
}
