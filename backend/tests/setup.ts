// Global test setup -- runs before any test file
// Set env vars BEFORE any app code is imported

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-for-automated-testing';
process.env.AUTH_BYPASS = 'true';
process.env.TRUST_PROXY = 'false';
process.env.PORT = '0';
process.env.UPLOAD_MAX_SIZE = '5242880';
process.env.SECRET_ENCRYPTION_KEY = 'test-secret-encryption-key-for-automated-testing';
