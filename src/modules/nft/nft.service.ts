import {
  Injectable, NotFoundException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindManyOptions } from 'typeorm';
import { NftEntity } from './nft.entity';
import { NftContractEntity } from './nft-contract.entity';
import { BrowseNftsDto } from './nft.dto';
import { PaginatedResponse, NftStatus } from '../../common/types';
import { AuditService } from '../audit/audit.service';
import { NftTransactionEntity } from '../marketplace/nft-transaction.entity';

@Injectable()
export class NftService {
  private readonly logger = new Logger(NftService.name);

  constructor(
    @InjectRepository(NftEntity)
    private readonly nftRepo: Repository<NftEntity>,
    @InjectRepository(NftContractEntity)
    private readonly contractRepo: Repository<NftContractEntity>,
    @InjectRepository(NftTransactionEntity)
    private readonly txnRepo: Repository<NftTransactionEntity>,
    private readonly auditService: AuditService,
  ) {}

  // ─── Browse NFTs ──────────────────────────────────────────────────────────

  async browseNfts(query: BrowseNftsDto): Promise<PaginatedResponse<NftEntity>> {
    const { collectionId, status, sort, page = 1, limit = 20 } = query;

    const qb = this.nftRepo
      .createQueryBuilder('nft')
      .leftJoinAndSelect('nft.contract', 'contract')
      .leftJoinAndSelect('nft.listings', 'listing', "listing.status = 'ACTIVE'");

    if (collectionId) {
      qb.andWhere('nft.contract_id = :collectionId', { collectionId });
    }
    if (status) {
      qb.andWhere('nft.status = :status', { status });
    }

    switch (sort) {
      case 'price_asc':
        qb.orderBy('CAST(listing.price_amount AS NUMERIC)', 'ASC');
        break;
      case 'price_desc':
        qb.orderBy('CAST(listing.price_amount AS NUMERIC)', 'DESC');
        break;
      case 'trending':
        qb.orderBy('nft.updated_at', 'DESC');
        break;
      default:
        qb.orderBy('nft.created_at', 'DESC');
    }

    const [data, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { data, pagination: { page, limit, total } };
  }

  // ─── Get single NFT ───────────────────────────────────────────────────────

  async getNftById(id: string): Promise<NftEntity> {
    const nft = await this.nftRepo.findOne({
      where: { id },
      relations: ['contract', 'listings'],
    });
    if (!nft) throw new NotFoundException('NFT_001: NFT not found');
    return nft;
  }

  // ─── Collections ──────────────────────────────────────────────────────────

  async getCollections(page = 1, limit = 20): Promise<PaginatedResponse<NftContractEntity>> {
    const [data, total] = await this.contractRepo.findAndCount({
      where: { isActive: true },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, pagination: { page, limit, total } };
  }

  async getCollectionById(id: string): Promise<NftContractEntity> {
    const col = await this.contractRepo.findOne({ where: { id }, relations: ['nfts'] });
    if (!col) throw new NotFoundException('NFT_004: Collection not found');
    return col;
  }

  // ─── Ownership history ────────────────────────────────────────────────────

  async getOwnershipHistory(nftId: string): Promise<NftTransactionEntity[]> {
    await this.getNftById(nftId); // throws if not found
    return this.txnRepo.find({
      where: { nftId, status: 'COMPLETED' },
      order: { createdAt: 'ASC' },
    });
  }

  // ─── Favorite ─────────────────────────────────────────────────────────────

  async toggleFavorite(nftId: string, userId: string): Promise<{ favorited: boolean }> {
    const nft = await this.getNftById(nftId);
    const favorites: string[] = nft.isFavoritedBy || [];
    const idx = favorites.indexOf(userId);

    if (idx === -1) {
      favorites.push(userId);
    } else {
      favorites.splice(idx, 1);
    }

    await this.nftRepo.update(nftId, { isFavoritedBy: favorites });
    return { favorited: idx === -1 };
  }

  // ─── Internal helpers (used by minting/marketplace services) ─────────────

  async createNftRecord(data: Partial<NftEntity>): Promise<NftEntity> {
    const nft = this.nftRepo.create(data);
    return this.nftRepo.save(nft);
  }

  async updateNftOwner(nftId: string, newOwnerId: string): Promise<void> {
    await this.nftRepo.update(nftId, { ownerUserId: newOwnerId, status: 'SOLD' });
  }

  async updateNftStatus(nftId: string, status: NftStatus): Promise<void> {
    await this.nftRepo.update(nftId, { status });
  }

  async assertOwnership(nftId: string, userId: string): Promise<NftEntity> {
    const nft = await this.getNftById(nftId);
    if (nft.ownerUserId !== userId) {
      throw new NotFoundException('NFT_003: You do not own this NFT');
    }
    return nft;
  }

  async createContractRecord(data: Partial<NftContractEntity>): Promise<NftContractEntity> {
    const contract = this.contractRepo.create(data);
    return this.contractRepo.save(contract);
  }
}
