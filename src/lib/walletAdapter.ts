import { PublicKey, Transaction, VersionedTransaction } from '@solana/web3.js';

export type WalletNetwork = 'devnet' | 'mainnet' | 'testnet' | 'localnet';

export interface AnchorCompatibleWallet {
  name: string;
  publicKey: PublicKey;
  network?: WalletNetwork;
  signTransaction: <T extends Transaction | VersionedTransaction>(tx: T) => Promise<T>;
  signAllTransactions: <T extends Transaction | VersionedTransaction>(txs: T[]) => Promise<T[]>;
  disconnect: () => Promise<void>;
  subscribe?: (
    onChange: (update: { publicKey?: PublicKey | null; network?: WalletNetwork }) => void
  ) => () => void;
}

interface InjectedSolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  network?: string;
  networkVersion?: string;
  chain?: string;
  _network?: string;
  rpcEndpoint?: string;
  publicKey?: { toBase58(): string; toBytes?(): Uint8Array };
  connect: () => Promise<{ publicKey?: { toBase58(): string } } | void>;
  disconnect?: () => Promise<void>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  off?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
  signTransaction?: <T extends Transaction | VersionedTransaction>(tx: T) => Promise<T>;
  signAllTransactions?: <T extends Transaction | VersionedTransaction>(txs: T[]) => Promise<T[]>;
}

interface WalletStandardAccount {
  address: string;
  publicKey: Uint8Array;
  chains?: string[];
  features?: string[];
}

interface WalletStandardWallet {
  name: string;
  chains?: string[];
  accounts?: WalletStandardAccount[];
  features?: Record<string, unknown>;
}

const discoveredStandardWallets: WalletStandardWallet[] = [];
let walletStandardInitialized = false;

function parseNetworkHint(raw?: string): WalletNetwork | null {
  if (!raw) return null;
  const val = raw.toLowerCase();
  if (val.includes('devnet')) return 'devnet';
  if (val.includes('testnet')) return 'testnet';
  if (val.includes('127.0.0.1') || val.includes('localhost') || val.includes('localnet')) {
    return 'localnet';
  }
  if (val.includes('mainnet')) return 'mainnet';
  return null;
}

function detectInjectedNetwork(provider: InjectedSolanaProvider): WalletNetwork {
  const candidates = [
    provider.network,
    provider.networkVersion,
    provider.chain,
    provider._network,
    provider.rpcEndpoint,
  ];
  for (const candidate of candidates) {
    const parsed = parseNetworkHint(candidate);
    if (parsed) return parsed;
  }
  return 'devnet';
}

function detectStandardChainsNetwork(chains?: string[]): WalletNetwork {
  if (!chains || chains.length === 0) return 'devnet';
  const normalized = chains.map((c) => c.toLowerCase());
  const hasDevnet = normalized.some((c) => c.includes('devnet'));
  if (hasDevnet) return 'devnet';
  if (normalized.some((c) => c.includes('testnet'))) return 'testnet';
  if (normalized.some((c) => c.includes('localnet') || c.includes('localhost'))) return 'localnet';
  if (normalized.some((c) => c.includes('mainnet'))) return 'mainnet';
  return 'devnet';
}

function initWalletStandardDiscovery() {
  if (walletStandardInitialized || typeof window === 'undefined') return;
  walletStandardInitialized = true;

  const register = (wallet: WalletStandardWallet) => {
    if (!wallet || !wallet.name) return;
    const hasSolanaSign =
      Boolean(wallet.features?.['solana:signTransaction']) &&
      Boolean(wallet.features?.['standard:connect']);
    if (!hasSolanaSign) return;
    if (!discoveredStandardWallets.some((w) => w.name === wallet.name)) {
      discoveredStandardWallets.push(wallet);
    }
  };

  window.addEventListener('wallet-standard:register-wallet', ((event: CustomEvent) => {
    if (typeof event.detail === 'function') {
      try {
        event.detail({ register });
      } catch {
        // Ignore malformed wallet registrations
      }
    }
  }) as EventListener);

  try {
    window.dispatchEvent(
      new CustomEvent('wallet-standard:app-ready', {
        detail: { register },
      })
    );
  } catch {
    // Ignore environments without CustomEvent wallet listeners
  }
}

export interface WalletOption {
  id: string;
  name: string;
  kind: 'phantom' | 'solflare' | 'standard' | 'injected';
  connect: () => Promise<AnchorCompatibleWallet>;
}

function wrapInjectedProvider(name: string, provider: InjectedSolanaProvider): () => Promise<AnchorCompatibleWallet> {
  return async () => {
    const res = await provider.connect();
    const pkStr = res && res.publicKey ? res.publicKey.toBase58() : provider.publicKey?.toBase58();
    if (!pkStr) {
      throw new Error(`${name} did not return a public key.`);
    }
    if (!provider.signTransaction) {
      throw new Error(`${name} does not support transaction signing.`);
    }
    const publicKey = new PublicKey(pkStr);
    const signTransaction = provider.signTransaction.bind(provider);
    const signAllTransactions = provider.signAllTransactions
      ? provider.signAllTransactions.bind(provider)
      : async <T extends Transaction | VersionedTransaction>(txs: T[]) => {
          const out: T[] = [];
          for (const tx of txs) {
            out.push(await signTransaction(tx));
          }
          return out;
        };

    return {
      name,
      publicKey,
      network: detectInjectedNetwork(provider),
      signTransaction,
      signAllTransactions,
      disconnect: async () => {
        try {
          await provider.disconnect?.();
        } catch {
          // Ignore disconnect errors
        }
      },
      subscribe: (onChange) => {
        if (!provider.on) return () => {};
        const handleAccount = (nextPk: unknown) => {
          if (nextPk && typeof (nextPk as { toBase58?: () => string }).toBase58 === 'function') {
            onChange({
              publicKey: new PublicKey((nextPk as { toBase58: () => string }).toBase58()),
              network: detectInjectedNetwork(provider),
            });
          } else {
            onChange({
              publicKey: provider.publicKey ? new PublicKey(provider.publicKey.toBase58()) : null,
              network: detectInjectedNetwork(provider),
            });
          }
        };
        const handleNetwork = (nextNet: unknown) => {
          const parsed = typeof nextNet === 'string' ? parseNetworkHint(nextNet) : null;
          onChange({ network: parsed ?? detectInjectedNetwork(provider) });
        };
        provider.on('accountChanged', handleAccount);
        provider.on('networkChanged', handleNetwork);
        return () => {
          provider.off?.('accountChanged', handleAccount);
          provider.off?.('networkChanged', handleNetwork);
          provider.removeListener?.('accountChanged', handleAccount);
          provider.removeListener?.('networkChanged', handleNetwork);
        };
      },
    };
  };
}

