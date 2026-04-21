import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { RoyaltyPaymentEntity } from './royalty-payment.entity';
import { PaxosService } from '../../providers/paxos/paxos.service';
import { AuditService } from '../audit/audit.service';
import { NftEntity } from '../nft/nft.entity';

interface PayRoyaltyParams {
  nftTransactionId: string | null;
  creatorUserId: string;
  amount: number;
  currency: string;
  listingNft: NftEntity;
}

@Injectable()
export class RoyaltyService {
  private readonly logger = new Logger(RoyaltyService.name);

  constructor(
    @InjectRepository(RoyaltyPaymentEntity)
    private readonly royaltyRepo: Repository<RoyaltyPaymentEntity>,
    private readonly paxosService: PaxosService,
    private readonly auditService: AuditService,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Credit the NFT creator's Paxos wallet with their royalty share.
   * Called as part of the NFT purchase flow.
   */
  async payRoyalty(params: PayRoyaltyParams): Promise<RoyaltyPaymentEntity> {
    const { creatorUserId, amount, currency, listingNft } = params;

    this.logger.log(`Paying royalty: ${amount} ${currency} to creator ${creatorUserId}`);

    const creatorWalletId = await this.getCreatorPaxosWallet(creatorUserId);

    const tx = await this.paxosService.credit({
      walletId: creatorWalletId,
      amount,
      currency,
      memo: `Royalty: ${listingNft.name}`,
      idempotencyKey: `royalty-${params.nftTransactionId || Date.now()}-${creatorUserId}`,
    });

    const record = await this.royaltyRepo.save(
      this.royaltyRepo.create({
        nftTransactionId: params.nftTransactionId,
        creatorUserId,
        amount: amount.toFixed(18),
        currency,
        paxosTxId: tx.id,
        paidAt: new Date(),
      }),
    );

    await this.auditService.log({
      userId: creatorUserId,
      event: 'ROYALTY_PAID',
      nftId: listingNft.id,
      payload: { amount, currency, paxosTxId: tx.id },
    });

    return record;
  }

  async getCreatorRoyaltyHistory(creatorUserId: string, page = 1, limit = 20) {
    const [data, total] = await this.royaltyRepo.findAndCount({
      where: { creatorUserId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, pagination: { page, limit, total } };
  }

  /**
   * Looks up the creator's Paxos wallet ID via the shared user_compliance view.
   */
  private async getCreatorPaxosWallet(creatorUserId: string): Promise<string> {
    const result = await this.dataSource.query(
      `SELECT paxos_wallet_id FROM user_compliance WHERE user_id = $1 LIMIT 1`,
      [creatorUserId],
    );
    if (!result[0]?.paxos_wallet_id) {
      throw new NotFoundException(`Creator wallet not found for user ${creatorUserId}`);
    }
    return result[0].paxos_wallet_id;
  }
}
