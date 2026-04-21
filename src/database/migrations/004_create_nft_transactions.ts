import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNftTransactions004 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE nft_transactions (
        id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        nft_id                UUID NOT NULL REFERENCES nfts(id) ON DELETE RESTRICT,
        listing_id            UUID REFERENCES nft_listings(id) ON DELETE SET NULL,
        buyer_user_id         UUID NOT NULL,
        seller_user_id        UUID NOT NULL,
        sale_price            NUMERIC(30, 18) NOT NULL,
        platform_fee          NUMERIC(30, 18) NOT NULL,
        royalty_amount        NUMERIC(30, 18) NOT NULL DEFAULT 0,
        seller_net            NUMERIC(30, 18) NOT NULL,
        currency              TEXT NOT NULL DEFAULT 'ETH',
        paxos_debit_tx_id     TEXT,
        paxos_credit_tx_id    TEXT,
        onchain_tx_hash       TEXT,
        status                TEXT NOT NULL DEFAULT 'PENDING'
                                CHECK (status IN ('PENDING','COMPLETED','FAILED','REFUNDED')),
        created_at            TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at            TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_nft_txn_buyer ON nft_transactions(buyer_user_id);
      CREATE INDEX idx_nft_txn_seller ON nft_transactions(seller_user_id);
      CREATE INDEX idx_nft_txn_nft ON nft_transactions(nft_id);
      CREATE INDEX idx_nft_txn_status ON nft_transactions(status);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS nft_transactions CASCADE;`);
  }
}
