import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNfts002 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE nfts (
        id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        token_id          TEXT NOT NULL,
        contract_id       UUID NOT NULL REFERENCES nft_contracts(id) ON DELETE RESTRICT,
        owner_user_id     UUID NOT NULL,
        creator_user_id   UUID NOT NULL,
        name              TEXT NOT NULL,
        description       TEXT,
        image_url         TEXT,
        metadata_url      TEXT,
        attributes        JSONB DEFAULT '[]',
        status            TEXT NOT NULL DEFAULT 'MINTED'
                            CHECK (status IN ('MINTED','LISTED','SOLD','BURNED')),
        is_favorited_by   JSONB DEFAULT '[]',
        minted_at         TIMESTAMP,
        created_at        TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at        TIMESTAMP NOT NULL DEFAULT NOW(),
        UNIQUE (contract_id, token_id)
      );

      CREATE INDEX idx_nfts_owner ON nfts(owner_user_id);
      CREATE INDEX idx_nfts_creator ON nfts(creator_user_id);
      CREATE INDEX idx_nfts_contract ON nfts(contract_id);
      CREATE INDEX idx_nfts_status ON nfts(status);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS nfts CASCADE;`);
  }
}
