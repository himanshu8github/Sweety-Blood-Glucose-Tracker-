import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Check,
  BaseEntity,
} from 'typeorm';
import type { Role, Profile } from '../../shared.ts';

@Entity('users')
@Check("role IN ('patient','doctor')")
export class UserEntity extends BaseEntity implements Profile {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id!: string;

  @Column({
    type: 'text',
  })
  name!: string;

  @Column({
    type: 'text',
    unique: true,
  })
  email!: string;

  @Column({
    name: 'password_hash',
    type: 'text',
  })
  passwordHash!: string;

  @Column({
    type: 'text',
    default: 'patient',
  })
  role!: Role;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;
}
