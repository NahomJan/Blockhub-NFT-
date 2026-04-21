import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { NftMintRecordEntity } from './nft-mint-record.entity';
import { MintingService, MINT_QUEUE } from './minting.service';
import { MintingController } from './minting.controller';
import { MintingProcessor } from './minting.processor';
import { ThirdwebModule } from '../../providers/thirdweb/thirdweb.module';
import { ComplianceModule } from '../compliance/compliance.module';
import { NftModule } from '../nft/nft.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([NftMintRecordEntity]),
    BullModule.registerQueue({ name: MINT_QUEUE }),
    ThirdwebModule,
    ComplianceModule,
    NftModule,
    AuditModule,
  ],
  providers: [MintingService, MintingProcessor],
  controllers: [MintingController],
  exports: [MintingService],
})
export class MintingModule {}
