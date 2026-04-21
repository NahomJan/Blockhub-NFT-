import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, Index,
} from 'typeorm';
import { MintJobStatus } from '../../common/types';

@Entity('nft_mint_records')
export class NftMintRecordEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'nft_id', nullable: true })
  nftId: string;

  @Column({ name: 'creator_user_id' })
  @Index()
  creatorUserId: string;

  @Column({ name: 'job_id', unique: true })
  @Index()
  jobId: string;

  @Column({ default: 'PENDING' })
  @Index()
  status: MintJobStatus;

  @Column({ name: 'onchain_tx_hash', nullable: true })
  onchainTxHash: string;

  @Column({ name: 'ipfs_metadata', nullable: true })
  ipfsMetadata: string;

  @Column({ name: 'ipfs_asset', nullable: true })
  ipfsAsset: string;

  @Column({ name: 'mint_fee', type: 'numeric', precision: 30, scale: 18, default: 0 })
  mintFee: string;

  @Column({ name: 'error_message', nullable: true })
  errorMessage: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
