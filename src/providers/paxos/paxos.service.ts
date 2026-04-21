import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  PaxosDebitParams, PaxosCreditParams,
  PaxosTransaction, PaxosBalance,
} from './paxos.types';

/**
 * PaxosService
 *
 * Handles all crypto payment operations via the Paxos API.
 * This is the ONLY payment channel for NFT transactions.
 *
 * Integration note:
 * This service is the NFT marketplace's interface to the shared Paxos
 * integration already in the BlockHub crypto trading side. In a monorepo
 * setup, this would be extracted to a shared library. In a microservice
 * setup, calls would go through an internal RPC/HTTP to the wallet service.
 *
 * For now this is a self-contained Paxos HTTP client.
 */
@Injectable()
export class PaxosService {
  private readonly logger = new Logger(PaxosService.name);
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly apiSecret: string;

  constructor(private readonly configService: ConfigService) {
    this.baseUrl = this.configService.get<string>('paxos.baseUrl');
    this.apiKey = this.configService.get<string>('paxos.apiKey');
    this.apiSecret = this.configService.get<string>('paxos.secret');
  }

  // ─── Balance ──────────────────────────────────────────────────────────────

  async getBalance(walletId: string): Promise<number> {
    try {
      const res = await this.request('GET', `/v2/wallets/${walletId}/balances`);
      // Paxos returns array of balances per asset
      const usdBalance = res.items?.find((b: any) => b.asset === 'USD')?.available ?? '0';
      return parseFloat(usdBalance);
    } catch (err) {
      this.logger.error(`Failed to fetch balance for wallet ${walletId}`, err);
      throw new InternalServerErrorException('Failed to retrieve wallet balance');
    }
  }

  async getAssetBalance(walletId: string, asset: string): Promise<number> {
    try {
      const res = await this.request('GET', `/v2/wallets/${walletId}/balances`);
      const balance = res.items?.find((b: any) => b.asset === asset)?.available ?? '0';
      return parseFloat(balance);
    } catch (err) {
      this.logger.error(`Failed to fetch ${asset} balance`, err);
      throw new InternalServerErrorException('Failed to retrieve balance');
    }
  }

  // ─── Debit (buyer pays) ───────────────────────────────────────────────────

  /**
   * Debit a user's Paxos wallet — used when buyer purchases an NFT.
   * Funds move to platform escrow wallet.
   */
  async debit(params: PaxosDebitParams): Promise<PaxosTransaction> {
    this.logger.log(`Debiting ${params.amount} ${params.currency} from wallet ${params.walletId}`);
    try {
      const escrowWalletId = this.configService.get<string>('paxos.escrowWalletId');
      const body = {
        source_wallet_id: params.walletId,
        destination_wallet_id: escrowWalletId,
        asset: params.currency,
        amount: params.amount.toFixed(8),
        memo: params.memo || 'NFT purchase',
        idempotency_key: params.idempotencyKey || this.generateIdempotencyKey(),
      };

      const res = await this.request('POST', '/v2/transfers', body);
      return {
        id: res.id,
        status: res.status,
        amount: parseFloat(res.amount),
        currency: res.asset,
        createdAt: res.created_at,
      };
    } catch (err) {
      this.logger.error('Paxos debit failed', err);
      throw new InternalServerErrorException('Payment debit failed');
    }
  }

  // ─── Credit (seller/creator receives) ────────────────────────────────────

  /**
   * Credit a user's Paxos wallet — used to pay seller and creator royalty.
   * Funds move from platform escrow wallet.
   */
  async credit(params: PaxosCreditParams): Promise<PaxosTransaction> {
    this.logger.log(`Crediting ${params.amount} ${params.currency} to wallet ${params.walletId}`);
    try {
      const escrowWalletId = this.configService.get<string>('paxos.escrowWalletId');
      const body = {
        source_wallet_id: escrowWalletId,
        destination_wallet_id: params.walletId,
        asset: params.currency,
        amount: params.amount.toFixed(8),
        memo: params.memo || 'NFT proceeds',
        idempotency_key: params.idempotencyKey || this.generateIdempotencyKey(),
      };

      const res = await this.request('POST', '/v2/transfers', body);
      return {
        id: res.id,
        status: res.status,
        amount: parseFloat(res.amount),
        currency: res.asset,
        createdAt: res.created_at,
      };
    } catch (err) {
      this.logger.error('Paxos credit failed', err);
      throw new InternalServerErrorException('Payment credit failed');
    }
  }

  // ─── Internal HTTP helper ─────────────────────────────────────────────────

  private async request(method: string, path: string, body?: any): Promise<any> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${await this.getAccessToken()}`,
    };

    const res = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const error = await res.text();
      throw new Error(`Paxos API error ${res.status}: ${error}`);
    }

    return res.json();
  }

  /**
   * Obtain a Paxos API bearer token using client credentials.
   * In production, this should be cached with TTL based on expires_in.
   */
  private async getAccessToken(): Promise<string> {
    const res = await fetch(`${this.baseUrl}/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: this.apiKey,
        client_secret: this.apiSecret,
        scope: 'funding:read_write trading:read_write',
      }),
    });

    if (!res.ok) throw new Error('Failed to obtain Paxos access token');
    const data = await res.json();
    return data.access_token;
  }

  private generateIdempotencyKey(): string {
    return `blockhub-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }
}
