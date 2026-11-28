import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  Moon,
  RefreshCw,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import { HarvestRailLogo } from './components/HarvestRailLogo';
import { shortAddress } from './lib/crypto';
import { loadBatchLabels, saveBatchLabel, type BatchLocalMetadata } from './lib/localLabels';
import {
  PRACTICE_WALLETS,
  createPracticeState,
  type PracticeState,
} from './lib/practiceMode';
import {
  IDL_STATUS,
  PROGRAM_ID,
  acceptDelivery,
  approveVerifier,
  attestBatch,
  attestDelivery,
  createBatch,
  deriveActorPda,
  deriveBatchPda,
  deriveOrderPda,
  deriveVaultPda,
  fetchChainSnapshot,
  fundEscrow,
  initializeRegistry,
  raiseDispute,
  refundBuyer,
  registerSelf,
  resolveDispute,
  revokeVerifier,
  settleOrder,
  solToLamports,
  type ChainSnapshot,
  type CropTypeOption,
  type EvidenceType,
  type TxExecutionOptions,
  type TxProgressPhase,
} from './lib/programClient';
import {
  DEFAULT_DEVNET_RPC,
  DEFAULT_PROGRAM_ID,
  explorerAddressUrl,
  explorerTxUrl,
  fetchDevnetBalanceSol,
} from './lib/solanaRpc';
import {
  getAvailableWallets,
  type AnchorCompatibleWallet,
  type WalletNetwork,
  type WalletOption,
} from './lib/walletAdapter';
import { RoleLanding, type GuidedRole } from './components/RoleLanding';
import { RoleViews, type ActionHandlers } from './components/RoleViews';

type BannerState =
  | { kind: 'idle' }
  | {
      kind: 'success';
      title: string;
      detail: string;
      signature?: string;
      explorerUrl: string;
    }
  | { kind: 'error'; title: string; detail: string };

const EMPTY_SNAPSHOT: ChainSnapshot = {
  registry: { pda: '', initialized: false, authority: null },
  actors: {},
  batches: [],
  orders: {},
};

const THEME_STORAGE_KEY = 'harvestrail_theme';

function getInitialDarkMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark') return true;
    if (stored === 'light') return false;
  } catch {
    // Ignore storage access errors
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function networkDisplayLabel(network?: WalletNetwork): string {
  switch (network) {
    case 'mainnet':
      return 'Mainnet';
    case 'testnet':
      return 'Testnet';
    case 'localnet':
      return 'Localnet';
    default:
      return 'Devnet';
  }
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(getInitialDarkMode);
  const [selectedRole, setSelectedRole] = useState<GuidedRole | null>(null);
  const [practiceMode, setPracticeMode] = useState(false);
  const [practiceState, setPracticeState] = useState<PracticeState | null>(null);

  const [devnetSnapshot, setDevnetSnapshot] = useState<ChainSnapshot>(EMPTY_SNAPSHOT);
  const [loadingChain, setLoadingChain] = useState(true);
  const [selectedBatchPda, setSelectedBatchPda] = useState<string>('');
  const [batchLabels, setBatchLabels] = useState<Record<string, BatchLocalMetadata>>(() =>
    loadBatchLabels()
  );

  const [connectedWallet, setConnectedWallet] = useState<AnchorCompatibleWallet | null>(null);
  const [walletBalanceSol, setWalletBalanceSol] = useState<number | null>(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [walletOptions, setWalletOptions] = useState<WalletOption[]>([]);

  const [busy, setBusy] = useState(false);
  const [txStatus, setTxStatus] = useState<{ phase: TxProgressPhase; signature?: string } | null>(
    null
  );
  const txAbortRef = useRef<AbortController | null>(null);
  const [banner, setBanner] = useState<BannerState>({ kind: 'idle' });

  useEffect(() => {
    if (banner.kind !== 'success') return;
    const t = window.setTimeout(() => setBanner({ kind: 'idle' }), 10000);
    return () => window.clearTimeout(t);
  }, [banner]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage access errors
    }
  }, [darkMode]);

  const refreshDevnetState = useCallback(async () => {
    if (!IDL_STATUS.valid) {
      setLoadingChain(false);
      return;
    }
    setLoadingChain(true);
    try {
      const snap = await fetchChainSnapshot(connectedWallet?.publicKey ?? null, DEFAULT_DEVNET_RPC);
      setDevnetSnapshot(snap);
      setSelectedBatchPda((prev) =>
        prev && snap.batches.some((b) => b.pda === prev) ? prev : snap.batches[0]?.pda || ''
      );
      if (connectedWallet) {
        const bal = await fetchDevnetBalanceSol(connectedWallet.publicKey.toBase58());
        setWalletBalanceSol(bal);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setBanner({
        kind: 'error',
        title: 'Could not reach Solana Devnet',
        detail: `${msg}. Check your connection and press Refresh to try again.`,
      });
    } finally {
      setLoadingChain(false);
    }
  }, [connectedWallet]);

  useEffect(() => {
    refreshDevnetState();
  }, [refreshDevnetState]);

  useEffect(() => {
    if (!connectedWallet?.subscribe) return;
    return connectedWallet.subscribe(({ publicKey, network }) => {
      if (publicKey === null) {
        setConnectedWallet(null);
        setWalletBalanceSol(null);
        return;
      }
      setConnectedWallet((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          publicKey: publicKey ?? prev.publicKey,
          network: network ?? prev.network,
        };
      });
    });
  }, [connectedWallet]);

  const togglePracticeMode = async (enabled: boolean) => {
    setPracticeMode(enabled);
    setBanner({ kind: 'idle' });
    if (enabled) {
      const fresh = await createPracticeState();
      setPracticeState(fresh);
      setSelectedBatchPda(fresh.snapshot.batches[0]?.pda || '');
      const nextLabels: Record<string, BatchLocalMetadata> = { ...batchLabels };
      for (const [k, v] of Object.entries(fresh.labels)) {
        nextLabels[k] = { ...nextLabels[k], farmerLabel: v.farmerLabel };
      }
      setBatchLabels(nextLabels);
    } else {
      await refreshDevnetState();
    }
  };

  const openWalletModal = () => {
    setWalletOptions(getAvailableWallets());
    setWalletModalOpen(true);
  };

  const handleConnectWallet = async (opt: WalletOption) => {
    try {
      setBusy(true);
      const adapter = await opt.connect();
      setConnectedWallet(adapter);
      setWalletModalOpen(false);
      const bal = await fetchDevnetBalanceSol(adapter.publicKey.toBase58());
      setWalletBalanceSol(bal);
      setBanner({
        kind: 'success',
        title: `${adapter.name} connected`,
        detail: `Using wallet ${shortAddress(adapter.publicKey.toBase58(), 6)} on ${networkDisplayLabel(adapter.network)}.`,
        explorerUrl: explorerAddressUrl(adapter.publicKey.toBase58(), DEFAULT_DEVNET_RPC),
      });
    } catch (err) {
      setBanner({
        kind: 'error',
        title: 'Wallet connection could not finish',
        detail: err instanceof Error ? err.message : 'Please unlock your wallet extension and try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnectWallet = async () => {
    await connectedWallet?.disconnect();
    setConnectedWallet(null);
    setWalletBalanceSol(null);
  };

  const activeSnapshot: ChainSnapshot =
    practiceMode && practiceState ? practiceState.snapshot : devnetSnapshot;

  const activeWalletAddress: string | null = practiceMode
    ? selectedRole === 'inspector'
      ? PRACTICE_WALLETS.INSPECTOR
      : selectedRole === 'buyer'
      ? PRACTICE_WALLETS.BUYER
      : selectedRole === 'admin'
      ? PRACTICE_WALLETS.ADMIN
      : PRACTICE_WALLETS.COOP
    : connectedWallet
    ? connectedWallet.publicKey.toBase58()
    : null;

  const activeProfile = activeWalletAddress ? activeSnapshot.actors[activeWalletAddress] || null : null;
  const walletNetwork: WalletNetwork = connectedWallet?.network ?? 'devnet';
  const isWrongNetwork = Boolean(!practiceMode && connectedWallet && walletNetwork !== 'devnet');

  const runLiveTx = async (
    title: string,
    detail: string,
    fn: (
      wallet: AnchorCompatibleWallet,
      options: TxExecutionOptions
    ) => Promise<{ signature: string; explorerUrl: string }>
  ) => {
    if (!connectedWallet) {
      openWalletModal();
      return;
    }
    if (connectedWallet.network && connectedWallet.network !== 'devnet') {
      setBanner({
        kind: 'error',
        title: 'Wrong wallet network selected',
        detail: `Your wallet is currently on ${networkDisplayLabel(
          connectedWallet.network
        )}. Switch your wallet to Solana Devnet and try again.`,
      });
      return;
    }
    const controller = new AbortController();
    txAbortRef.current = controller;
    setBusy(true);
    setTxStatus({ phase: 'signing' });
    setBanner({ kind: 'idle' });
    try {
      const res = await fn(connectedWallet, {
        signal: controller.signal,
        onPhase: (phase, signature) => {
          setTxStatus((prev) => ({
            phase,
            signature: signature ?? (phase === 'signing' ? undefined : prev?.signature),
          }));
        },
      });
      await refreshDevnetState();
      setBanner({
        kind: 'success',
        title,
        detail,
        signature: res.signature,
        explorerUrl: res.explorerUrl,
      });
    } catch (err) {
      setBanner({
        kind: 'error',
        title: controller.signal.aborted ? 'Transaction wait stopped' : 'Action could not be completed',
        detail: err instanceof Error ? err.message : String(err),
      });
    } finally {
      txAbortRef.current = null;
      setTxStatus(null);
      setBusy(false);
    }
  };

  const runPracticeAction = (
    fn: (curr: PracticeState) => PracticeState,
    title: string,
    detail: string
  ) => {
    if (!practiceState) return;
    const next = fn(practiceState);
    setPracticeState(next);
    setBanner({
      kind: 'success',
      title: `Practice mode: ${title}`,
      detail,
      explorerUrl: explorerAddressUrl(DEFAULT_PROGRAM_ID, DEFAULT_DEVNET_RPC),
    });
  };

  const handlers: ActionHandlers = {
    onInitializeRegistry: async () => {
      if (practiceMode) {
        runPracticeAction(
          (s) => ({
            ...s,
            snapshot: {
              ...s.snapshot,
              registry: {
                ...s.snapshot.registry,
                initialized: true,
                authority: PRACTICE_WALLETS.ADMIN,
              },
            },
          }),
          'Registry initialized',
          'Simulated locally in Practice mode.'
        );
        return;
      }
      await runLiveTx(
        'Registry initialized on Solana Devnet',
        'Admin can now approve inspectors.',
        (w, opts) => initializeRegistry(w, DEFAULT_DEVNET_RPC, opts)
      );
    },

    onRegisterSelf: async (role) => {
      if (practiceMode) {
        runPracticeAction(
          (s) => {
            const w = role === 'Farmer' ? PRACTICE_WALLETS.COOP : PRACTICE_WALLETS.BUYER;
            return {
              ...s,
              snapshot: {
                ...s.snapshot,
                actors: {
                  ...s.snapshot.actors,
                  [w]: {
                    pda: deriveActorPda(w).toBase58(),
                    wallet: w,
                    role,
                    active: true,
                    approver: w,
                    registeredAt: Math.floor(Date.now() / 1000),
                  },
                },
              },
            };
          },
          `Registered as ${role === 'Farmer' ? 'Cooperative' : 'Buyer'}`,
          'Simulated locally in Practice mode.'
        );
        return;
      }
      await runLiveTx(
        `Registered as ${role === 'Farmer' ? 'Cooperative' : 'Buyer'}`,
        'Your profile is now saved on Solana Devnet.',
        (w, opts) => registerSelf(w, role, DEFAULT_DEVNET_RPC, opts)
      );
    },

    onApproveVerifier: async (walletAddr) => {
      if (practiceMode) {
        runPracticeAction(
          (s) => ({
            ...s,
            snapshot: {
              ...s.snapshot,
              actors: {
                ...s.snapshot.actors,
                [walletAddr]: {
                  pda: deriveActorPda(walletAddr).toBase58(),
                  wallet: walletAddr,
                  role: 'Verifier',
                  active: true,
                  approver: PRACTICE_WALLETS.ADMIN,
                  registeredAt: Math.floor(Date.now() / 1000),
                },
              },
            },
          }),
          'Inspector approved',
          `Approved ${shortAddress(walletAddr, 6)} locally in Practice mode.`
        );
        return;
      }
      await runLiveTx(
        'Inspector approved',
        `${shortAddress(walletAddr, 6)} can now confirm quality and deliveries on Devnet.`,
        (w, opts) => approveVerifier(w, walletAddr, DEFAULT_DEVNET_RPC, opts)
      );
    },

    onRevokeVerifier: async (walletAddr) => {
      if (practiceMode) {
        runPracticeAction(
          (s) => ({
            ...s,
            snapshot: {
              ...s.snapshot,
              actors: {
                ...s.snapshot.actors,
                [walletAddr]: { ...s.snapshot.actors[walletAddr], active: false },
              },
            },
          }),
          'Inspector revoked',
          'Simulated locally in Practice mode.'
        );
        return;
      }
      await runLiveTx(
        'Inspector revoked',
        `${shortAddress(walletAddr, 6)} can no longer submit new confirmations.`,
        (w, opts) => revokeVerifier(w, walletAddr, DEFAULT_DEVNET_RPC, opts)
      );
    },

    onCreateBatch: async (input) => {
      const nextBatchId = practiceMode
        ? practiceState?.nextBatchId || 102
        : Math.floor(Date.now() / 1000);

      if (practiceMode) {
        const batchPda = deriveBatchPda(PRACTICE_WALLETS.COOP, nextBatchId).toBase58();
        const now = Math.floor(Date.now() / 1000);
        if (input.farmerLabel) {
          setBatchLabels((prev) => ({ ...prev, [batchPda]: { farmerLabel: input.farmerLabel } }));
        }
        runPracticeAction(
          (s) => ({
            ...s,
            nextBatchId: nextBatchId + 1,
            snapshot: {
              ...s.snapshot,
              batches: [
                {
                  pda: batchPda,
                  batchId: nextBatchId,
                  farmer: PRACTICE_WALLETS.COOP,
                  cropType: input.cropType,
                  priceLamports: solToLamports(input.priceSol),
                  priceSol: input.priceSol,
                  bagCount: input.bagCount,
                  bagWeightKg: input.bagWeightKg,
                  totalWeightKg: input.bagCount * input.bagWeightKg,
                  harvestDate: input.harvestDateSec,
                  location: input.location,
                  grade: input.gradeClaim,
                  moistureNote: input.moistureNote,
                  farmerEvidenceHash: input.evidenceHex,
                  farmerEvidenceType: input.evidenceType,
                  farmerEvidenceAt: now,
                  verifier: null,
                  attestedGrade: '',
                  attestedMoistureNote: '',
                  verifierEvidenceHash: '0'.repeat(64),
                  verifierEvidenceType: 'Pdf',
                  verifierAttestedAt: null,
                  stage: 'Created',
                  createdAt: now,
                },
                ...s.snapshot.batches,
              ],
            },
          }),
          `Batch #${nextBatchId} created`,
          'Simulated locally in Practice mode. Switch to Inspector next.'
        );
        setSelectedBatchPda(batchPda);
        return;
      }

      await runLiveTx(
        `Batch #${nextBatchId} recorded on Solana Devnet`,
        'An approved inspector can now confirm crop quality for this batch.',
        async (w, opts) => {
          const res = await createBatch(
            w,
            {
              batchId: nextBatchId,
              cropType: input.cropType,
              priceSol: input.priceSol,
              bagCount: input.bagCount,
              bagWeightKg: input.bagWeightKg,
              harvestDateSec: input.harvestDateSec,
              location: input.location,
              gradeClaim: input.gradeClaim,
              moistureNote: input.moistureNote,
              evidenceHex: input.evidenceHex,
              evidenceType: input.evidenceType,
            },
            DEFAULT_DEVNET_RPC,
            opts
          );
          if (input.farmerLabel || input.evidenceFileName) {
            setBatchLabels(
              saveBatchLabel(res.batchPda, {
                farmerLabel: input.farmerLabel || undefined,
                farmerEvidenceLabel: input.evidenceFileName,
              })
            );
          }
          setSelectedBatchPda(res.batchPda);
          return res;
        }
      );
    },

    onAttestBatch: async (batchPda, input) => {
      if (practiceMode) {
        const now = Math.floor(Date.now() / 1000);
        runPracticeAction(
          (s) => ({
            ...s,
            snapshot: {
              ...s.snapshot,
              batches: s.snapshot.batches.map((b) =>
                b.pda === batchPda
                  ? {
                      ...b,
                      verifier: PRACTICE_WALLETS.INSPECTOR,
                      attestedGrade: input.attestedGrade,
                      attestedMoistureNote: input.attestedMoistureNote,
                      verifierEvidenceHash: input.evidenceHex,
                      verifierEvidenceType: input.evidenceType,
                      verifierAttestedAt: now,
                      stage: 'Verified',
                    }
                  : b
              ),
            },
          }),
          'Quality confirmed',
          'Simulated locally in Practice mode. Switch to Buyer next.'
        );
        return;
      }

      await runLiveTx(
        'Batch quality confirmed on Devnet',
        'A Buyer can now lock SOL into the escrow vault for this batch.',
        (w, opts) =>
          attestBatch(
            w,
            batchPda,
            {
              attestedGrade: input.attestedGrade,
              attestedMoistureNote: input.attestedMoistureNote,
              evidenceHex: input.evidenceHex,
              evidenceType: input.evidenceType,
            },
            DEFAULT_DEVNET_RPC,
            opts
          )
      );
    },

    onFundEscrow: async (batchPda, input) => {
      if (practiceMode) {
        const batch = practiceState?.snapshot.batches.find((b) => b.pda === batchPda);
        if (!batch) return;
        const orderPda = deriveOrderPda(batchPda).toBase58();
        const vaultPda = deriveVaultPda(orderPda).toBase58();
        const lamports = solToLamports(input.amountSol);
        runPracticeAction(
          (s) => ({
            ...s,
            snapshot: {
              ...s.snapshot,
              batches: s.snapshot.batches.map((b) =>
                b.pda === batchPda ? { ...b, stage: 'EscrowFunded' } : b
              ),
              orders: {
                ...s.snapshot.orders,
                [batchPda]: {
                  pda: orderPda,
                  vaultPda,
                  batchPda,
                  farmer: batch.farmer,
                  buyer: PRACTICE_WALLETS.BUYER,
                  amountLamports: lamports,
                  amountSol: input.amountSol,
                  vaultLamports: lamports,
                  vaultSol: input.amountSol,
                  deliveryDeadline: input.deliveryDeadlineSec,
                  acceptanceWindowSecs: input.acceptanceWindowSecs,
                  deliveryAttested: false,
                  deliveryAttestedAt: null,
                  deliveryVerifier: null,
                  disputed: false,
                  settled: false,
                  settledAt: null,
                },
              },
            },
          }),
          'Payment locked in escrow vault',
          'Simulated locally in Practice mode. Switch to Inspector to confirm delivery.'
        );
        return;
      }

      await runLiveTx(
        'Payment locked in escrow vault on Devnet',
        'SOL stays locked in the escrow vault until delivery is confirmed.',
        (w, opts) => fundEscrow(w, batchPda, input, DEFAULT_DEVNET_RPC, opts)
      );
    },

    onAttestDelivery: async (batchPda) => {
      if (practiceMode) {
        const now = Math.floor(Date.now() / 1000);
        runPracticeAction(
          (s) => ({
            ...s,
            snapshot: {
              ...s.snapshot,
              batches: s.snapshot.batches.map((b) =>
                b.pda === batchPda ? { ...b, stage: 'DeliveryAttested' } : b
              ),
              orders: {
                ...s.snapshot.orders,
                [batchPda]: {
                  ...s.snapshot.orders[batchPda],
                  deliveryAttested: true,
                  deliveryAttestedAt: now,
                  deliveryVerifier: PRACTICE_WALLETS.INSPECTOR,
                },
              },
            },
          }),
          'Delivery confirmed',
          'Simulated locally in Practice mode. Switch to Buyer to release payment.'
        );
        return;
      }

      await runLiveTx(
        'Delivery confirmed on Devnet',
        'The buyer waiting period has started.',
        (w, opts) => attestDelivery(w, batchPda, DEFAULT_DEVNET_RPC, opts)
      );
    },

    onAcceptDelivery: async (batchPda, farmerWallet) => {
      if (practiceMode) {
        const now = Math.floor(Date.now() / 1000);
        runPracticeAction(
          (s) => ({
            ...s,
            snapshot: {
              ...s.snapshot,
              batches: s.snapshot.batches.map((b) =>
                b.pda === batchPda ? { ...b, stage: 'Paid' } : b
              ),
              orders: {
                ...s.snapshot.orders,
                [batchPda]: {
                  ...s.snapshot.orders[batchPda],
                  vaultLamports: 0,
                  vaultSol: 0,
                  settled: true,
                  settledAt: now,
                },
              },
            },
          }),
          'Receipt confirmed & cooperative paid',
          'Simulated locally in Practice mode.'
        );
        return;
      }

      await runLiveTx(
        'Receipt confirmed — SOL released to cooperative',
        'Escrow payout completed on Solana Devnet.',
        (w, opts) => acceptDelivery(w, batchPda, farmerWallet, DEFAULT_DEVNET_RPC, opts)
      );
    },

    onSettleOrder: async (batchPda, farmerWallet) => {
      if (practiceMode) {
        const now = Math.floor(Date.now() / 1000);
        runPracticeAction(
          (s) => ({
            ...s,
            snapshot: {
              ...s.snapshot,
              batches: s.snapshot.batches.map((b) =>
                b.pda === batchPda ? { ...b, stage: 'Paid' } : b
              ),
              orders: {
                ...s.snapshot.orders,
                [batchPda]: {
                  ...s.snapshot.orders[batchPda],
                  vaultLamports: 0,
                  vaultSol: 0,
                  settled: true,
                  settledAt: now,
                },
              },
            },
          }),
          'Payment released after waiting period',
          'Simulated locally in Practice mode.'
        );
        return;
      }

      await runLiveTx(
        'Payment released to cooperative on Devnet',
        'Escrow vault settled after the waiting period ended.',
        (w, opts) => settleOrder(w, batchPda, farmerWallet, DEFAULT_DEVNET_RPC, opts)
      );
    },

    onRefundBuyer: async (batchPda) => {
      if (practiceMode) {
        runPracticeAction(
          (s) => {
            const nextOrders = { ...s.snapshot.orders };
            delete nextOrders[batchPda];
            return {
              ...s,
              snapshot: {
                ...s.snapshot,
                batches: s.snapshot.batches.map((b) =>
                  b.pda === batchPda ? { ...b, stage: 'Verified' } : b
                ),
                orders: nextOrders,
              },
            };
          },
          'Buyer refunded',
          'Simulated locally in Practice mode.'
        );
        return;
      }

      await runLiveTx(
        'Escrow refunded to buyer on Devnet',
        'SOL was returned from the escrow vault.',
        (w, opts) => refundBuyer(w, batchPda, DEFAULT_DEVNET_RPC, opts)
      );
    },

    onRaiseDispute: async (batchPda) => {
      if (practiceMode) {
        runPracticeAction(
          (s) => ({
            ...s,
            snapshot: {
              ...s.snapshot,
              orders: {
                ...s.snapshot.orders,
                [batchPda]: { ...s.snapshot.orders[batchPda], disputed: true },
              },
            },
          }),
          'Dispute opened',
          'Simulated locally in Practice mode. Switch to Admin to resolve.'
        );
        return;
      }

      await runLiveTx(
        'Dispute opened on Devnet',
        'Escrow vault funds remain locked until the Admin resolves the dispute.',
        (w, opts) => raiseDispute(w, batchPda, DEFAULT_DEVNET_RPC, opts)
      );
    },

    onResolveDispute: async (batchPda, farmerWallet, buyerWallet, payFarmer) => {
      if (practiceMode) {
        const now = Math.floor(Date.now() / 1000);
        runPracticeAction(
          (s) => ({
            ...s,
            snapshot: {
              ...s.snapshot,
              batches: s.snapshot.batches.map((b) =>
                b.pda === batchPda ? { ...b, stage: payFarmer ? 'Paid' : 'Verified' } : b
              ),
              orders: {
                ...s.snapshot.orders,
                [batchPda]: {
                  ...s.snapshot.orders[batchPda],
                  vaultLamports: 0,
                  vaultSol: 0,
                  settled: true,
                  settledAt: now,
                },
              },
            },
          }),
          payFarmer ? 'Dispute resolved: paid cooperative' : 'Dispute resolved: refunded buyer',
          'Simulated locally in Practice mode.'
        );
        return;
      }

      await runLiveTx(
        payFarmer ? 'Dispute resolved — paid cooperative' : 'Dispute resolved — refunded buyer',
        'Decision recorded and escrow vault released on Solana Devnet.',
        (w, opts) =>
          resolveDispute(
            w,
            batchPda,
            farmerWallet,
            buyerWallet,
            payFarmer,
            DEFAULT_DEVNET_RPC,
            opts
          )
      );
    },

    onOpenWalletModal: openWalletModal,
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <header className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedRole(null)}
            className="group min-h-[48px] px-2 py-2 flex items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 rounded-xl transition-transform duration-200 active:scale-[0.98]"
          >
            <HarvestRailLogo size={36} />
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              HarvestRail
            </span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 cursor-pointer select-none transition-colors duration-200">
              <input
                type="checkbox"
                checked={practiceMode}
                onChange={(e) => togglePracticeMode(e.target.checked)}
                className="w-4 h-4 accent-emerald-700 dark:accent-emerald-500 rounded"
              />
              <span>Practice mode</span>
            </label>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="group min-h-[48px] px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 transition-all duration-200 active:scale-[0.98]"
            >
              {darkMode ? (
                <Sun
                  className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:rotate-45"
                  aria-hidden="true"
                />
              ) : (
                <Moon
                  className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:-rotate-12"
                  aria-hidden="true"
                />
              )}
              <span className="hidden sm:inline">{darkMode ? 'Light mode' : 'Dark mode'}</span>
            </button>

            {!practiceMode && (
              <button
                type="button"
                onClick={refreshDevnetState}
                disabled={loadingChain}
                aria-label="Refresh Devnet state"
                className="min-h-[48px] px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 transition-colors"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loadingChain ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          {practiceMode ? (
            <div className="flex items-center gap-2 min-h-[48px] text-sm font-medium text-slate-800 dark:text-slate-100">
              <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" aria-hidden="true" />
              <span className="break-words">
                Connected:{' '}
                <span className="font-mono">
                  {activeWalletAddress ? shortAddress(activeWalletAddress, 4) : 'Demo'}
                </span>{' '}
                on Devnet (Practice mode)
              </span>
            </div>
          ) : connectedWallet ? (
            <>
              <div className="flex flex-wrap items-center gap-2 min-h-[48px] text-sm font-medium text-slate-900 dark:text-slate-100">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isWrongNetwork ? 'bg-red-600' : 'bg-emerald-600'
                  }`}
                  aria-hidden="true"
                />
                <span className="break-words">
                  Connected:{' '}
                  <span className="font-mono">
                    {shortAddress(connectedWallet.publicKey.toBase58(), 4)}
                  </span>{' '}
                  on {networkDisplayLabel(walletNetwork)}
                </span>
                {walletBalanceSol !== null && !isWrongNetwork && (
                  <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 tabular-nums">
                    ({walletBalanceSol.toFixed(3)} SOL)
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleDisconnectWallet}
                className="w-full sm:w-auto min-h-[48px] px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shrink-0"
              >
                Disconnect
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 min-h-[48px] text-sm text-slate-600 dark:text-slate-300">
                <span>Not connected · Network: Solana Devnet</span>
              </div>
              <button
                type="button"
                onClick={openWalletModal}
                className="w-full sm:w-auto min-h-[48px] px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 rounded-xl inline-flex items-center justify-center gap-2 transition-colors shrink-0"
              >
                <Wallet className="w-4 h-4" aria-hidden="true" />
                <span>Connect wallet</span>
              </button>
            </>
          )}
        </div>
      </div>

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {!IDL_STATUS.valid && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 text-sm text-red-900 dark:text-red-200 flex items-start gap-4"
          >
            <AlertTriangle className="w-5 h-5 text-red-700 dark:text-red-400 shrink-0 mt-1" aria-hidden="true" />
            <div className="space-y-2">
              <p className="font-bold">Program setup incomplete</p>
              <p>{IDL_STATUS.reason}</p>
            </div>
          </div>
        )}

        {isWrongNetwork && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 text-sm text-red-950 dark:text-red-200 flex items-start gap-4"
          >
            <AlertTriangle className="w-5 h-5 text-red-700 dark:text-red-400 shrink-0 mt-1" aria-hidden="true" />
            <div className="space-y-2">
              <p className="font-bold">Wrong wallet network: {networkDisplayLabel(walletNetwork)}</p>
              <p>
                HarvestRail runs on <strong>Solana Devnet</strong>. Open your wallet extension settings, switch to Solana Devnet, and reconnect before submitting transactions.
              </p>
            </div>
          </div>
        )}

        {!practiceMode && connectedWallet && !isWrongNetwork && walletBalanceSol !== null && walletBalanceSol < 0.02 && (
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <span className="tabular-nums">
              Low Devnet balance ({walletBalanceSol.toFixed(4)} SOL). Request free Devnet SOL to cover fees or escrow.
            </span>
            <a
              href="https://faucet.solana.com"
              target="_blank"
              rel="noreferrer"
              className="min-h-[48px] px-4 py-2 font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl inline-flex items-center justify-center gap-2 shrink-0"
            >
              <span>Open Devnet Faucet</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
        )}

        {busy && (
          <div
            role="status"
            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-sm text-slate-900 dark:text-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-4 min-w-0">
              <Loader2
                className="w-5 h-5 text-emerald-700 dark:text-emerald-400 animate-spin shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1 min-w-0">
                <p className="font-semibold">
                  {txStatus?.phase === 'confirming'
                    ? 'Confirming transaction on Solana Devnet...'
                    : 'Waiting for wallet approval...'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {txStatus?.phase === 'confirming'
                    ? 'Transaction sent via Devnet RPC — usually confirms within 1–3 seconds.'
                    : 'Check your wallet extension popup (click its icon in your browser toolbar if it did not open automatically).'}
                </p>
                {txStatus?.signature && (
                  <a
                    href={explorerTxUrl(txStatus.signature, DEFAULT_DEVNET_RPC)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline pt-1"
                  >
                    <span>View pending transaction on Devnet Explorer</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => txAbortRef.current?.abort()}
              className="w-full sm:w-auto min-h-[48px] px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl shrink-0"
            >
              Cancel
            </button>
          </div>
        )}

        {banner.kind !== 'idle' && (
          <div
            role="status"
            className={`hr-slide-down p-4 rounded-2xl border flex items-start justify-between gap-4 ${
              banner.kind === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100'
                : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-950 dark:text-red-100'
            }`}
          >
            <div className="flex items-start gap-4 min-w-0">
              {banner.kind === 'success' ? (
                <CheckCircle2
                  className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-1"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className="w-5 h-5 text-red-700 dark:text-red-400 shrink-0 mt-1"
                  aria-hidden="true"
                />
              )}
              <div className="space-y-2 text-sm min-w-0">
                <p className="font-bold">{banner.title}</p>
                <p className="text-sm opacity-90 break-words">{banner.detail}</p>
                {banner.kind === 'success' && (
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    {banner.signature && (
                      <span className="font-mono text-xs bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-lg px-2 py-2">
                        {shortAddress(banner.signature, 8)}
                      </span>
                    )}
                    <a
                      href={banner.explorerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[48px] px-4 py-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-xl hover:bg-emerald-100 dark:hover:bg-emerald-950 inline-flex items-center gap-2"
                    >
                      <span>View on Solana Devnet Explorer</span>
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBanner({ kind: 'idle' })}
              aria-label="Dismiss notification"
              className="min-h-[48px] min-w-[48px] p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 inline-flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        )}

        <div key={selectedRole ?? 'landing'} className="hr-fade-up">
          {!selectedRole ? (
            <RoleLanding
              onSelectRole={(r) => setSelectedRole(r)}
              batchCount={activeSnapshot.batches.length}
              registryInitialized={activeSnapshot.registry.initialized}
            />
          ) : (
            <RoleViews
              role={selectedRole}
              snapshot={activeSnapshot}
              selectedBatchPda={selectedBatchPda}
              onSelectBatchPda={setSelectedBatchPda}
              connectedWallet={activeWalletAddress}
              connectedProfile={activeProfile}
              batchLabels={batchLabels}
              isPracticeMode={practiceMode}
              busy={busy}
              onBackToRoles={() => setSelectedRole(null)}
              handlers={handlers}
            />
          )}
        </div>

        <aside
          aria-label="Record scope disclosure"
          className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300"
        >
          <Info className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-1" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>What this records:</strong> who confirmed what, when, and that SOL payment is locked in the escrow vault until delivery.{' '}
            <strong>What it does not prove:</strong> the physical quality of the crop.
          </p>
        </aside>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-6 px-4 sm:px-6 lg:px-8">
        <div className="w-full max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
          <div className="space-y-2 min-w-0">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              HarvestRail · Solana Devnet
            </p>
            <p className="break-all">
              Program ID:{' '}
              <code className="font-mono text-slate-800 dark:text-slate-200">
                {PROGRAM_ID.toBase58()}
              </code>
            </p>
          </div>

          <a
            href={explorerAddressUrl(DEFAULT_PROGRAM_ID, DEFAULT_DEVNET_RPC)}
            target="_blank"
            rel="noreferrer"
            className="min-h-[48px] px-4 py-2 inline-flex items-center justify-center gap-2 font-semibold text-emerald-700 dark:text-emerald-400 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:border-emerald-600 dark:hover:border-emerald-500 shrink-0"
          >
            <span>Inspect Program on Solana Devnet Explorer</span>
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </footer>

      {walletModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wallet-dialog-title"
          className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="hr-fade-up w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 id="wallet-dialog-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Connect Solana Devnet Wallet
              </h2>
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
                aria-label="Close wallet dialog"
                className="min-h-[48px] min-w-[48px] p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-200"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {walletOptions.length > 0 ? (
              <div className="space-y-2">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Make sure your wallet network is set to <strong>Solana Devnet</strong>.
                </p>
                {walletOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={busy}
                    onClick={() => handleConnectWallet(opt)}
                    className="w-full min-h-[48px] px-4 py-2 text-sm font-semibold text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border border-slate-200 dark:border-slate-700 hover:border-emerald-600 dark:hover:border-emerald-500 rounded-xl flex items-center justify-between transition-colors"
                  >
                    <span>{opt.name}</span>
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      Connect
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4 text-sm text-slate-700 dark:text-slate-300">
                <p>
                  No Solana wallet detected — install{' '}
                  <a
                    href="https://phantom.app/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-emerald-700 dark:text-emerald-400 underline"
                  >
                    Phantom
                  </a>{' '}
                  or{' '}
                  <a
                    href="https://solflare.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-emerald-700 dark:text-emerald-400 underline"
                  >
                    Solflare
                  </a>{' '}
                  and switch it to Devnet.
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Or turn on Practice mode in the header to test the full flow locally.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
