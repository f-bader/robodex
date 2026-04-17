import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from backend directory
dotenv.config({ path: path.join(__dirname, '../.env') });

function envFlag(value?: string): boolean {
  return value?.trim().toLowerCase() === 'true';
}

interface Config {
  port: number;
  nodeEnv: string;
  jwtSecret: string;
  ipHashHmacKey: string;
  databasePath: string;
  uploadMaxSize: number;
  trustProxy: boolean;
  authBypass: boolean;
  demoMode: boolean;
  smtp?: {
    host: string;
    port: number;
    user: string;
    password: string;
    from: string;
  };
  emailNotificationsEnabled: boolean;
  whereMyMvpsBaseUrl: string;
  whereMyMvpsDemoToken?: string;
  secretEncryptionKey?: string;
}

const MIN_JWT_SECRET_LENGTH = 32;
const JWT_SECRET_PLACEHOLDER = 'change-this-to-a-long-random-secret';
const AUTH_BYPASS_ALLOWED_ENVS = new Set(['development', 'test']);
const demoMode = envFlag(process.env.DEMO_MODE);

const config: Config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || '',
  ipHashHmacKey: process.env.IP_HASH_HMAC_KEY || process.env.JWT_SECRET || '',
  databasePath: process.env.DATABASE_PATH || './data/robodex.db',
  uploadMaxSize: parseInt(process.env.UPLOAD_MAX_SIZE || '5242880', 10),
  trustProxy: envFlag(process.env.TRUST_PROXY),
  authBypass: demoMode || envFlag(process.env.AUTH_BYPASS),
  demoMode,
  emailNotificationsEnabled: envFlag(process.env.EMAIL_NOTIFICATIONS_ENABLED),
  whereMyMvpsBaseUrl: process.env.WHEREMYMVPS_API_URL || 'https://wheremymvps.at/api/v1',
  whereMyMvpsDemoToken: process.env.WHEREMYMVPS_API_TOKEN,
  secretEncryptionKey:
    process.env.SECRET_ENCRYPTION_KEY || process.env.WHEREMYMVPS_TOKEN_ENCRYPTION_KEY,
};

// Add SMTP config if all required fields are present
if (
  process.env.SMTP_HOST &&
  process.env.SMTP_PORT &&
  process.env.SMTP_USER &&
  process.env.SMTP_PASSWORD &&
  process.env.SMTP_FROM
) {
  config.smtp = {
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT, 10),
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASSWORD,
    from: process.env.SMTP_FROM,
  };
}

export function validateStartupConfig(currentConfig: Config = config): void {
  if (!currentConfig.jwtSecret) {
    console.error('ERROR: JWT_SECRET environment variable is required');
    process.exit(1);
  }

  if (currentConfig.jwtSecret === JWT_SECRET_PLACEHOLDER) {
    console.error('ERROR: JWT_SECRET must not use the placeholder value from .env.example');
    process.exit(1);
  }

  if (currentConfig.jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
    console.error(`ERROR: JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long`);
    process.exit(1);
  }

  if (currentConfig.authBypass && !AUTH_BYPASS_ALLOWED_ENVS.has(currentConfig.nodeEnv)) {
    console.error('ERROR: AUTH_BYPASS is only allowed when NODE_ENV is development or test');
    process.exit(1);
  }

  if (currentConfig.demoMode && currentConfig.nodeEnv === 'production') {
    console.error('ERROR: DEMO_MODE must not be enabled in production');
    process.exit(1);
  }
}

validateStartupConfig();

export default config;
