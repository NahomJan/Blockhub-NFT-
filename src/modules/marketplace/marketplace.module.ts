import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NftListingEntity } from './nft-listing.entity';
import { NftTransactionEntity } from './nft-transaction.entity';
import { MarketplaceService } from './marketplace.service';
import { MarketplaceController } from './marketplace.controller';
import { ComplianceModule } from '../compliance/compliance.module';
import { NftModule } from '../nft/nft.module';
import { PaxosModule } from '../../providers/paxos/paxos.module';
import { ThirdwebModule } from '../../providers/thirdweb/thirdweb.module';
import { RoyaltyModule } from '../royalty/royalty.module';
import { AuditModule } from '../audit/audit.module';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([NftListingEntity, NftTransactionEntity]),
    ComplianceModule,
    NftModule,
    PaxosModule,
    ThirdwebModule,
    RoyaltyModule,
    AuditModule,
    NotificationModule,
  ],
  providers: [MarketplaceService],
  controllers: [MarketplaceController],
  exports: [MarketplaceService],
})
export class MarketplaceModule {}
