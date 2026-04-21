import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index,
} from 'typeorm';

@Entity('royalty_payments')
export class RoyaltyPaymentEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'nft_transaction_id' })
  @Index()
  nftTransactionId: string;

  @Column({ name: 'creator_user_id' })
  @Index()
  creatorUserId: string;

  @Column({ type: 'numeric', precision: 30, scale: 18 })
  amount: string;

  @Column({ default: 'ETH' })
  currency: string;

  @Column({ name: 'paxos_tx_id', nullable: true })
  paxosTxId: string;

  @Column({ name: 'paid_at', nullable: true })
  paidAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
