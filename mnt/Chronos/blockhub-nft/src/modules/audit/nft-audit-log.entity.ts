import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index,
} from 'typeorm';
import { NftAuditEvent } from '../../common/types';

@Entity('nft_audit_logs')
export class NftAuditLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id' })
  @Index()
  userId: string;

  @Column()
  @Index()
  event: NftAuditEvent;

  @Column({ name: 'nft_id', nullable: true })
  @Index()
  nftId: string;

  @Column({ type: 'jsonb', default: {} })
  payload: Record<string, any>;

  @Column({ name: 'ip_address', nullable: true })
  ipAddress: string;

  @CreateDateColumn({ name: 'created_at' })
  @Index()
  createdAt: Date;
}
