import { Module } from '@nestjs/common';
import { PaxosService } from './paxos.service';

@Module({
  providers: [PaxosService],
  exports: [PaxosService],
})
export class PaxosModule {}
