import { lookup } from 'dns/promises';
import net from 'net';

const LOCAL_HOSTNAMES = new Set(['localhost', 'host.docker.internal']);
const BLOCKED_HOSTNAMES = new Set(['metadata.google.internal']);

function normalizeIpAddress(address: string): string {
  return address.startsWith('::ffff:') ? address.slice(7) : address;
}

function isLocalHostname(hostname: string): boolean {
  return LOCAL_HOSTNAMES.has(hostname) || hostname.endsWith('.localhost');
}

function isLoopbackIp(address: string): boolean {
  const normalized = normalizeIpAddress(address).toLowerCase();
  if (normalized === '::1') {
    return true;
  }

  return normalized.startsWith('127.');
}

function isPrivateOrSpecialIp(address: string): boolean {
  const normalized = normalizeIpAddress(address).toLowerCase();

  if (net.isIPv4(normalized)) {
    const octets = normalized.split('.').map(Number);
    const [a, b] = octets;

    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    );
  }

  if (net.isIPv6(normalized)) {
    return (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb')
    );
  }

  return false;
}

function assertAllowedResolvedAddresses(provider: string, addresses: string[], hostname: string): void {
  const hasPrivateAddress = addresses.some(isPrivateOrSpecialIp);
  if (!hasPrivateAddress) {
    return;
  }

  const allowOllamaLocalhost = provider === 'ollama' && addresses.every(isLoopbackIp);
  if (allowOllamaLocalhost) {
    return;
  }

  throw new Error(`LLM base URL hostname resolves to a blocked private address: ${hostname}`);
}

export async function validateLLMBaseUrl(baseUrl: string, provider: string): Promise<string> {
  let parsed: URL;

  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error('LLM base URL must be a valid absolute URL');
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('LLM base URL must use http or https');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.has(hostname)) {
    throw new Error(`LLM base URL hostname is blocked: ${hostname}`);
  }

  if (isLocalHostname(hostname)) {
    if (provider === 'ollama') {
      return parsed.toString().replace(/\/$/, '');
    }

    throw new Error('LLM base URL must not target localhost unless the provider is ollama');
  }

  if (net.isIP(hostname)) {
    assertAllowedResolvedAddresses(provider, [hostname], hostname);
    return parsed.toString().replace(/\/$/, '');
  }

  const resolved = await lookup(hostname, { all: true, verbatim: true });
  if (resolved.length === 0) {
    throw new Error('LLM base URL hostname could not be resolved');
  }

  assertAllowedResolvedAddresses(
    provider,
    resolved.map((entry) => entry.address),
    hostname,
  );

  return parsed.toString().replace(/\/$/, '');
}
