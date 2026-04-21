import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, OneToMany, Index,
} from 'typeorm';
import { NftEntity } from './nft.entity';
import { NftStandard } from '../../common/types';

@Entity('nft_contracts')
export class NftContractEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  symbol: string;

  @Column()
  standard: NftStandard;

  @Column({ name: 'contract_address', unique: true })
  @Index()
  contractAddress: string;

  @Column({ default: 'polygon' })
  chain: string;

  @Column({ name: 'owner_user_id', nullable: true })
  ownerUserId: string;

  @Column({ name: 'royalty_bps', default: 500 })
  royaltyBps: number;

  @Column({ name: 'deploy_tx_hash', nullable: true })
  deployTxHash: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'deployed_at', nullable: true })
  deployedAt: Date;

  @OneToMany(() => NftEntity, (nft) => nft.contract)
  nfts: NftEntity[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
