import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNftContracts001 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

      CREATE TABLE nft_contracts (
        id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name              TEXT NOT NULL,
        symbol            TEXT,
        standard          TEXT NOT NULL CHECK (standard IN ('ERC721', 'ERC1155')),
        contract_address  TEXT UNIQUE NOT NULL,
        chain             TEXT NOT NULL DEFAULT 'polygon',
        owner_user_id     UUID,
        royalty_bps       INT NOT NULL DEFAULT 500,
        deploy_tx_hash    TEXT,
        is_active         BOOLEAN NOT NULL DEFAULT true,
        deployed_at       TIMESTAMP,
        created_at        TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_nft_contracts_owner ON nft_contracts(owner_user_id);
      CREATE INDEX idx_nft_contracts_address ON nft_contracts(contract_address);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS nft_contracts CASCADE;`);
  }
}
