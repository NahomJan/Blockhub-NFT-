import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';

import configuration from './config/configuration';

// Guards / strategies
import { JwtStrategy } from './common/guards/jwt.strategy';
import { RolesGuard } from './common/guards/roles.guard';

// Entities
import { NftEntity } from './modules/nft/nft.entity';
import { NftContractEntity } from './modules/nft/nft-contract.entity';
import { NftListingEntity } from './modules/marketplace/nft-listing.entity';
import { NftTransactionEntity } from './modules/marketplace/nft-transaction.entity';
import { NftMintRecordEntity } from './modules/minting/nft-mint-record.entity';
import { RoyaltyPaymentEntity } from './modules/royalty/royalty-payment.entity';
import { NftAuditLogEntity } from './modules/audit/nft-audit-log.entity';

// Domain modules
import { NftModule } from './modules/nft/nft.module';
import { MintingModule } from './modules/minting/minting.module';
import { MarketplaceModule } from './modules/marketplace/marketplace.module';
import { RoyaltyModule } from './modules/royalty/royalty.module';
import { PortfolioModule } from './modules/portfolio/portfolio.module';

// Cross-cutting modules
import { AuditModule } from './modules/audit/audit.module';
import { ComplianceModule } from './modules/compliance/compliance.module';
import { NotificationModule } from './modules/notification/notification.module';

// Provider modules
import { ThirdwebModule } from './providers/thirdweb/thirdweb.module';
import { PaxosModule } from './providers/paxos/paxos.module';

@Module({
  imports: [
    // ─── Config ────────────────────────────────────────────────────────────
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),

    // ─── Database ──────────────────────────────────────────────────────────
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('database.host'),
        port: config.get('database.port'),
        database: config.get('database.name'),
        username: config.get('database.user'),
        password: config.get('database.password'),
        entities: [
          NftEntity,
          NftContractEntity,
          NftListingEntity,
          NftTransactionEntity,
          NftMintRecordEntity,
          RoyaltyPaymentEntity,
          NftAuditLogEntity,
        ],
        synchronize: false, // Always use migrations in production
        logging: config.get('nodeEnv') === 'development',
      }),
    }),

    // ─── Redis / Bull queues ───────────────────────────────────────────────
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        redis: {
          host: config.get('redis.host'),
          port: config.get('redis.port'),
        },
        defaultJobOptions: {
          removeOnComplete: 100,
          removeOnFail: 50,
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
        },
      }),
    }),

    // ─── Auth ──────────────────────────────────────────────────────────────
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('jwt.secret'),
        signOptions: { expiresIn: '1d' },
      }),
    }),

    // ─── Provider modules ─────────────────────────────────────────────────
    ThirdwebModule,
    PaxosModule,

    // ─── Cross-cutting ────────────────────────────────────────────────────
    AuditModule,
    ComplianceModule,
    NotificationModule,

    // ─── Domain modules ───────────────────────────────────────────────────
    NftModule,
    MintingModule,
    MarketplaceModule,
    RoyaltyModule,
    PortfolioModule,
  ],
  providers: [
    JwtStrategy,
    RolesGuard,
  ],
})
export class AppModule {}
