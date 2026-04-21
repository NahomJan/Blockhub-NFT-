import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NftEntity } from './nft.entity';
import { NftContractEntity } from './nft-contract.entity';
import { NftService } from './nft.service';
import { NftController } from './nft.controller';
import { AuditModule } from '../audit/audit.module';
import { NftTransactionEntity } from '../marketplace/nft-transaction.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([NftEntity, NftContractEntity, NftTransactionEntity]),
    AuditModule,
  ],
  providers: [NftService],
  controllers: [NftController],
  exports: [NftService],
})
export class NftModule {}
