import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, ManyToOne, JoinColumn, Index,
} from 'typeorm';
import { NftEntity } from '../nft/nft.entity';
import { NftListingEntity } from './nft-listing.entity';
import { TransactionStatus } from '../../common/types';

@Entity('nft_transactions')
export class NftTransactionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'nft_id' })
  @Index()
  nftId: string;

  @ManyToOne(() => NftEntity, (nft) => nft.transactions)
  @JoinColumn({ name: 'nft_id' })
  nft: NftEntity;

  @Column({ name: 'listing_id', nullable: true })
  listingId: string;

  @ManyToOne(() => NftListingEntity, { nullable: true })
  @JoinColumn({ name: 'listing_id' })
  listing: NftListingEntity;

  @Column({ name: 'buyer_user_id' })
  @Index()
  buyerUserId: string;

  @Column({ name: 'seller_user_id' })
  @Index()
  sellerUserId: string;

  @Column({ name: 'sale_price', type: 'numeric', precision: 30, scale: 18 })
  salePrice: string;

  @Column({ name: 'platform_fee', type: 'numeric', precision: 30, scale: 18 })
  platformFee: string;

  @Column({ name: 'royalty_amount', type: 'numeric', precision: 30, scale: 18, default: 0 })
  royaltyAmount: string;

  @Column({ name: 'seller_net', type: 'numeric', precision: 30, scale: 18 })
  sellerNet: string;

  @Column({ default: 'ETH' })
  currency: string;

  @Column({ name: 'paxos_debit_tx_id', nullable: true })
  paxosDebitTxId: string;

  @Column({ name: 'paxos_credit_tx_id', nullable: true })
  paxosCreditTxId: string;

  @Column({ name: 'onchain_tx_hash', nullable: true })
  onchainTxHash: string;

  @Column({ default: 'PENDING' })
  @Index()
  status: TransactionStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
