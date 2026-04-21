import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NftAuditLogEntity } from './nft-audit-log.entity';
import { NftAuditEvent } from '../../common/types';

export interface AuditLogPayload {
  userId: string;
  event: NftAuditEvent;
  nftId?: string;
  payload?: Record<string, any>;
  ipAddress?: string;
}

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(NftAuditLogEntity)
    private readonly auditRepo: Repository<NftAuditLogEntity>,
  ) {}

  async log(data: AuditLogPayload): Promise<void> {
    const entry = this.auditRepo.create({
      userId: data.userId,
      event: data.event,
      nftId: data.nftId,
      payload: data.payload || {},
      ipAddress: data.ipAddress,
    });
    await this.auditRepo.save(entry);
  }

  async findByUser(userId: string, limit = 50): Promise<NftAuditLogEntity[]> {
    return this.auditRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  async findByNft(nftId: string): Promise<NftAuditLogEntity[]> {
    return this.auditRepo.find({
      where: { nftId },
      order: { createdAt: 'ASC' },
    });
  }
}
