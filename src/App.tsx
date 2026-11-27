import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  ActorRole,
  AttestBatchInput,
  BatchStage,
  CreateBatchInput,
  ExecutionOptions,
  HarvestError,
  ProtocolState,
  SEEDED_WALLETS,
  acceptDelivery,
  approveVerifier,
  attestBatch,
  attestDelivery,
  computeMetrics,
  createBatch,
  createInitialState,
  filterBatches,
  fundEscrow,
  registerSelf,
  revokeVerifier,
  settleOrder,
} from './lib/protocol';
import { DEFAULT_DEVNET_RPC, explorerTxUrl, LAMPORTS_PER_SOL } from './lib/solanaRpc';
import { shortAddress } from './lib/crypto';
import { NavSection, Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { PassportDetail } from './components/PassportDetail';
import {
  AdminDesk,
  BuyerDesk,
  ContractView,
  FarmerDesk,
  VerifierDesk,
} from './components/RoleDesks';
import { WalletModal } from './components/WalletModal';

const STORAGE_KEY = 'harvestrail_protocol_state_v2';

type BannerState =
  | { kind: 'idle' }
  | {
      kind: 'success';
      title: string;
      detail: string;
      signature?: string;
      onChainDevnet?: boolean;
    }
  | { kind: 'error'; title: string; detail: string };

const STAGE_FILTERS: { id: BatchStage | 'All'; label: string }[] = [
  { id: 'All', label: 'All Batches' },
  { id: 'Created', label: 'Created' },
  { id: 'Verified', label: 'Verified' },
  { id: 'EscrowFunded', label: 'Escrow Funded' },
  { id: 'DeliveryAttested', label: 'Delivery Attested' },
  { id: 'Paid', label: 'Paid' },
];

export default function App() {
  const [state, setState] = useState<ProtocolState | null>(null);
  const [activeWallet, setActiveWallet] = useState<string>(SEEDED_WALLETS.FARMER_MUSA);
  const [activeSection, setActiveSection] = useState<NavSection>('ledger');
  const [selectedBatchPda, setSelectedBatchPda] = useState<string>('');
  const [stageFilter, setStageFilter] = useState<BatchStage | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [broadcastToDevnet, setBroadcastToDevnet] = useState(false);
  const [rpcUrl, setRpcUrl] = useState(DEFAULT_DEVNET_RPC);
  const [copiedSigKey, setCopiedSigKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerState>({ kind: 'idle' });

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as ProtocolState;
          if (parsed && Array.isArray(parsed.batches) && parsed.registry) {
            if (!cancelled) {
              setState(parsed);
              setSelectedBatchPda(parsed.batches[0]?.pda || '');
            }
            return;
          }
        }
      } catch {
        // Fallback to clean seeded state
      }
      const seeded = await createInitialState();
      if (!cancelled) {
        setState(seeded);
        setSelectedBatchPda(seeded.batches[0]?.pda || '');
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistState = (next: ProtocolState) => {
    setState(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const runAction = async (
    title: string,
    executor: (current: ProtocolState) => Promise<ProtocolState>,
    onSuccess?: (next: ProtocolState) => void
  ) => {
    if (!state) return;
    try {
      const next = await executor(state);
      persistState(next);
      const latestTx = next.transactions[0];
      setBanner({
        kind: 'success',
        title,
        detail: latestTx?.summary || 'Instruction confirmed.',
        signature: latestTx?.signature,
        onChainDevnet: latestTx?.onChainDevnet,
      });
      onSuccess?.(next);
    } catch (err) {
      const detail =
        err instanceof HarvestError
          ? `${err.code}: ${err.message}`
          : err instanceof Error
          ? err.message
          : 'Transaction failed.';
      setBanner({
        kind: 'error',
        title: `${title} Rejected`,
        detail,
      });
    }
  };

  const handleResetDemo = async () => {
    const fresh = await createInitialState();
    persistState(fresh);
    setActiveWallet(SEEDED_WALLETS.FARMER_MUSA);
    setSelectedBatchPda(fresh.batches[0]?.pda || '');
    setStageFilter('All');
    setSearchQuery('');
    setBanner({
      kind: 'success',
      title: 'Demo Ledger Reset',
      detail: 'Restored seeded Kaduna, Zaria, and Gusau maize batches.',
    });
  };

  const metrics = useMemo(
    () =>
      state
        ? computeMetrics(state)
        : { totalMaizeKg: 0, verifiedBatches: 0, lockedEscrowSol: 0, settledPayoutSol: 0 },
    [state]
  );

  const visibleBatches = useMemo(
    () => (state ? filterBatches(state.batches, stageFilter, searchQuery) : []),
    [state, stageFilter, searchQuery]
  );

  if (!state) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm font-medium text-slate-600">Loading HarvestRail ledger...</div>
      </div>
    );
  }

  const activeActor = state.actors[activeWallet];
  const isAdmin = activeWallet === state.registry.authority;
  const activeActorSummary = isAdmin
    ? 'Registry Admin'
    : activeActor
    ? `${activeActor.role}: ${activeActor.displayName} · ${(
        activeActor.balanceLamports / LAMPORTS_PER_SOL
      ).toFixed(4)} SOL`
    : shortAddress(activeWallet, 5);

  const selectedBatch =
    visibleBatches.find((b) => b.pda === selectedBatchPda) ||
    state.batches.find((b) => b.pda === selectedBatchPda) ||
    visibleBatches[0] ||
    state.batches[0];

  const execOptions: ExecutionOptions = {
    broadcastToDevnet,
    rpcUrl,
  };

  const copySignature = (key: string, sig: string) => {
    navigator.clipboard?.writeText(sig);
    setCopiedSigKey(key);
    window.setTimeout(() => {
      setCopiedSigKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleCreateBatch = async (input: CreateBatchInput) => {
    await runAction(
      'Create Maize Batch',
      (cur) => createBatch(cur, activeWallet, input, Math.floor(Date.now() / 1000), execOptions),
      (next) => {
        setSelectedBatchPda(next.batches[0]?.pda || '');
        setActiveSection('ledger');
      }
    );
  };

  const handleAttestBatch = async (batchPda: string, input: AttestBatchInput) => {
    await runAction(
      'Attest Batch Quality',
      (cur) =>
        attestBatch(
          cur,
          activeWallet,
          batchPda,
          input,
          Math.floor(Date.now() / 1000),
          execOptions
        ),
      () => {
        setSelectedBatchPda(batchPda);
        setActiveSection('ledger');
      }
    );
  };

  const handleFundEscrow = async (
    batchPda: string,
    amountSol: number,
    deadlineHours: number,
    windowSecs: number
  ) => {
    const nowSec = Math.floor(Date.now() / 1000);
    await runAction(
      'Fund SOL Escrow',
      (cur) =>
        fundEscrow(
          cur,
          activeWallet,
          batchPda,
          amountSol,
          nowSec + Math.round(deadlineHours * 3600),
          windowSecs,
          nowSec,
          execOptions
        ),
      () => {
        setSelectedBatchPda(batchPda);
        setActiveSection('ledger');
      }
    );
  };

  const handleAttestDelivery = async (batchPda: string) => {
    await runAction('Attest Delivery', (cur) =>
      attestDelivery(cur, activeWallet, batchPda, Math.floor(Date.now() / 1000), execOptions)
    );
  };

  const handleAcceptDelivery = async (batchPda: string) => {
    await runAction('Accept Delivery & Pay Farmer', (cur) =>
      acceptDelivery(
        cur,
        activeWallet,
        batchPda,
        undefined,
        Math.floor(Date.now() / 1000),
        execOptions
      )
    );
  };

  const handleSettleOrder = async (batchPda: string) => {
    await runAction('Settle Escrow Order', (cur) =>
      settleOrder(cur, activeWallet, batchPda, Math.floor(Date.now() / 1000), execOptions)
    );
  };

  const handleRegisterActor = async (
    wallet: string,
    displayName: string,
    role: ActorRole,
    secretKeyJson?: string
  ) => {
    await runAction(
      'Register Actor',
      (cur) =>
        registerSelf(
          cur,
          wallet,
          displayName,
          role,
          Math.floor(Date.now() / 1000),
          secretKeyJson,
          execOptions
        ),
      () => {
        setActiveWallet(wallet);
      }
    );
  };

  const handleApproveVerifier = async (wallet: string, displayName: string) => {
    await runAction('Approve Verifier', (cur) =>
      approveVerifier(
        cur,
        activeWallet,
        wallet,
        displayName,
        Math.floor(Date.now() / 1000),
        execOptions
      )
    );
  };

  const handleRevokeVerifier = async (wallet: string) => {
    await runAction('Revoke Verifier', (cur) =>
      revokeVerifier(cur, activeWallet, wallet, Math.floor(Date.now() / 1000), execOptions)
    );
  };

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-900 flex">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        activeWallet={activeWallet}
        adminWallet={state.registry.authority}
        actors={state.actors}
        adminBalanceLamports={state.adminBalanceLamports}
        onSwitchWallet={(w) => {
          setActiveWallet(w);
          setBanner({ kind: 'idle' });
        }}
        onOpenWalletModal={() => setWalletModalOpen(true)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeSection={activeSection}
          activeActorSummary={activeActorSummary}
          broadcastToDevnet={broadcastToDevnet}
          onOpenNetworkSettings={() => setActiveSection('contract')}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onPrimaryAction={() => setActiveSection('farmer')}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-6">
          {/* Instruction Status Banner */}
          {banner.kind !== 'idle' && (
            <div
              role={banner.kind === 'error' ? 'alert' : 'status'}
              className={`rounded-lg border px-4 py-3 flex items-start justify-between gap-3 text-xs ${
                banner.kind === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-red-50 border-red-200 text-red-950'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {banner.kind === 'success' ? (
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertTriangle
                    className="w-4 h-4 text-red-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold">{banner.title}</p>
                  <p className="text-slate-700">{banner.detail}</p>
                  {banner.kind === 'success' && banner.signature && (
                    banner.onChainDevnet ? (
                      <a
                        href={explorerTxUrl(banner.signature, rpcUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono font-medium text-emerald-800 hover:underline"
                      >
                        <span>Devnet Explorer Sig: {shortAddress(banner.signature, 8)}</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-medium text-emerald-900">
                          Ed25519 Verified (Local): {shortAddress(banner.signature, 8)}
                        </span>
                        <button
                          type="button"
                          onClick={() => copySignature('banner', banner.signature!)}
                          className="inline-flex items-center gap-1 font-medium text-emerald-800 hover:underline"
                        >
                          {copiedSigKey === 'banner' ? (
                            <Check className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>{copiedSigKey === 'banner' ? 'Copied' : 'Copy Sig'}</span>
                        </button>
                      </div>
                    )
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBanner({ kind: 'idle' })}
                aria-label="Dismiss notification"
                className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded hover:bg-black/5 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* PASSPOSTS LEDGER VIEW */}
          {activeSection === 'ledger' && (
            <>
              {/* 4-Column KPI Strip */}
              <section
                aria-label="Supply Chain Metrics"
                className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
              >
                <div className="p-4 sm:p-5">
                  <span className="text-xs font-medium text-slate-500 block">
                    Total Maize Volume
                  </span>
                  <span className="text-2xl font-bold text-slate-900 tabular-nums mt-1 block">
                    {metrics.totalMaizeKg.toLocaleString()} kg
                  </span>
                </div>
                <div className="p-4 sm:p-5">
                  <span className="text-xs font-medium text-slate-500 block">
                    Verified Passports
                  </span>
                  <span className="text-2xl font-bold text-slate-900 tabular-nums mt-1 block">
                    {metrics.verifiedBatches} / {state.batches.length}
                  </span>
                </div>
                <div className="p-4 sm:p-5">
                  <span className="text-xs font-medium text-slate-500 block">
                    Locked in Escrow
                  </span>
                  <span className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-1 block">
                    {metrics.lockedEscrowSol.toFixed(4)} SOL
                  </span>
                </div>
                <div className="p-4 sm:p-5">
                  <span className="text-xs font-medium text-slate-500 block">
                    Settled Farmer Payouts
                  </span>
                  <span className="text-2xl font-bold text-emerald-800 font-mono tabular-nums mt-1 block">
                    {metrics.settledPayoutSol.toFixed(4)} SOL
                  </span>
                </div>
              </section>

              {/* Filter & Search Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  role="group"
                  aria-label="Filter batches by lifecycle stage"
                  className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
                >
                  {STAGE_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStageFilter(f.id)}
                      className={`min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        stageFilter === f.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      aria-label="Search batches"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search batch #, location, farmer"
                      className="w-full min-h-[38px] pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-emerald-700"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    title="Reset Demo Data"
                    className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              {/* Ledger Split Grid */}
              {visibleBatches.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                  <p className="text-sm font-semibold text-slate-900">
                    No maize batches match the current filter.
                  </p>
                  <p className="text-xs text-slate-600">
                    Clear your search filter or create a new maize crop passport from the Farmer Desk.
                  </p>
                  <div className="pt-1 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStageFilter('All');
                        setSearchQuery('');
                      }}
                      className="min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                    >
                      Clear Filters
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSection('farmer')}
                      className="min-h-[38px] px-4 py-2 text-xs font-semibold text-white bg-emerald-800 rounded-md hover:bg-emerald-900"
                    >
                      Create First Batch
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left: Batch List */}
                  <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-700">
                      <span>Passports ({visibleBatches.length})</span>
                      <span>Weight / Stage</span>
                    </div>
                    {visibleBatches.map((batch) => {
                      const order = state.orders[batch.pda];
                      const selected = selectedBatch?.pda === batch.pda;
                      return (
                        <button
                          key={batch.pda}
                          type="button"
                          onClick={() => setSelectedBatchPda(batch.pda)}
                          className={`w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-3 ${
                            selected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                              <span className="font-mono tabular-nums">#{batch.batchId}</span>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="truncate">{batch.location}</span>
                            </div>
                            <div className="text-xs text-slate-600 truncate">
                              {batch.farmerName} · {batch.grade}
                            </div>
                          </div>

                          <div className="text-right shrink-0 space-y-1">
                            <div className="text-xs font-mono font-semibold tabular-nums text-slate-900">
                              {batch.totalWeightKg.toLocaleString()} kg
                            </div>
                            <div
                              className={`text-[11px] font-semibold ${
                                batch.stage === 'Paid'
                                  ? 'text-emerald-800'
                                  : batch.stage === 'EscrowFunded' ||
                                    batch.stage === 'DeliveryAttested'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                              }`}
                            >
                              {batch.stage}
                              {order
                                ? ` · ${(order.amountLamports / LAMPORTS_PER_SOL).toFixed(2)} SOL`
                                : ''}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Right: Selected Passport Detail */}
                  <div className="lg:col-span-8">
                    {selectedBatch && (
                      <PassportDetail
                        batch={selectedBatch}
                        order={state.orders[selectedBatch.pda]}
                        activeWallet={activeWallet}
                        isActiveVerifier={
                          activeActor?.role === 'Verifier' && activeActor.active
                        }
                        hasDevnetTx={state.transactions.some(
                          (t) => t.batchPda === selectedBatch.pda && t.onChainDevnet
                        )}
                        onAttestDelivery={handleAttestDelivery}
                        onAcceptDelivery={handleAcceptDelivery}
                        onSettleOrder={handleSettleOrder}
                      />
                    )}
                  </div>
                </div>
              )}

              {/* Recent Signed Instructions Table */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">
                    Recent Signed Instructions
                  </h2>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {state.transactions.length} recorded
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Instruction</th>
                        <th className="py-2.5 px-4 font-semibold">Summary</th>
                        <th className="py-2.5 px-4 font-semibold">Signer</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Ed25519 Signature</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {state.transactions.slice(0, 8).map((tx) => (
                        <tr key={tx.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-4 font-mono font-medium text-slate-900 whitespace-nowrap">
                            {tx.instruction}
                          </td>
                          <td className="py-2.5 px-4 text-slate-700">{tx.summary}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                            {shortAddress(tx.signer, 4)}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {tx.onChainDevnet ? (
                              <a
                                href={explorerTxUrl(tx.signature, rpcUrl)}
                                target="_blank"
                                rel="noreferrer"
                                className="font-mono text-emerald-800 hover:underline inline-flex items-center gap-1"
                              >
                                <span>Devnet · {shortAddress(tx.signature, 5)}</span>
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              </a>
                            ) : (
                              <div className="inline-flex items-center gap-2">
                                <span className="text-slate-500">
                                  {tx.verifiedEd25519 ? 'Local Only (Not on Explorer)' : 'Local'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => copySignature(tx.id, tx.signature)}
                                  title={tx.signature}
                                  className="font-mono text-slate-800 hover:text-emerald-800 inline-flex items-center gap-1"
                                >
                                  <span>{shortAddress(tx.signature, 5)}</span>
                                  {copiedSigKey === tx.id ? (
                                    <Check className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                                  ) : (
                                    <Copy className="w-3 h-3" aria-hidden="true" />
                                  )}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {activeSection === 'farmer' && (
            <FarmerDesk
              activeActor={activeActor}
              onSwitchToFarmer={() => setActiveWallet(SEEDED_WALLETS.FARMER_MUSA)}
              onCreateBatch={handleCreateBatch}
            />
          )}

          {activeSection === 'verifier' && (
            <VerifierDesk
              state={state}
              activeActor={activeActor}
              onSwitchToVerifier={() => setActiveWallet(SEEDED_WALLETS.VERIFIER_AMINA)}
              onAttestBatch={handleAttestBatch}
              onAttestDelivery={handleAttestDelivery}
            />
          )}

          {activeSection === 'buyer' && (
            <BuyerDesk
              state={state}
              activeWallet={activeWallet}
              activeActor={activeActor}
              onSwitchToBuyer={() => setActiveWallet(SEEDED_WALLETS.BUYER_KANO)}
              onFundEscrow={handleFundEscrow}
              onAcceptDelivery={handleAcceptDelivery}
              onSettleOrder={handleSettleOrder}
            />
          )}

          {activeSection === 'admin' && (
            <AdminDesk
              state={state}
              activeWallet={activeWallet}
              onSwitchToAdmin={() => setActiveWallet(state.registry.authority)}
              onApproveVerifier={handleApproveVerifier}
              onRevokeVerifier={handleRevokeVerifier}
            />
          )}

          {activeSection === 'contract' && (
            <ContractView
              state={state}
              activeWallet={activeWallet}
              broadcastToDevnet={broadcastToDevnet}
              rpcUrl={rpcUrl}
              onToggleBroadcast={setBroadcastToDevnet}
              onChangeRpcUrl={setRpcUrl}
            />
          )}
        </main>
      </div>

      <WalletModal
        open={walletModalOpen}
        onClose={() => setWalletModalOpen(false)}
        onRegisterActor={handleRegisterActor}
      />
    </div>
  );
}
