import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NftEntity } from '../nft/nft.entity';
import { NftTransactionEntity } from '../marketplace/nft-transaction.entity';
import { RoyaltyPaymentEntity } from '../royalty/royalty-payment.entity';
import { ComplianceService } from '../compliance/compliance.service';

@Injectable()
export class PortfolioService {
  constructor(
    @InjectRepository(NftEntity)
    private readonly nftRepo: Repository<NftEntity>,
    @InjectRepository(NftTransactionEntity)
    private readonly txnRepo: Repository<NftTransactionEntity>,
    @InjectRepository(RoyaltyPaymentEntity)
    private readonly royaltyRepo: Repository<RoyaltyPaymentEntity>,
    private readonly complianceService: ComplianceService,
  ) {}

  /**
   * Get all NFTs currently owned by the user.
   */
  async getNftHoldings(userId: string) {
    await this.complianceService.assertReady(userId);

    const nfts = await this.nftRepo.find({
      where: { ownerUserId: userId },
      relations: ['contract', 'listings'],
      order: { createdAt: 'DESC' },
    });

    const totalNfts = nfts.length;

    // Enrich each NFT with acquisition data
    const enriched = await Promise.all(
      nfts.map(async (nft) => {
        const acquisitionTxn = await this.txnRepo.findOne({
          where: { nftId: nft.id, buyerUserId: userId, status: 'COMPLETED' },
          order: { createdAt: 'DESC' },
        });

        const activeListings = nft.listings?.filter((l) => l.status === 'ACTIVE') ?? [];

        return {
          id: nft.id,
          name: nft.name,
          description: nft.description,
          imageUrl: nft.imageUrl,
          status: nft.status,
          collection: {
            id: nft.contract?.id,
            name: nft.contract?.name,
            contractAddress: nft.contract?.contractAddress,
          },
          acquiredAt: acquisitionTxn?.createdAt ?? nft.mintedAt,
          acquiredPrice: acquisitionTxn
            ? { amount: acquisitionTxn.salePrice, currency: acquisitionTxn.currency }
            : null,
          currentListing: activeListings[0]
            ? { amount: activeListings[0].priceAmount, currency: activeListings[0].priceCurrency }
            : null,
        };
      }),
    );

    return {
      totalNfts,
      nfts: enriched,
    };
  }

  /**
   * Get portfolio summary: NFT count, estimated value, transaction history.
   */
  async getPortfolioSummary(userId: string) {
    await this.complianceService.assertReady(userId);

    const [ownedNfts, purchased, sold, royaltiesEarned] = await Promise.all([
      this.nftRepo.count({ where: { ownerUserId: userId } }),
      this.txnRepo.count({ where: { buyerUserId: userId, status: 'COMPLETED' } }),
      this.txnRepo.count({ where: { sellerUserId: userId, status: 'COMPLETED' } }),
      this.royaltyRepo
        .createQueryBuilder('r')
        .select('SUM(CAST(r.amount AS NUMERIC))', 'total')
        .addSelect('r.currency', 'currency')
        .where('r.creator_user_id = :userId', { userId })
        .groupBy('r.currency')
        .getRawMany(),
    ]);

    return {
      ownedNfts,
      totalPurchases: purchased,
      totalSales: sold,
      royaltiesEarned,
    };
  }

  /**
   * Get creator royalty history.
   */
  async getRoyaltyHistory(userId: string, page = 1, limit = 20) {
    const [data, total] = await this.royaltyRepo.findAndCount({
      where: { creatorUserId: userId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, pagination: { page, limit, total } };
  }
}
