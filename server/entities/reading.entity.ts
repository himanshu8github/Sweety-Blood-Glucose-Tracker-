import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Check,
  Unique,
  ManyToOne,
  JoinColumn,
  BaseEntity,
} from 'typeorm';
import type { ReadingRecord } from '../../shared.ts';
import { UserEntity } from './user.entity.ts';

@Entity('readings')
@Unique(['userId', 'day', 'slot'])
@Check('slot BETWEEN 0 AND 3')
@Check('value BETWEEN 40 AND 600')
export class ReadingEntity extends BaseEntity implements ReadingRecord {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id!: string;

  @Column({
    name: 'user_id',
    type: 'bigint',
  })
  userId!: string;

  @ManyToOne(() => UserEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'user_id',
  })
  user!: UserEntity;

  @Column({
    type: 'date',
  })
  day!: string;

  @Column({
    type: 'smallint',
  })
  slot!: number;

  @Column({
    type: 'integer',
  })
  value!: number;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;
}
