import * as ed from '@noble/ed25519';
import { sha512, sha256 as nobleSha256 } from '@noble/hashes/sha2.js';
import * as Crypto from 'expo-crypto';

// Initialize synchronous SHA-512 hashing for noble-ed25519
ed.hashes.sha512 = sha512;

export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) {
    throw new Error('Invalid hex string length');
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export interface MobileKeyPair {
  publicKeyHex: string;
  privateKeyHex: string;
}

/**
 * Generate a new 32-byte Ed25519 keypair on mobile.
 */
export function generateKeyPair(): MobileKeyPair {
  const seed = Crypto.getRandomBytes(32);
  const publicKeyBytes = ed.getPublicKey(seed);

  return {
    privateKeyHex: bytesToHex(seed),
    publicKeyHex: bytesToHex(publicKeyBytes),
  };
}

/**
 * Sign data using Ed25519 private key seed.
 */
export function sign(data: Uint8Array, privateKeyHex: string): string {
  const priv = hexToBytes(privateKeyHex);
  const signatureBytes = ed.sign(data, priv);
  return bytesToHex(signatureBytes);
}

/**
 * Verify Ed25519 signature against data and public key.
 */
export function verify(data: Uint8Array, signatureHex: string, publicKeyHex: string): boolean {
  try {
    const pub = hexToBytes(publicKeyHex);
    const sig = hexToBytes(signatureHex);
    return ed.verify(sig, data, pub);
  } catch {
    return false;
  }
}

/**
 * Calculate SHA-256 hash.
 */
export function sha256(data: string | Uint8Array): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const hashBytes = nobleSha256(bytes);
  return bytesToHex(hashBytes);
}

/**
 * Generate a cryptographically secure random nonce.
 */
export function generateNonce(byteLength: number = 16): string {
  const bytes = Crypto.getRandomBytes(byteLength);
  return bytesToHex(bytes);
}

export function canonicalJson(obj: unknown): string {
  return JSON.stringify(obj, (_, val) => {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      return Object.keys(val)
        .sort()
        .reduce((sorted: Record<string, unknown>, key) => {
          sorted[key] = (val as Record<string, unknown>)[key];
          return sorted;
        }, {});
    }
    return val;
  });
}
