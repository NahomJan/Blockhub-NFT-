import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoyaltyPaymentEntity } from './royalty-payment.entity';
import { RoyaltyService } from './royalty.service';
import { PaxosModule } from '../../providers/paxos/paxos.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([RoyaltyPaymentEntity]),
    PaxosModule,
    AuditModule,
  ],
  providers: [RoyaltyService],
  exports: [RoyaltyService],
})
export class RoyaltyModule {}
