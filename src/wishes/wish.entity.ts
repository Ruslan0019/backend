import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type WishStatus = 'wanted' | 'bought';

@Entity('wishes')
export class Wish {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ type: 'varchar', length: 2048, nullable: true })
  url: string | null;

  @Column({ type: 'integer', nullable: true })
  priceCents: number | null;

  @Column({ type: 'varchar', length: 3, default: 'UAH' })
  currency: string;

  @Column({ type: 'smallint', nullable: true })
  priority: number | null;

  @Index()
  @Column({ type: 'varchar', length: 16, default: 'wanted' })
  status: WishStatus;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Index()
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
