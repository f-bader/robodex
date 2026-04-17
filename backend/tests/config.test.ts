import { afterEach, describe, expect, it, vi } from 'vitest';
import config, { validateStartupConfig } from '../src/config';

describe('Startup config validation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects short JWT secrets', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(process, 'exit').mockImplementation(((code?: string | number | null) => {
      throw new Error(`process.exit:${code}`);
    }) as never);

    expect(() => validateStartupConfig({
      ...config,
      jwtSecret: 'too-short',
    })).toThrow('process.exit:1');
  });

  it('rejects the placeholder JWT secret from the sample env file', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(process, 'exit').mockImplementation(((code?: string | number | null) => {
      throw new Error(`process.exit:${code}`);
    }) as never);

    expect(() => validateStartupConfig({
      ...config,
      jwtSecret: 'change-this-to-a-long-random-secret',
    })).toThrow('process.exit:1');
  });

  it('rejects AUTH_BYPASS outside development and test', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(process, 'exit').mockImplementation(((code?: string | number | null) => {
      throw new Error(`process.exit:${code}`);
    }) as never);

    expect(() => validateStartupConfig({
      ...config,
      nodeEnv: 'staging',
      authBypass: true,
    })).toThrow('process.exit:1');
  });

  it('allows AUTH_BYPASS in test', () => {
    expect(() => validateStartupConfig({
      ...config,
      nodeEnv: 'test',
      authBypass: true,
    })).not.toThrow();
  });
});
