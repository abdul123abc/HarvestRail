import { PublicKey, Transaction, VersionedTransaction } from '@solana/web3.js';

export interface AnchorCompatibleWallet {
  name: string;
  publicKey: PublicKey;
  signTransaction: <T extends Transaction | VersionedTransaction>(tx: T) => Promise<T>;
  signAllTransactions: <T extends Transaction | VersionedTransaction>(txs: T[]) => Promise<T[]>;
  disconnect: () => Promise<void>;
}

interface InjectedSolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  publicKey?: { toBase58(): string; toBytes?(): Uint8Array };
  connect: () => Promise<{ publicKey?: { toBase58(): string } } | void>;
  disconnect?: () => Promise<void>;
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
      signTransaction,
      signAllTransactions,
      disconnect: async () => {
        try {
          await provider.disconnect?.();
        } catch {
          // Ignore disconnect errors
        }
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

    if (!connectFeature || !signTxFeature) {
      throw new Error(`${wallet.name} does not expose Wallet Standard signing.`);
    }

    const { accounts } = await connectFeature.connect();
    const account = accounts?.[0] || wallet.accounts?.[0];
    if (!account) {
      throw new Error(`${wallet.name} returned no accounts.`);
    }
    const publicKey = new PublicKey(account.publicKey);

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
      signTransaction: signOne,
      signAllTransactions: signAll,
      disconnect: async () => {
        try {
          await disconnectFeature?.disconnect();
        } catch {
          // Ignore disconnect errors
        }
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
