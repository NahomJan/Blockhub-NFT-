export interface AuthenticatedUser {
  id: string;
  email: string;
  role: 'user' | 'admin' | 'creator';
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}

export type NftStatus = 'MINTED' | 'LISTED' | 'SOLD' | 'BURNED';
export type ListingStatus = 'ACTIVE' | 'SOLD' | 'CANCELLED';
export type TransactionStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
export type MintJobStatus = 'PENDING' | 'UPLOADING_IPFS' | 'MINTING' | 'COMPLETED' | 'FAILED';
export type NftStandard = 'ERC721' | 'ERC1155';

export type NftAuditEvent =
  | 'NFT_MINTED'
  | 'NFT_LISTED'
  | 'NFT_DELISTED'
  | 'NFT_PURCHASED'
  | 'NFT_TRANSFERRED'
  | 'ROYALTY_PAID'
  | 'MINT_FEE_CHARGED'
  | 'COLLECTION_DEPLOYED';
