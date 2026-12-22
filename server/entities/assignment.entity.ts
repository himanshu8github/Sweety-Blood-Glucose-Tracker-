import {
  Entity,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  BaseEntity,
} from 'typeorm';
import { UserEntity } from './user.entity.ts';

@Entity('assignments')
export class AssignmentEntity extends BaseEntity {
  @PrimaryColumn({
    name: 'doctor_id',
    type: 'bigint',
  })
  doctorId!: string;

  @ManyToOne(() => UserEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'doctor_id',
  })
  doctor!: UserEntity;

  @PrimaryColumn({
    name: 'patient_id',
    type: 'bigint',
  })
  patientId!: string;

  @ManyToOne(() => UserEntity, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'patient_id',
  })
  patient!: UserEntity;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;
}
