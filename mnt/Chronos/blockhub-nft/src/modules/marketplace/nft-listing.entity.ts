import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, ManyToOne, JoinColumn, Index,
} from 'typeorm';
import { NftEntity } from '../nft/nft.entity';
import { ListingStatus } from '../../common/types';

@Entity('nft_listings')
export class NftListingEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'nft_id' })
  @Index()
  nftId: string;

  @ManyToOne(() => NftEntity, (nft) => nft.listings, { eager: true })
  @JoinColumn({ name: 'nft_id' })
  nft: NftEntity;

  @Column({ name: 'seller_user_id' })
  @Index()
  sellerUserId: string;

  @Column({ name: 'price_amount', type: 'numeric', precision: 30, scale: 18 })
  priceAmount: string;

  @Column({ name: 'price_currency', default: 'ETH' })
  priceCurrency: string;

  @Column({ name: 'listing_type', default: 'FIXED' })
  listingType: 'FIXED' | 'AUCTION';

  @Column({ default: 'ACTIVE' })
  @Index()
  status: ListingStatus;

  @Column({ name: 'thirdweb_listing_id', nullable: true })
  thirdwebListingId: string;

  @Column({ name: 'expires_at', nullable: true })
  expiresAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