function wrapStandardWallet(wallet: WalletStandardWallet): () => Promise<AnchorCompatibleWallet> {
  return async () => {
    const connectFeature = wallet.features?.['standard:connect'] as
      | { connect: () => Promise<{ accounts: WalletStandardAccount[] }> }
      | undefined;
    const signTxFeature = wallet.features?.['solana:signTransaction'] as
      | {
          signTransaction: (
            ...inputs: Array<{
              transaction: Uint8Array;
              account: WalletStandardAccount;
              chain?: string;
            }>
          ) => Promise<Array<{ signedTransaction: Uint8Array }>>;
        }
      | undefined;
    const disconnectFeature = wallet.features?.['standard:disconnect'] as
      | { disconnect: () => Promise<void> }
      | undefined;
    const eventsFeature = wallet.features?.['standard:events'] as
      | {
          on: (
            event: 'change',
            listener: (properties: { accounts?: WalletStandardAccount[]; chains?: string[] }) => void
          ) => () => void;
        }
      | undefined;

    if (!connectFeature || !signTxFeature) {
      throw new Error(`${wallet.name} does not expose Wallet Standard signing.`);
    }

    const { accounts } = await connectFeature.connect();
    const account = accounts?.[0] || wallet.accounts?.[0];
    if (!account) {
      throw new Error(`${wallet.name} returned no accounts.`);
    }
    const publicKey = new PublicKey(account.publicKey);
    const network = detectStandardChainsNetwork(account.chains ?? wallet.chains);

    const signOne = async <T extends Transaction | VersionedTransaction>(tx: T): Promise<T> => {
      const isVersioned = tx instanceof VersionedTransaction;
      const serialized = isVersioned
        ? tx.serialize()
        : tx.serialize({ requireAllSignatures: false, verifySignatures: false });
      const outputs = await signTxFeature.signTransaction({
        transaction: serialized,
        account,
        chain: 'solana:devnet',
      });
      const signedBytes = outputs?.[0]?.signedTransaction;
      if (!signedBytes) {
        throw new Error(`${wallet.name} returned an empty signed transaction.`);
      }
      if (isVersioned) {
        return VersionedTransaction.deserialize(signedBytes) as T;
      }
      return Transaction.from(signedBytes) as T;
    };

    const signAll = async <T extends Transaction | VersionedTransaction>(txs: T[]): Promise<T[]> => {
      const out: T[] = [];
      for (const tx of txs) {
        out.push(await signOne(tx));
      }
      return out;
    };

    return {
      name: wallet.name,
      publicKey,
      network,
      signTransaction: signOne,
      signAllTransactions: signAll,
      disconnect: async () => {
        try {
          await disconnectFeature?.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      },
      subscribe: (onChange) => {
        if (!eventsFeature?.on) return () => {};
        return eventsFeature.on('change', (props) => {
          const nextAccount = props.accounts?.[0];
          const nextChains = nextAccount?.chains ?? props.chains;
          onChange({
            publicKey: nextAccount ? new PublicKey(nextAccount.publicKey) : undefined,
            network: nextChains ? detectStandardChainsNetwork(nextChains) : undefined,
          });
        });
      },
    };
  };
}

export function getAvailableWallets(): WalletOption[] {
  if (typeof window === 'undefined') return [];
  initWalletStandardDiscovery();

  const options: WalletOption[] = [];
  const win = window as unknown as {
    phantom?: { solana?: InjectedSolanaProvider };
    solana?: InjectedSolanaProvider;
    solflare?: InjectedSolanaProvider;
  };

  const phantom = win.phantom?.solana || (win.solana?.isPhantom ? win.solana : undefined);
  if (phantom) {
    options.push({
      id: 'phantom',
      name: 'Phantom',
      kind: 'phantom',
      connect: wrapInjectedProvider('Phantom', phantom),
    });
  }

  if (win.solflare) {
    options.push({
      id: 'solflare',
      name: 'Solflare',
      kind: 'solflare',
      connect: wrapInjectedProvider('Solflare', win.solflare),
    });
  }

  for (const stdWallet of discoveredStandardWallets) {
    if (!options.some((o) => o.name.toLowerCase() === stdWallet.name.toLowerCase())) {
      options.push({
        id: `std-${stdWallet.name.toLowerCase().replace(/\s+/g, '-')}`,
        name: stdWallet.name,
        kind: 'standard',
        connect: wrapStandardWallet(stdWallet),
      });
    }
  }

  if (options.length === 0 && win.solana && typeof win.solana.connect === 'function') {
    options.push({
      id: 'injected-solana',
      name: 'Solana Wallet',
      kind: 'injected',
      connect: wrapInjectedProvider('Solana Wallet', win.solana),
    });
  }

  return options;
}
