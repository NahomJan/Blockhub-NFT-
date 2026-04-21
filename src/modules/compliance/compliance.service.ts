import { Injectable, ForbiddenException, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

/**
 * ComplianceService
 *
 * Gate enforced before EVERY NFT marketplace action.
 * User must be KYC-verified and have a Paxos wallet before any action.
 *
 * Reads from the shared `user_compliance` view that is maintained by
 * the core platform's compliance service (Sumsub webhooks → core DB).
 *
 * Table: user_compliance (shared schema)
 *   user_id           UUID
 *   kyc_status        TEXT  (PENDING | APPROVED | REJECTED | EXPIRED)
 *   paxos_wallet_id   TEXT
 *   nft_wallet_address TEXT
 *   account_status    TEXT  (ACTIVE | SUSPENDED | CLOSED)
 *   user_index        INT   (HD wallet derivation index)
 */
export interface UserComplianceRecord {
  userId: string;
  kycStatus: string;
  paxosWalletId: string;
  nftWalletAddress: string;
  accountStatus: string;
  userIndex: number;
}

@Injectable()
export class ComplianceService {
  private readonly logger = new Logger(ComplianceService.name);

  constructor(private readonly dataSource: DataSource) {}

  /**
   * Assert that a user is fully compliant before any NFT action.
   * Throws ForbiddenException with error code if not.
   */
  async assertReady(userId: string): Promise<UserComplianceRecord> {
    const result = await this.dataSource.query(
      `SELECT user_id, kyc_status, paxos_wallet_id, nft_wallet_address,
              account_status, user_index
       FROM user_compliance
       WHERE user_id = $1
       LIMIT 1`,
      [userId],
    );

    const record = result[0];

    if (!record) {
      throw new ForbiddenException('CMP_000: User compliance record not found');
    }
    if (record.kyc_status !== 'APPROVED') {
      this.logger.warn(`KYC gate blocked user ${userId}: status=${record.kyc_status}`);
      throw new ForbiddenException('CMP_001: KYC verification required to access NFT marketplace');
    }
    if (!record.paxos_wallet_id) {
      throw new ForbiddenException('CMP_002: Crypto wallet not initialized');
    }
    if (record.account_status === 'SUSPENDED') {
      throw new ForbiddenException('CMP_003: Account suspended');
    }
    if (record.account_status === 'CLOSED') {
      throw new ForbiddenException('CMP_004: Account closed');
    }

    return {
      userId,
      kycStatus: record.kyc_status,
      paxosWalletId: record.paxos_wallet_id,
      nftWalletAddress: record.nft_wallet_address,
      accountStatus: record.account_status,
      userIndex: record.user_index,
    };
  }

  async getOrCreateNftWallet(userId: string): Promise<string> {
    const record = await this.assertReady(userId);
    if (record.nftWalletAddress) {
      return record.nftWalletAddress;
    }
    throw new ForbiddenException('CMP_005: NFT wallet not initialized — contact support');
  }
}
