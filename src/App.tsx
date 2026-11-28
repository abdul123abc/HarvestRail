import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  RefreshCw,
  Sprout,
  Wallet,
  X,
} from 'lucide-react';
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
  solToLamports,
  settleOrder,
  type ChainSnapshot,
  type CropTypeOption,
  type EvidenceType,
} from './lib/programClient';
import {
  DEFAULT_DEVNET_RPC,
  DEFAULT_PROGRAM_ID,
  explorerAddressUrl,
  fetchDevnetBalanceSol,
} from './lib/solanaRpc';
import {
  getAvailableWallets,
  type AnchorCompatibleWallet,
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
      explorerUrl?: string;
    }
  | { kind: 'error'; title: string; detail: string };

const EMPTY_SNAPSHOT: ChainSnapshot = {
  registry: { pda: '', initialized: false, authority: null },
  actors: {},
  batches: [],
  orders: {},
};

export default function App() {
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
  const [banner, setBanner] = useState<BannerState>({ kind: 'idle' });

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
        title: 'Could not read Solana Devnet',
        detail: msg,
      });
    } finally {
      setLoadingChain(false);
    }
  }, [connectedWallet]);

  useEffect(() => {
    refreshDevnetState();
  }, [refreshDevnetState]);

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
        detail: `Using Devnet wallet ${shortAddress(adapter.publicKey.toBase58(), 6)}.`,
      });
    } catch (err) {
      setBanner({
        kind: 'error',
        title: 'Wallet connection failed',
        detail: err instanceof Error ? err.message : 'Could not connect wallet.',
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

  const runLiveTx = async (
    title: string,
    detail: string,
    fn: (wallet: AnchorCompatibleWallet) => Promise<{ signature: string; explorerUrl: string }>
  ) => {
    if (!connectedWallet) {
      openWalletModal();
      return;
    }
    setBusy(true);
    setBanner({ kind: 'idle' });
    try {
      const res = await fn(connectedWallet);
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
        title: 'Action could not be completed',
        detail: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusy(false);
    }
  };

  // Practice mode local simulation handlers (never claim to be on-chain Devnet transactions)
  const runPracticeAction = (fn: (curr: PracticeState) => PracticeState, title: string, detail: string) => {
    if (!practiceState) return;
    const next = fn(practiceState);
    setPracticeState(next);
    setBanner({ kind: 'success', title: `[Practice Mode] ${title}`, detail });
  };

  const handlers: ActionHandlers = {
    onInitializeRegistry: async () => {
      if (practiceMode) {
        runPracticeAction(
          (s) => ({
            ...s,
            snapshot: {
              ...s.snapshot,
              registry: { ...s.snapshot.registry, initialized: true, authority: PRACTICE_WALLETS.ADMIN },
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
        (w) => initializeRegistry(w, DEFAULT_DEVNET_RPC)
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
          `Registered as ${role === 'Farmer' ? 'Cooperative / Farmer' : 'Buyer'}`,
          'Simulated locally in Practice mode.'
        );
        return;
      }
      await runLiveTx(
        `Registered as ${role === 'Farmer' ? 'Cooperative / Farmer' : 'Buyer'}`,
        'Your profile is now saved on Solana Devnet.',
        (w) => registerSelf(w, role, DEFAULT_DEVNET_RPC)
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
        (w) => approveVerifier(w, walletAddr, DEFAULT_DEVNET_RPC)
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
        (w) => revokeVerifier(w, walletAddr, DEFAULT_DEVNET_RPC)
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
        'An approved inspector can now inspect and confirm this batch.',
        async (w) => {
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
            DEFAULT_DEVNET_RPC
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
        (w) =>
          attestBatch(
            w,
            batchPda,
            {
              attestedGrade: input.attestedGrade,
              attestedMoistureNote: input.attestedMoistureNote,
              evidenceHex: input.evidenceHex,
              evidenceType: input.evidenceType,
            },
            DEFAULT_DEVNET_RPC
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
        'Funds stay locked until delivery is confirmed.',
        (w) => fundEscrow(w, batchPda, input, DEFAULT_DEVNET_RPC)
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
        (w) => attestDelivery(w, batchPda, DEFAULT_DEVNET_RPC)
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
        (w) => acceptDelivery(w, batchPda, farmerWallet, DEFAULT_DEVNET_RPC)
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
        'Escrow settled after the waiting period ended.',
        (w) => settleOrder(w, batchPda, farmerWallet, DEFAULT_DEVNET_RPC)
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
        'The batch returned to Inspected status.',
        (w) => refundBuyer(w, batchPda, DEFAULT_DEVNET_RPC)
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
        'Escrow funds remain frozen until the Admin resolves the dispute.',
        (w) => raiseDispute(w, batchPda, DEFAULT_DEVNET_RPC)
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
        'Decision recorded and escrow released on Solana Devnet.',
        (w) =>
          resolveDispute(w, batchPda, farmerWallet, buyerWallet, payFarmer, DEFAULT_DEVNET_RPC)
      );
    },

    onOpenWalletModal: openWalletModal,
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedRole(null)}
            className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 rounded-lg"
          >
            <span className="p-2 rounded-xl bg-emerald-700 text-white shrink-0">
              <Sprout className="w-5 h-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-base font-bold tracking-tight text-slate-900 leading-none">
                HarvestRail
              </span>
              <span className="block text-[11px] font-medium text-slate-600 mt-1">
                {practiceMode ? 'Practice mode (simulated locally)' : 'Solana Devnet'}
              </span>
            </span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={practiceMode}
                onChange={(e) => togglePracticeMode(e.target.checked)}
                className="w-4 h-4 accent-emerald-700 rounded"
              />
              <span>Practice mode</span>
            </label>

            {!practiceMode && (
              <button
                type="button"
                onClick={refreshDevnetState}
                disabled={loadingChain}
                aria-label="Refresh Devnet state"
                className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 inline-flex items-center gap-1.5"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingChain ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}

            {practiceMode ? (
              <span className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl inline-flex items-center">
                Demo wallets active
              </span>
            ) : connectedWallet ? (
              <div className="flex items-center gap-1.5">
                <span className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-800 bg-emerald-50 border border-emerald-200 rounded-xl inline-flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-600" aria-hidden="true" />
                  <span className="font-mono">
                    {shortAddress(connectedWallet.publicKey.toBase58(), 4)}
                  </span>
                  {walletBalanceSol !== null && (
                    <span className="font-semibold text-emerald-800">
                      {walletBalanceSol.toFixed(3)} SOL
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={handleDisconnectWallet}
                  className="min-h-[40px] px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openWalletModal}
                className="min-h-[40px] px-4 py-1.5 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl inline-flex items-center gap-1.5 transition-colors"
              >
                <Wallet className="w-4 h-4" aria-hidden="true" />
                <span>Connect wallet</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6 space-y-6">
        {!IDL_STATUS.valid && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-3"
          >
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold">Program setup incomplete</p>
              <p>{IDL_STATUS.reason}</p>
            </div>
          </div>
        )}

        {practiceMode && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900">
            <strong>Practice mode is ON:</strong> actions below run locally with fictional demo names so you can rehearse the workflow without Devnet SOL. Turn <strong>Practice mode</strong> off to send real Solana Devnet transactions.
          </div>
        )}

        {!practiceMode && connectedWallet && walletBalanceSol !== null && walletBalanceSol < 0.02 && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900 flex flex-wrap items-center justify-between gap-2">
            <span>
              Your Devnet wallet balance is low ({walletBalanceSol.toFixed(4)} SOL). Get free Devnet SOL to pay transaction fees or fund escrow.
            </span>
            <a
              href="https://faucet.solana.com"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-amber-950 underline inline-flex items-center gap-1"
            >
              Open Devnet Faucet
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        )}

        {banner.kind !== 'idle' && (
          <div
            role="status"
            className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
              banner.kind === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-red-50 border-red-200 text-red-950'
            }`}
          >
            <div className="flex items-start gap-3">
              {banner.kind === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="space-y-1 text-sm">
                <p className="font-bold">{banner.title}</p>
                <p className="text-xs sm:text-sm opacity-90">{banner.detail}</p>
                {banner.kind === 'success' && banner.signature && banner.explorerUrl && (
                  <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono bg-white/80 border border-emerald-200 rounded px-2 py-0.5">
                      {shortAddress(banner.signature, 8)}
                    </span>
                    <a
                      href={banner.explorerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-emerald-800 underline inline-flex items-center gap-1"
                    >
                      View on Solana Devnet Explorer
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBanner({ kind: 'idle' })}
              aria-label="Dismiss notification"
              className="p-1.5 rounded-lg hover:bg-black/5 shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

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

        <aside
          aria-label="Record scope disclosure"
          className="p-4 rounded-2xl bg-slate-100 border border-slate-200 flex items-start gap-3 text-xs sm:text-sm text-slate-700"
        >
          <Info className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>What this records:</strong> who claimed what, when, and that payment is locked until delivery.{' '}
            <strong>What it does not prove:</strong> the physical quality of the crop.
          </p>
        </aside>
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 px-4">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-800">
              HarvestRail — Provenance &amp; Escrow Rail for Agricultural Supply Chains
            </p>
            <p className="break-all">
              Program ID:{' '}
              <code className="font-mono text-slate-800">{PROGRAM_ID.toBase58()}</code>
            </p>
          </div>

          <a
            href={explorerAddressUrl(DEFAULT_PROGRAM_ID, DEFAULT_DEVNET_RPC)}
            target="_blank"
            rel="noreferrer"
            className="min-h-[36px] inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:underline shrink-0"
          >
            <span>Inspect Program on Solana Devnet Explorer</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </footer>

      {walletModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wallet-dialog-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="wallet-dialog-title" className="text-lg font-bold text-slate-900">
                Connect Solana Devnet Wallet
              </h2>
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
                aria-label="Close wallet dialog"
                className="p-2 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {walletOptions.length > 0 ? (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-600">
                  Make sure your wallet network is set to <strong>Solana Devnet</strong>.
                </p>
                {walletOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={busy}
                    onClick={() => handleConnectWallet(opt)}
                    className="w-full min-h-[48px] px-4 py-3 text-sm font-semibold text-slate-900 bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-400 rounded-xl flex items-center justify-between transition-colors"
                  >
                    <span>{opt.name}</span>
                    <span className="text-xs font-medium text-emerald-700">Connect</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-3 text-sm text-slate-600">
                <p>
                  No Solana wallet extension was detected in this browser. Install{' '}
                  <a
                    href="https://phantom.app/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-emerald-700 underline"
                  >
                    Phantom
                  </a>{' '}
                  or{' '}
                  <a
                    href="https://solflare.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-emerald-700 underline"
                  >
                    Solflare
                  </a>{' '}
                  and switch it to <strong>Devnet</strong>.
                </p>
                <p className="text-xs text-slate-500">
                  To rehearse the flow locally without a browser wallet, close this window and turn on <strong>Practice mode</strong> in the top bar.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
