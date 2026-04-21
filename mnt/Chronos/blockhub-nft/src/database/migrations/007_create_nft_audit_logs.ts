import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNftAuditLogs007 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE nft_audit_logs (
        id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id     UUID NOT NULL,
        event       TEXT NOT NULL,
        nft_id      UUID,
        payload     JSONB DEFAULT '{}',
        ip_address  TEXT,
        created_at  TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE INDEX idx_audit_user ON nft_audit_logs(user_id);
      CREATE INDEX idx_audit_event ON nft_audit_logs(event);
      CREATE INDEX idx_audit_nft ON nft_audit_logs(nft_id);
      CREATE INDEX idx_audit_created ON nft_audit_logs(created_at DESC);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS nft_audit_logs CASCADE;`);
  }
}
