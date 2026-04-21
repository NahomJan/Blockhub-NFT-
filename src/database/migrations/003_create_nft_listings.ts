import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNftListings003 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE nft_listings (
        id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        nft_id                UUID NOT NULL REFERENCES nfts(id) ON DELETE RESTRICT,
        seller_user_id        UUID NOT NULL,
        price_amount          NUMERIC(30, 18) NOT NULL,
        price_currency        TEXT NOT NULL DEFAULT 'ETH',
        listing_type          TEXT NOT NULL DEFAULT 'FIXED' CHECK (listing_type IN ('FIXED','AUCTION')),
        status                TEXT NOT NULL DEFAULT 'ACTIVE'
                                CHECK (status IN ('ACTIVE','SOLD','CANCELLED')),
        thirdweb_listing_id   TEXT,
        expires_at            TIMESTAMP,
        created_at            TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at            TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_nft_listings_nft ON nft_listings(nft_id);
      CREATE INDEX idx_nft_listings_seller ON nft_listings(seller_user_id);
      CREATE INDEX idx_nft_listings_status ON nft_listings(status);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS nft_listings CASCADE;`);
  }
}
