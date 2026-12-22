import {
  BaseEntity,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Check,
  Unique,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import type { ReadingRecord } from "../../shared.ts";
import { User } from "./user.entity.ts";

@Entity("readings")
@Unique(["userId", "day", "slot"])
@Check("slot BETWEEN 0 AND 3")
@Check("value BETWEEN 40 AND 600")
export class Reading extends BaseEntity implements ReadingRecord {
  @PrimaryGeneratedColumn() id!: number;
  @Column("integer", { name: "user_id" }) userId!: number;
  @ManyToOne(() => User, { nullable: false, onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;
  @Column("date") day!: string;
  @Column("smallint") slot!: number;
  @Column("integer") value!: number;
}
