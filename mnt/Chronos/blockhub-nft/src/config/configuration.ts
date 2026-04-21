export default () => ({
  port: parseInt(process.env.PORT, 10) || 3001,
  nodeEnv: process.env.NODE_ENV || 'development',
  apiPrefix: process.env.API_PREFIX || 'api/v1',

  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    name: process.env.DB_NAME || 'blockhub_nft',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret',
  },

  paxos: {
    apiKey: process.env.PAXOS_API_KEY,
    secret: process.env.PAXOS_SECRET,
    baseUrl: process.env.PAXOS_BASE_URL || 'https://sandbox.paxos.com',
    escrowWalletId: process.env.PAXOS_ESCROW_WALLET_ID,
  },

  thirdweb: {
    clientId: process.env.THIRDWEB_CLIENT_ID,
    secretKey: process.env.THIRDWEB_SECRET_KEY,
    chain: process.env.THIRDWEB_CHAIN || 'mumbai',
    walletSecretName: process.env.THIRDWEB_WALLET_SECRET_NAME || 'blockhub/thirdweb-wallet-key',
    hdWalletSecretName: process.env.HD_WALLET_SECRET_NAME || 'blockhub/master-mnemonic',
  },

  platform: {
    marketplaceAddress: process.env.PLATFORM_MARKETPLACE_ADDRESS || '',
    defaultCollectionAddress: process.env.PLATFORM_DEFAULT_COLLECTION_ADDRESS || '',
    revenueWallet: process.env.PLATFORM_REVENUE_WALLET || '',
    feeBps: parseInt(process.env.PLATFORM_FEE_BPS, 10) || 250,
    maxCreatorRoyaltyBps: parseInt(process.env.MAX_CREATOR_ROYALTY_BPS, 10) || 1000,
  },

  aws: {
    region: process.env.AWS_REGION || 'us-east-1',
  },

  ipfsGateway: process.env.IPFS_GATEWAY || 'https://ipfs.io/ipfs/',
});
