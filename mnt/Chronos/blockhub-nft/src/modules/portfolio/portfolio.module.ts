import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NftEntity } from '../nft/nft.entity';
import { NftTransactionEntity } from '../marketplace/nft-transaction.entity';
import { RoyaltyPaymentEntity } from '../royalty/royalty-payment.entity';
import { PortfolioService } from './portfolio.service';
import { PortfolioController } from './portfolio.controller';
import { ComplianceModule } from '../compliance/compliance.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([NftEntity, NftTransactionEntity, RoyaltyPaymentEntity]),
    ComplianceModule,
  ],
  providers: [PortfolioService],
  controllers: [PortfolioController],
})
export class PortfolioModule {}
