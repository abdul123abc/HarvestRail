const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function base58Encode(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const digits = [0];
  for (let i = 0; i < bytes.length; i++) {
    let carry = bytes[i];
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j] << 8;
      digits[j] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }
  let result = '';
  for (let i = 0; i < bytes.length && bytes[i] === 0; i++) {
    result += BASE58_ALPHABET[0];
  }
  for (let i = digits.length - 1; i >= 0; i--) {
    result += BASE58_ALPHABET[digits[i]];
  }
  return result;
}

export async function sha256Bytes(
  input: ArrayBuffer | Uint8Array | string
): Promise<Uint8Array> {
  let bytes: Uint8Array;
  if (typeof input === 'string') {
    bytes = new TextEncoder().encode(input);
  } else if (input instanceof ArrayBuffer) {
    bytes = new Uint8Array(input);
  } else {
    bytes = input;
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
  return new Uint8Array(digest);
}

export async function sha256Hex(
  input: ArrayBuffer | Uint8Array | string
): Promise<string> {
  const bytes = await sha256Bytes(input);
  return bytesToHex(bytes);
}

export async function hashFileSha256(
  file: File
): Promise<{ hex: string; evidenceType: 'Photo' | 'Pdf'; fileName: string; sizeBytes: number }> {
  const buffer = await file.arrayBuffer();
  const hex = await sha256Hex(buffer);
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  return {
    hex,
    evidenceType: isPdf ? 'Pdf' : 'Photo',
    fileName: file.name,
    sizeBytes: file.size,
  };
}

export async function deriveDeterministicPda(
  programId: string,
  seeds: string[]
): Promise<string> {
  const payload = [programId, ...seeds].join(':');
  const hash = await sha256Bytes(payload);
  return base58Encode(hash);
}

export async function deriveDeterministicTxSig(label: string): Promise<string> {
  const first = await sha256Bytes(`tx:a:${label}`);
  const second = await sha256Bytes(`tx:b:${label}`);
  const combined = new Uint8Array(64);
  combined.set(first, 0);
  combined.set(second, 32);
  return base58Encode(combined);
}

export function shortAddress(address: string, chars = 4): string {
  if (!address || address.length <= chars * 2 + 3) return address;
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}
