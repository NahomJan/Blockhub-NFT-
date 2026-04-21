export interface PaxosDebitParams {
  walletId: string;
  amount: number;
  currency: string;
  memo?: string;
  idempotencyKey?: string;
}

export interface PaxosCreditParams {
  walletId: string;
  amount: number;
  currency: string;
  memo?: string;
  idempotencyKey?: string;
}

export interface PaxosTransaction {
  id: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  amount: number;
  currency: string;
  createdAt: string;
}

export interface PaxosBalance {
  walletId: string;
  available: number;
  pending: number;
  currency: string;
}
