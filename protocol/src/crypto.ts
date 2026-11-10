/**
 * Cryptographic Primitives for Vaccine Custody Handshake
 * - Ed25519 digital signatures (RFC 8032)
 * - SHA-256 hash chaining
 * - Cryptographically secure nonces
 */

import crypto from 'node:crypto';

// Standard ASN.1 prefixes for Ed25519 keys
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');
const ED25519_PKCS8_PREFIX = Buffer.from('302e020100300506032b657004220420', 'hex');

export interface KeyPairHex {
  publicKeyHex: string;  // 64 hex chars (32 bytes)
  privateKeyHex: string; // 64 hex chars (32 bytes raw seed)
}

/**
 * Generate a new Ed25519 keypair and return raw 32-byte hex strings.
 */
export function generateKeyPair(): KeyPairHex {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  
  const spkiDer = publicKey.export({ format: 'der', type: 'spki' });
  const rawPub = spkiDer.subarray(spkiDer.length - 32);

  const pkcs8Der = privateKey.export({ format: 'der', type: 'pkcs8' });
  const rawPriv = pkcs8Der.subarray(pkcs8Der.length - 32);

  return {
    publicKeyHex: rawPub.toString('hex'),
    privateKeyHex: rawPriv.toString('hex'),
  };
}

/**
 * Sign binary data using raw Ed25519 private key seed (32 bytes hex).
 * Returns 64-byte signature as a 128-character hex string.
 */
export function sign(data: Uint8Array | Buffer, privateKeyHex: string): string {
  const rawPriv = Buffer.from(privateKeyHex, 'hex');
  if (rawPriv.length !== 32) {
    throw new Error(`Invalid private key length: expected 32 bytes, got ${rawPriv.length}`);
  }
  const pkcs8 = Buffer.concat([ED25519_PKCS8_PREFIX, rawPriv]);
  const privateKey = crypto.createPrivateKey({ key: pkcs8, format: 'der', type: 'pkcs8' });

  const sigBuffer = crypto.sign(null, data, privateKey);
  return sigBuffer.toString('hex');
}

/**
 * Verify Ed25519 signature using raw 32-byte public key hex.
 */
export function verify(data: Uint8Array | Buffer, signatureHex: string, publicKeyHex: string): boolean {
  try {
    const rawPub = Buffer.from(publicKeyHex, 'hex');
    if (rawPub.length !== 32) {
      return false;
    }
    const spki = Buffer.concat([ED25519_SPKI_PREFIX, rawPub]);
    const publicKey = crypto.createPublicKey({ key: spki, format: 'der', type: 'spki' });
    const sigBuffer = Buffer.from(signatureHex, 'hex');

    return crypto.verify(null, data, publicKey, sigBuffer);
  } catch {
    return false;
  }
}

/**
 * Calculate SHA-256 hash of data, returned as 64-character hex string.
 */
export function sha256(data: string | Uint8Array | Buffer): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Generate a fresh cryptographically secure random nonce.
 * @param byteLength Number of random bytes (default 16 bytes = 32 hex chars)
 */
export function generateNonce(byteLength: number = 16): string {
  return crypto.randomBytes(byteLength).toString('hex');
}

/**
 * Deterministically sort keys for JSON serialization to guarantee consistent signatures.
 */
export function canonicalJsonStringify(obj: unknown): string {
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
