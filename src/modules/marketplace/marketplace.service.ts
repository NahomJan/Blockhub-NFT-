import {
  Injectable, Logger, NotFoundException, BadRequestException,
  ForbiddenException, InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { v4 as uuid } from 'uuid';
import { NftListingEntity } from './nft-listing.entity';
import { NftTransactionEntity } from './nft-transaction.entity';
import { CreateListingDto, BuyNftDto, BrowseListingsDto } from './marketplace.dto';
import { ComplianceService } from '../compliance/compliance.service';
import { NftService } from '../nft/nft.service';
import { PaxosService } from '../../providers/paxos/paxos.service';
import { ThirdwebService } from '../../providers/thirdweb/thirdweb.service';
import { RoyaltyService } from '../royalty/royalty.service';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notification/notification.service';
import { ConfigService } from '@nestjs/config';
import { PaginatedResponse } from '../../common/types';
import { NftEventGateway } from '../websocket/nft-event.gateway';

@Injectable()
export class MarketplaceService {
  private readonly logger = new Logger(MarketplaceService.name);

  constructor(
    @InjectRepository(NftListingEntity)
    private readonly listingRepo: Repository<NftListingEntity>,
    @InjectRepository(NftTransactionEntity)
    private readonly txnRepo: Repository<NftTransactionEntity>,
    private readonly complianceService: ComplianceService,
    private readonly nftService: NftService,
    private readonly paxosService: PaxosService,
    private readonly thirdwebService: ThirdwebService,
    private readonly royaltyService: RoyaltyService,
    private readonly auditService: AuditService,
    private readonly notificationService: NotificationService,
    private readonly configService: ConfigService,
    private readonly eventGateway: NftEventGateway,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Browse listings ──────────────────────────────────────────────────────

  async browseListings(query: BrowseListingsDto): Promise<PaginatedResponse<NftListingEntity>> {
    const { collectionId, minPrice, maxPrice, currency, sort, page = 1, limit = 20 } = query;

    const qb = this.listingRepo
      .createQueryBuilder('l')
      .innerJoinAndSelect('l.nft', 'nft')
      .innerJoinAndSelect('nft.contract', 'contract')
      .where("l.status = 'ACTIVE'");

    if (collectionId) {
      qb.andWhere('nft.contract_id = :collectionId', { collectionId });
    }
    if (currency) {
      qb.andWhere('l.price_currency = :currency', { currency });
    }
    if (minPrice) {
      qb.andWhere('CAST(l.price_amount AS NUMERIC) >= :minPrice', { minPrice: parseFloat(minPrice) });
    }
    if (maxPrice) {
      qb.andWhere('CAST(l.price_amount AS NUMERIC) <= :maxPrice', { maxPrice: parseFloat(maxPrice) });
    }

    if (sort === 'price_asc') qb.orderBy('CAST(l.price_amount AS NUMERIC)', 'ASC');
    else if (sort === 'price_desc') qb.orderBy('CAST(l.price_amount AS NUMERIC)', 'DESC');
    else qb.orderBy('l.created_at', 'DESC');

    const [data, total] = await qb.skip((page - 1) * limit).take(limit).getManyAndCount();
    return { data, pagination: { page, limit, total } };
  }

  async getListingById(listingId: string): Promise<NftListingEntity> {
    const listing = await this.listingRepo.findOne({
      where: { id: listingId },
      relations: ['nft', 'nft.contract'],
    });
    if (!listing) throw new NotFoundException('NFT_005: Listing not found');
    return listing;
  }

  // ─── Create listing ───────────────────────────────────────────────────────

  async createListing(userId: string, dto: CreateListingDto): Promise<NftListingEntity> {
    // Compliance gate
    await this.complianceService.assertReady(userId);

    // Verify ownership
    const nft = await this.nftService.assertOwnership(dto.nftId, userId);

    // Check NFT is not already listed
    if (nft.status === 'LISTED') {
      throw new BadRequestException('NFT_002: NFT is already listed for sale');
    }

    const marketplaceAddress = this.configService.get<string>('platform.marketplaceAddress');

    // Create on-chain listing via thirdweb
    let thirdwebListingId: string;
    try {
      thirdwebListingId = await this.thirdwebService.createListing(marketplaceAddress, {
        nftContractAddress: nft.contract.contractAddress,
        tokenId: nft.tokenId,
        pricePerToken: dto.priceAmount,
        currencyContractAddress: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE', // native token
        startTimestamp: new Date(),
        endTimestamp: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      });
    } catch (err) {
      this.logger.error('Failed to create on-chain listing', err);
      throw new InternalServerErrorException('Failed to create listing on-chain');
    }

    // Save listing + update NFT status
    const listing = await this.listingRepo.save(
      this.listingRepo.create({
        nftId: dto.nftId,
        sellerUserId: userId,
        priceAmount: dto.priceAmount,
        priceCurrency: dto.priceCurrency,
        thirdwebListingId,
        status: 'ACTIVE',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      }),
    );

    await this.nftService.updateNftStatus(dto.nftId, 'LISTED');

    await this.auditService.log({
      userId,
      event: 'NFT_LISTED',
      nftId: dto.nftId,
      payload: { listingId: listing.id, price: dto.priceAmount, currency: dto.priceCurrency },
    });

    // Broadcast to collection subscribers
    this.eventGateway.broadcastToCollection(nft.contractId, 'new_listing', {
      listingId: listing.id,
      nftId: nft.id,
      price: { amount: dto.priceAmount, currency: dto.priceCurrency },
    });

    return listing;
  }

  // ─── Cancel listing ───────────────────────────────────────────────────────

  async cancelListing(userId: string, listingId: string): Promise<{ message: string }> {
    const listing = await this.getListingById(listingId);

    if (listing.sellerUserId !== userId) {
      throw new ForbiddenException('You are not the seller of this listing');
    }
    if (listing.status !== 'ACTIVE') {
      throw new BadRequestException('Listing is not active');
    }

    const marketplaceAddress = this.configService.get<string>('platform.marketplaceAddress');

    try {
      await this.thirdwebService.cancelListing(marketplaceAddress, listing.thirdwebListingId);
    } catch (err) {
      this.logger.warn(`Failed to cancel on-chain listing ${listingId}`, err);
      // Continue to cancel in DB even if on-chain fails
    }

    await this.listingRepo.update(listingId, { status: 'CANCELLED' });
    await this.nftService.updateNftStatus(listing.nftId, 'MINTED');

    await this.auditService.log({
      userId,
      event: 'NFT_DELISTED',
      nftId: listing.nftId,
      payload: { listingId },
    });

    return { message: 'Listing cancelled. NFT returned to your portfolio.' };
  }

  // ─── Buy NFT — THE CRITICAL FLOW ─────────────────────────────────────────

  async buyNft(userId: string, dto: BuyNftDto): Promise<NftTransactionEntity> {
    // ── Step 1: Compliance gate ──────────────────────────────────────────
    const compliance = await this.complianceService.assertReady(userId);

    // ── Step 2: Fetch and validate listing ───────────────────────────────
    const listing = await this.getListingById(dto.listingId);
    if (listing.status !== 'ACTIVE') {
      throw new BadRequestException('NFT_006: Listing is no longer available');
    }
    if (listing.sellerUserId === userId) {
      throw new BadRequestException('NFT_007: Cannot purchase your own listing');
    }

    // ── Step 3: Fetch seller compliance record ───────────────────────────
    const sellerCompliance = await this.complianceService.assertReady(listing.sellerUserId);

    // ── Step 4: Fee calculation ──────────────────────────────────────────
    const salePrice = parseFloat(listing.priceAmount);
    const feeBps = this.configService.get<number>('platform.feeBps'); // e.g., 250
    const platformFee = salePrice * (feeBps / 10000);
    const royaltyBps = listing.nft.contract.royaltyBps;
    const royaltyAmount = salePrice * (royaltyBps / 10000);
    const sellerNet = salePrice - platformFee - royaltyAmount;
    const buyerTotal = salePrice + platformFee;

    this.logger.log(
      `Buy NFT ${listing.nftId}: price=${salePrice} fee=${platformFee} royalty=${royaltyAmount} sellerNet=${sellerNet}`,
    );

    // ── Step 5: Check buyer Paxos balance ────────────────────────────────
    const balance = await this.paxosService.getAssetBalance(
      compliance.paxosWalletId,
      listing.priceCurrency,
    );
    if (balance < buyerTotal) {
      throw new BadRequestException(
        `NFT_008: Insufficient balance. Required: ${buyerTotal} ${listing.priceCurrency}`,
      );
    }

    // ── Step 6: Lock listing (prevent double-buy) ────────────────────────
    await this.listingRepo.update(dto.listingId, { status: 'SOLD' });

    // ── Step 7: Debit buyer Paxos wallet ─────────────────────────────────
    let debitTx;
    try {
      debitTx = await this.paxosService.debit({
        walletId: compliance.paxosWalletId,
        amount: buyerTotal,
        currency: listing.priceCurrency,
        memo: `NFT purchase: ${listing.nft.name}`,
        idempotencyKey: `buy-${dto.listingId}-${userId}`,
      });
    } catch (err) {
      // Rollback listing status
      await this.listingRepo.update(dto.listingId, { status: 'ACTIVE' });
      throw err;
    }

    // ── Step 8: Execute on-chain NFT transfer via thirdweb ───────────────
    let onchainTxHash: string;
    const marketplaceAddress = this.configService.get<string>('platform.marketplaceAddress');

    try {
      onchainTxHash = await this.thirdwebService.executeBuy(marketplaceAddress, {
        listingId: listing.thirdwebListingId,
        buyerAddress: compliance.nftWalletAddress,
      });
    } catch (err) {
      this.logger.error('On-chain transfer failed — initiating refund', err);
      // Refund buyer
      await this.paxosService.credit({
        walletId: compliance.paxosWalletId,
        amount: buyerTotal,
        currency: listing.priceCurrency,
        memo: `Refund: NFT transfer failed — ${listing.nft.name}`,
        idempotencyKey: `refund-${dto.listingId}-${userId}`,
      });
      await this.listingRepo.update(dto.listingId, { status: 'ACTIVE' });
      throw new InternalServerErrorException('NFT_010: On-chain transfer failed. Refund initiated.');
    }

    // ── Step 9: Credit seller Paxos wallet ───────────────────────────────
    const sellerCreditTx = await this.paxosService.credit({
      walletId: sellerCompliance.paxosWalletId,
      amount: sellerNet,
      currency: listing.priceCurrency,
      memo: `NFT sold: ${listing.nft.name}`,
      idempotencyKey: `credit-seller-${dto.listingId}`,
    });

    // ── Step 10: Pay creator royalty ─────────────────────────────────────
    if (royaltyAmount > 0) {
      await this.royaltyService.payRoyalty({
        nftTransactionId: null, // set after txn saved
        creatorUserId: listing.nft.creatorUserId,
        amount: royaltyAmount,
        currency: listing.priceCurrency,
        listingNft: listing.nft,
      });
    }

    // ── Step 11: Update DB ────────────────────────────────────────────────
    await this.nftService.updateNftOwner(listing.nftId, userId);

    const txRecord = await this.txnRepo.save(
      this.txnRepo.create({
        nftId: listing.nftId,
        listingId: listing.id,
        buyerUserId: userId,
        sellerUserId: listing.sellerUserId,
        salePrice: salePrice.toFixed(18),
        platformFee: platformFee.toFixed(18),
        royaltyAmount: royaltyAmount.toFixed(18),
        sellerNet: sellerNet.toFixed(18),
        currency: listing.priceCurrency,
        paxosDebitTxId: debitTx.id,
        paxosCreditTxId: sellerCreditTx.id,
        onchainTxHash,
        status: 'COMPLETED',
      }),
    );

    // ── Step 12: Audit + notifications ───────────────────────────────────
    await this.auditService.log({
      userId,
      event: 'NFT_PURCHASED',
      nftId: listing.nftId,
      payload: { listingId: listing.id, salePrice, onchainTxHash, txRecordId: txRecord.id },
    });

    await Promise.all([
      this.notificationService.send(userId, 'NFT_PURCHASED', {
        nftName: listing.nft.name,
        pricePaid: buyerTotal,
        currency: listing.priceCurrency,
      }),
      this.notificationService.send(listing.sellerUserId, 'NFT_SOLD', {
        nftName: listing.nft.name,
        amountReceived: sellerNet,
        currency: listing.priceCurrency,
      }),
    ]);

    // Broadcast to collection
    this.eventGateway.broadcastToCollection(listing.nft.contractId, 'listing_sold', {
      listingId: listing.id,
      nftId: listing.nftId,
      salePrice,
      currency: listing.priceCurrency,
    });

    this.logger.log(`✅ NFT purchased: ${listing.nftId} by ${userId} — tx: ${onchainTxHash}`);
    return txRecord;
  }

  // ─── User listings / purchases ────────────────────────────────────────────

  async getMyListings(userId: string) {
    const [active, sold, cancelled] = await Promise.all([
      this.listingRepo.find({ where: { sellerUserId: userId, status: 'ACTIVE' }, relations: ['nft'] }),
      this.listingRepo.find({ where: { sellerUserId: userId, status: 'SOLD' }, relations: ['nft'] }),
      this.listingRepo.find({ where: { sellerUserId: userId, status: 'CANCELLED' }, relations: ['nft'] }),
    ]);
    return { active, sold, cancelled };
  }

  async getMyPurchases(userId: string, page = 1, limit = 20) {
    const [data, total] = await this.txnRepo.findAndCount({
      where: { buyerUserId: userId, status: 'COMPLETED' },
      relations: ['nft'],
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, pagination: { page, limit, total } };
  }
}
