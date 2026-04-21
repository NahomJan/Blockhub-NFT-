import {
  Injectable, Logger, NotFoundException, BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { v4 as uuid } from 'uuid';
import { NftMintRecordEntity } from './nft-mint-record.entity';
import { MintNftDto, DeployCollectionDto } from './minting.dto';
import { ComplianceService } from '../compliance/compliance.service';
import { NftService } from '../nft/nft.service';
import { ThirdwebService } from '../../providers/thirdweb/thirdweb.service';
import { AuditService } from '../audit/audit.service';
import { ConfigService } from '@nestjs/config';

export const MINT_QUEUE = 'mint-queue';

@Injectable()
export class MintingService {
  private readonly logger = new Logger(MintingService.name);

  constructor(
    @InjectRepository(NftMintRecordEntity)
    private readonly mintRecordRepo: Repository<NftMintRecordEntity>,
    @InjectQueue(MINT_QUEUE)
    private readonly mintQueue: Queue,
    private readonly complianceService: ComplianceService,
    private readonly nftService: NftService,
    private readonly thirdwebService: ThirdwebService,
    private readonly auditService: AuditService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Initiate an NFT mint job (async).
   * Returns immediately with a job ID. Client polls /minting/status/:id.
   */
  async initiateMint(
    userId: string,
    dto: MintNftDto,
    imageFile: Express.Multer.File,
  ): Promise<{ mintJobId: string; status: string }> {
    // Gate: KYC + wallet
    const compliance = await this.complianceService.assertReady(userId);

    // Validate collection exists
    const collection = await this.nftService.getCollectionById(dto.collectionId);
    if (!collection.isActive) {
      throw new BadRequestException('Collection is not active');
    }

    // Validate royalty
    const maxRoyaltyBps = this.configService.get<number>('platform.maxCreatorRoyaltyBps');
    const royaltyBps = Math.round((dto.royaltyPercent ?? 5) * 100);
    if (royaltyBps > maxRoyaltyBps) {
      throw new BadRequestException(`Royalty cannot exceed ${maxRoyaltyBps / 100}%`);
    }

    // Create mint job record
    const jobId = uuid();
    await this.mintRecordRepo.save(
      this.mintRecordRepo.create({
        jobId,
        creatorUserId: userId,
        status: 'PENDING',
      }),
    );

    // Push to Bull queue — non-blocking
    await this.mintQueue.add('mint', {
      jobId,
      userId,
      userWalletAddress: compliance.nftWalletAddress,
      contractAddress: collection.contractAddress,
      collectionId: dto.collectionId,
      name: dto.name,
      description: dto.description || '',
      attributes: dto.attributes || [],
      royaltyBps,
      imageBuffer: imageFile.buffer,
      imageMimetype: imageFile.mimetype,
      imageOriginalname: imageFile.originalname,
    });

    this.logger.log(`Mint job queued: ${jobId} for user ${userId}`);
    return { mintJobId: jobId, status: 'PENDING' };
  }

  /** Poll mint job status */
  async getMintStatus(jobId: string, requestingUserId: string) {
    const record = await this.mintRecordRepo.findOne({ where: { jobId } });
    if (!record) throw new NotFoundException('Mint job not found');
    if (record.creatorUserId !== requestingUserId) {
      throw new NotFoundException('Mint job not found');
    }
    return record;
  }

  /**
   * Deploy a new ERC-721 collection contract.
   * Admin / verified creator only.
   */
  async deployCollection(userId: string, dto: DeployCollectionDto) {
    await this.complianceService.assertReady(userId);

    const royaltyBps = Math.round((dto.royaltyPercent ?? 5) * 100);
    const revenueWallet = this.configService.get<string>('platform.revenueWallet');

    // Derive user's custodial wallet address to use as royalty recipient
    const compliance = await this.complianceService.assertReady(userId);

    const result = await this.thirdwebService.deployNftCollection({
      name: dto.name,
      symbol: dto.symbol,
      royaltyRecipient: compliance.nftWalletAddress || revenueWallet,
      royaltyBps,
      primarySaleRecipient: revenueWallet,
    });

    const contract = await this.nftService.createContractRecord({
      name: dto.name,
      symbol: dto.symbol,
      standard: 'ERC721',
      contractAddress: result.contractAddress,
      chain: this.configService.get<string>('thirdweb.chain'),
      ownerUserId: userId,
      royaltyBps,
      deployedAt: new Date(),
    });

    await this.auditService.log({
      userId,
      event: 'COLLECTION_DEPLOYED',
      payload: { contractAddress: result.contractAddress, name: dto.name },
    });

    return contract;
  }
}
