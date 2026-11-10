/**
 * Binary Serialization and Compression
 * - RFC 8949: Concise Binary Object Representation (CBOR)
 * - RFC 9285: Base45 Data Encoding for QR code compaction
 * Automatically compacts hex cryptographic fields into raw byte buffers.
 */

import { encode as cborEncode, decode as cborDecode } from 'cbor-x';

// RFC 9285 Base45 Alphabet
const BASE45_CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
const BASE45_MAP: Record<string, number> = {};
for (let i = 0; i < BASE45_CHARSET.length; i++) {
  BASE45_MAP[BASE45_CHARSET[i]] = i;
}

/**
 * Encode binary buffer to RFC 9285 Base45 string.
 */
export function encodeBase45(buffer: Uint8Array | Buffer): string {
  let result = '';
  const len = buffer.length;

  for (let i = 0; i < len; i += 2) {
    if (len - i >= 2) {
      const n = (buffer[i] << 8) + buffer[i + 1];
      const e = Math.floor(n / (45 * 45));
      const rem = n % (45 * 45);
      const d = Math.floor(rem / 45);
      const c = rem % 45;
      result += BASE45_CHARSET[c] + BASE45_CHARSET[d] + BASE45_CHARSET[e];
    } else {
      const a = buffer[i];
      const d = Math.floor(a / 45);
      const c = a % 45;
      result += BASE45_CHARSET[c] + BASE45_CHARSET[d];
    }
  }

  return result;
}

/**
 * Decode RFC 9285 Base45 string back to Buffer.
 */
export function decodeBase45(str: string): Buffer {
  const bytes: number[] = [];
  const len = str.length;

  for (let i = 0; i < len; i += 3) {
    if (len - i >= 3) {
      const c = BASE45_MAP[str[i]];
      const d = BASE45_MAP[str[i + 1]];
      const e = BASE45_MAP[str[i + 2]];

      if (c === undefined || d === undefined || e === undefined) {
        throw new Error(`Invalid Base45 character detected in triplet at index ${i}`);
      }

      const n = c + d * 45 + e * 45 * 45;
      bytes.push((n >> 8) & 0xff);
      bytes.push(n & 0xff);
    } else if (len - i === 2) {
      const c = BASE45_MAP[str[i]];
      const d = BASE45_MAP[str[i + 1]];

      if (c === undefined || d === undefined) {
        throw new Error(`Invalid Base45 character detected in pair at index ${i}`);
      }

      const a = c + d * 45;
      bytes.push(a & 0xff);
    } else {
      throw new Error(`Invalid Base45 string length: trailing single character at index ${i}`);
    }
  }

  return Buffer.from(bytes);
}

// Fields that contain hex strings that can be compacted to raw binary buffers
const HEX_FIELDS = new Set(['sig', 'cpk', 'dpk', 'nonce', 'prevHash', 'offerSigHash']);

function compactObjectForWire(obj: any): any {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(compactObjectForWire);

  const compacted: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (typeof val === 'string' && HEX_FIELDS.has(key) && /^[0-9a-fA-F]+$/.test(val) && val.length % 2 === 0) {
      compacted[key] = Buffer.from(val, 'hex');
    } else if (typeof val === 'object') {
      compacted[key] = compactObjectForWire(val);
    } else {
      compacted[key] = val;
    }
  }
  return compacted;
}

function expandObjectFromWire(obj: any): any {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Buffer.isBuffer(obj) || obj instanceof Uint8Array) {
    return Buffer.from(obj).toString('hex');
  }
  if (Array.isArray(obj)) return obj.map(expandObjectFromWire);

  const expanded: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if ((Buffer.isBuffer(val) || val instanceof Uint8Array) && HEX_FIELDS.has(key)) {
      expanded[key] = Buffer.from(val).toString('hex');
    } else if (typeof val === 'object') {
      expanded[key] = expandObjectFromWire(val);
    } else {
      expanded[key] = val;
    }
  }
  return expanded;
}

/**
 * Pack any JavaScript object into an ultra-compact Base45 string (Compacted CBOR + Base45).
 */
export function packForQR<T>(obj: T): string {
  const wireObj = compactObjectForWire(obj);
  const cborBuffer = cborEncode(wireObj);
  return encodeBase45(cborBuffer);
}

/**
 * Unpack a scanned QR Base45 string back into a typed JavaScript object.
 */
export function unpackFromQR<T>(qrString: string): T {
  const cborBuffer = decodeBase45(qrString);
  const wireObj = cborDecode(cborBuffer);
  return expandObjectFromWire(wireObj) as T;
}
