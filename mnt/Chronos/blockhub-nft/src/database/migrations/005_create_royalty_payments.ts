import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRoyaltyPayments005 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE royalty_payments (
        id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        nft_transaction_id    UUID NOT NULL REFERENCES nft_transactions(id) ON DELETE RESTRICT,
        creator_user_id       UUID NOT NULL,
        amount                NUMERIC(30, 18) NOT NULL,
        currency              TEXT NOT NULL DEFAULT 'ETH',
        paxos_tx_id           TEXT,
        paid_at               TIMESTAMP,
        created_at            TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_royalty_creator ON royalty_payments(creator_user_id);
      CREATE INDEX idx_royalty_txn ON royalty_payments(nft_transaction_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS royalty_payments CASCADE;`);
  }
}
