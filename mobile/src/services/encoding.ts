import { encode as cborEncode, decode as cborDecode } from 'cbor-x';

const BASE45_CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
const BASE45_MAP: Record<string, number> = {};
for (let i = 0; i < BASE45_CHARSET.length; i++) {
  BASE45_MAP[BASE45_CHARSET[i]] = i;
}

export function encodeBase45(buffer: Uint8Array): string {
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

export function decodeBase45(str: string): Uint8Array {
  const bytes: number[] = [];
  const len = str.length;

  for (let i = 0; i < len; i += 3) {
    if (len - i >= 3) {
      const c = BASE45_MAP[str[i]];
      const d = BASE45_MAP[str[i + 1]];
      const e = BASE45_MAP[str[i + 2]];

      if (c === undefined || d === undefined || e === undefined) {
        throw new Error(`Invalid Base45 character in triplet at index ${i}`);
      }

      const n = c + d * 45 + e * 45 * 45;
      bytes.push((n >> 8) & 0xff);
      bytes.push(n & 0xff);
    } else if (len - i === 2) {
      const c = BASE45_MAP[str[i]];
      const d = BASE45_MAP[str[i + 1]];

      if (c === undefined || d === undefined) {
        throw new Error(`Invalid Base45 character in pair at index ${i}`);
      }

      const a = c + d * 45;
      bytes.push(a & 0xff);
    } else {
      throw new Error(`Invalid Base45 string length at index ${i}`);
    }
  }

  return new Uint8Array(bytes);
}

export function packForQR<T>(obj: T): string {
  const cborBuffer = cborEncode(obj);
  return encodeBase45(new Uint8Array(cborBuffer));
}

export function unpackFromQR<T>(qrString: string): T {
  const cborBytes = decodeBase45(qrString);
  return cborDecode(cborBytes) as T;
}
