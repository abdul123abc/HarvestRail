const ENV_PROGRAM_ID =
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: Record<string, string> }).env?.VITE_PROGRAM_ID
    : undefined;

export const DEFAULT_PROGRAM_ID =
  ENV_PROGRAM_ID || '9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW';

export const ADMIN_PUBKEY = '5KqCHB6oBEnvjzNmwbjqYELxyKQ69ddFVpNiaHhHYFnv';
export const DEFAULT_DEVNET_RPC = 'https://api.devnet.solana.com';
export const LAMPORTS_PER_SOL = 1_000_000_000;

export function explorerTxUrl(signature: string, rpcUrl = DEFAULT_DEVNET_RPC): string {
  if (rpcUrl.includes('127.0.0.1') || rpcUrl.includes('localhost')) {
    return `https://explorer.solana.com/tx/${signature}?cluster=custom&customUrl=${encodeURIComponent(
      rpcUrl
    )}`;
  }
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}

export function explorerAddressUrl(address: string, rpcUrl = DEFAULT_DEVNET_RPC): string {
  if (rpcUrl.includes('127.0.0.1') || rpcUrl.includes('localhost')) {
    return `https://explorer.solana.com/address/${address}?cluster=custom&customUrl=${encodeURIComponent(
      rpcUrl
    )}`;
  }
  return `https://explorer.solana.com/address/${address}?cluster=devnet`;
}

export async function fetchDevnetBalanceSol(
  address: string,
  rpcUrl = DEFAULT_DEVNET_RPC
): Promise<number> {
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getBalance',
      params: [address, { commitment: 'confirmed' }],
    }),
  });
  if (!res.ok) {
    throw new Error(`Devnet connection error (${res.status})`);
  }
  const data = (await res.json()) as {
    result?: { value: number };
    error?: { message: string };
  };
  if (data.error) {
    throw new Error(data.error.message);
  }
  return (data.result?.value ?? 0) / LAMPORTS_PER_SOL;
}
