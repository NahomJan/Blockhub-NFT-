import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNftMintRecords006 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE nft_mint_records (
        id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        nft_id            UUID REFERENCES nfts(id) ON DELETE SET NULL,
        creator_user_id   UUID NOT NULL,
        job_id            UUID UNIQUE NOT NULL,
        status            TEXT NOT NULL DEFAULT 'PENDING'
                            CHECK (status IN ('PENDING','UPLOADING_IPFS','MINTING','COMPLETED','FAILED')),
        onchain_tx_hash   TEXT,
        ipfs_metadata     TEXT,
        ipfs_asset        TEXT,
        mint_fee          NUMERIC(30, 18) DEFAULT 0,
        error_message     TEXT,
        created_at        TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_mint_records_creator ON nft_mint_records(creator_user_id);
      CREATE INDEX idx_mint_records_job ON nft_mint_records(job_id);
      CREATE INDEX idx_mint_records_status ON nft_mint_records(status);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS nft_mint_records CASCADE;`);
  }
}
