import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, ManyToOne, OneToMany, JoinColumn, Index,
} from 'typeorm';
import { NftContractEntity } from './nft-contract.entity';
import { NftListingEntity } from '../marketplace/nft-listing.entity';
import { NftTransactionEntity } from '../marketplace/nft-transaction.entity';
import { NftStatus } from '../../common/types';

@Entity('nfts')
export class NftEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'token_id' })
  tokenId: string;

  @Column({ name: 'contract_id' })
  @Index()
  contractId: string;

  @ManyToOne(() => NftContractEntity, { eager: true })
  @JoinColumn({ name: 'contract_id' })
  contract: NftContractEntity;

  @Column({ name: 'owner_user_id' })
  @Index()
  ownerUserId: string;

  @Column({ name: 'creator_user_id' })
  @Index()
  creatorUserId: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  description: string;

  @Column({ name: 'image_url', nullable: true })
  imageUrl: string;

  @Column({ name: 'metadata_url', nullable: true })
  metadataUrl: string;

  @Column({ type: 'jsonb', default: [] })
  attributes: Record<string, any>[];

  @Column({ default: 'MINTED' })
  @Index()
  status: NftStatus;

  @Column({ name: 'is_favorited_by', type: 'jsonb', default: [] })
  isFavoritedBy: string[];

  @Column({ name: 'minted_at', nullable: true })
  mintedAt: Date;

  @OneToMany(() => NftListingEntity, (listing) => listing.nft)
  listings: NftListingEntity[];

  @OneToMany(() => NftTransactionEntity, (txn) => txn.nft)
  transactions: NftTransactionEntity[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
