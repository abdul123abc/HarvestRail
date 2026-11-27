export const DEFAULT_PROGRAM_ID = 'HrvsR11111111111111111111111111111111111111';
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

export interface BrowserWalletProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  publicKey?: { toBase58(): string };
  connect: () => Promise<{ publicKey: { toBase58(): string } }>;
  disconnect?: () => Promise<void>;
}

export function detectBrowserWallet(): {
  available: boolean;
  name: string | null;
  provider: BrowserWalletProvider | null;
} {
  if (typeof window === 'undefined') {
    return { available: false, name: null, provider: null };
  }
  const win = window as unknown as {
    phantom?: { solana?: BrowserWalletProvider };
    solana?: BrowserWalletProvider;
    solflare?: BrowserWalletProvider;
  };
  const phantom = win.phantom?.solana || (win.solana?.isPhantom ? win.solana : null);
  if (phantom) {
    return { available: true, name: 'Phantom', provider: phantom };
  }
  if (win.solflare) {
    return { available: true, name: 'Solflare', provider: win.solflare };
  }
  return { available: false, name: null, provider: null };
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
    throw new Error(`Devnet RPC error (${res.status})`);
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
