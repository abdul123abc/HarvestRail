import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Gavel,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { sha256Hex, shortAddress } from '../lib/crypto';
import type { BatchLocalMetadata } from '../lib/localLabels';
import { DEMO_PREFILL, SAMPLE_COOP_PHOTO_TEXT, SAMPLE_INSPECTION_PDF_TEXT } from '../lib/practiceMode';
import {
  ADMIN_PUBLIC_KEY,
  CROP_TYPES,
  type ChainActorProfile,
  type ChainCropBatch,
  type ChainEscrowOrder,
  type ChainSnapshot,
  type CropTypeOption,
  type EvidenceType,
} from '../lib/programClient';
import { BatchDetailsDrawer } from './BatchDetailsDrawer';
import { BatchProgressBar } from './BatchProgressBar';
import { FileFingerprintTool } from './FileFingerprintTool';
import type { GuidedRole } from './RoleLanding';

export interface ActionHandlers {
  onInitializeRegistry: () => Promise<void>;
  onRegisterSelf: (role: 'Farmer' | 'Buyer') => Promise<void>;
  onApproveVerifier: (wallet: string) => Promise<void>;
  onRevokeVerifier: (wallet: string) => Promise<void>;
  onCreateBatch: (input: {
    farmerLabel: string;
    cropType: CropTypeOption;
    priceSol: number;
    bagCount: number;
    bagWeightKg: number;
    harvestDateSec: number;
    location: string;
    gradeClaim: string;
    moistureNote: string;
    evidenceHex: string;
    evidenceType: EvidenceType;
    evidenceFileName: string;
  }) => Promise<void>;
  onAttestBatch: (
    batchPda: string,
    input: {
      attestedGrade: string;
      attestedMoistureNote: string;
      evidenceHex: string;
      evidenceType: EvidenceType;
      evidenceFileName: string;
    }
  ) => Promise<void>;
  onFundEscrow: (
    batchPda: string,
    input: {
      amountSol: number;
      deliveryDeadlineSec: number;
      acceptanceWindowSecs: number;
    }
  ) => Promise<void>;
  onAttestDelivery: (batchPda: string) => Promise<void>;
  onAcceptDelivery: (batchPda: string, farmerWallet: string) => Promise<void>;
  onSettleOrder: (batchPda: string, farmerWallet: string) => Promise<void>;
  onRefundBuyer: (batchPda: string) => Promise<void>;
  onRaiseDispute: (batchPda: string) => Promise<void>;
  onResolveDispute: (
    batchPda: string,
    farmerWallet: string,
    buyerWallet: string,
    payFarmer: boolean
  ) => Promise<void>;
  onOpenWalletModal: () => void;
}

interface RoleViewsProps {
  role: GuidedRole;
  snapshot: ChainSnapshot;
  selectedBatchPda: string;
  onSelectBatchPda: (pda: string) => void;
  connectedWallet: string | null;
  connectedProfile: ChainActorProfile | null;
  batchLabels: Record<string, BatchLocalMetadata>;
  isPracticeMode: boolean;
  busy: boolean;
  onBackToRoles: () => void;
  handlers: ActionHandlers;
}

const ROLE_TITLES: Record<GuidedRole, string> = {
  cooperative: 'Cooperative or field agent',
  inspector: 'Inspector',
  buyer: 'Buyer',
  admin: 'Admin',
};

function formatCountdown(secondsLeft: number): string {
  if (secondsLeft <= 0) return '0s (Finished)';
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${mins % 60}m`;
  }
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export const RoleViews: React.FC<RoleViewsProps> = ({
  role,
  snapshot,
  selectedBatchPda,
  onSelectBatchPda,
  connectedWallet,
  connectedProfile,
  batchLabels,
  isPracticeMode,
  busy,
  onBackToRoles,
  handlers,
}) => {
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [copiedWallet, setCopiedWallet] = useState(false);

  // Cooperative batch form state
  const [showCreateForm, setShowCreateForm] = useState(snapshot.batches.length === 0);
  const [farmerLabel, setFarmerLabel] = useState('');
  const [cropType, setCropType] = useState<CropTypeOption>('Maize');
  const [priceSol, setPriceSol] = useState('0.05');
  const [bagCount, setBagCount] = useState('40');
  const [bagWeightKg, setBagWeightKg] = useState('50');
  const [harvestDateStr, setHarvestDateStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState('');
  const [gradeClaim, setGradeClaim] = useState('');
  const [moistureNote, setMoistureNote] = useState('');
  const [coopEvidenceHex, setCoopEvidenceHex] = useState('');
  const [coopEvidenceType, setCoopEvidenceType] = useState<EvidenceType>('Photo');
  const [coopEvidenceName, setCoopEvidenceName] = useState('');

  // Inspector form state
  const [attestedGrade, setAttestedGrade] = useState('Grade A Confirmed');
  const [attestedMoistureNote, setAttestedMoistureNote] = useState('12.2% digital meter');
  const [inspEvidenceHex, setInspEvidenceHex] = useState('');
  const [inspEvidenceType, setInspEvidenceType] = useState<EvidenceType>('Pdf');
  const [inspEvidenceName, setInspEvidenceName] = useState('');

  // Buyer escrow form state
  const [escrowSol, setEscrowSol] = useState('0.05');
  const [deadlinePresetSecs, setDeadlinePresetSecs] = useState(2 * 86400);
  const [acceptanceWindowSecs, setAcceptanceWindowSecs] = useState(30);

  // Admin verifier form state
  const [verifierInput, setVerifierInput] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const selectedBatch: ChainCropBatch | undefined =
    snapshot.batches.find((b) => b.pda === selectedBatchPda) || snapshot.batches[0];
  const selectedOrder: ChainEscrowOrder | undefined = selectedBatch
    ? snapshot.orders[selectedBatch.pda]
    : undefined;
  const selectedFarmerLabel = selectedBatch
    ? batchLabels[selectedBatch.pda]?.farmerLabel
    : undefined;

  useEffect(() => {
    if (selectedBatch) {
      setEscrowSol(selectedBatch.priceSol.toFixed(4));
    }
  }, [selectedBatch?.pda, selectedBatch?.priceSol]);

  const handlePrefillDemoScript = async () => {
    const demoFingerprint = await sha256Hex(SAMPLE_COOP_PHOTO_TEXT);
    setFarmerLabel(DEMO_PREFILL.farmerLabel);
    setCropType(DEMO_PREFILL.cropType);
    setPriceSol(DEMO_PREFILL.priceSol);
    setBagCount(DEMO_PREFILL.bagCount);
    setBagWeightKg(DEMO_PREFILL.bagWeightKg);
    setLocation(DEMO_PREFILL.location);
    setGradeClaim(DEMO_PREFILL.gradeClaim);
    setMoistureNote(DEMO_PREFILL.moistureNote);
    setCoopEvidenceHex(demoFingerprint);
    setCoopEvidenceType('Photo');
    setCoopEvidenceName('sample_harvest_bags.jpg');
    setShowCreateForm(true);
  };

  const handleUseDemoInspection = async () => {
    const demoFingerprint = await sha256Hex(SAMPLE_INSPECTION_PDF_TEXT);
    setAttestedGrade(DEMO_PREFILL.attestedGrade);
    setAttestedMoistureNote(DEMO_PREFILL.attestedMoistureNote);
    setInspEvidenceHex(demoFingerprint);
    setInspEvidenceType('Pdf');
    setInspEvidenceName('sample_inspection_report.pdf');
  };

  const copyMyAddress = async () => {
    if (!connectedWallet) return;
    await navigator.clipboard.writeText(connectedWallet);
    setCopiedWallet(true);
    window.setTimeout(() => setCopiedWallet(false), 1800);
  };

  const renderWalletGate = (rolePurpose: string) => (
    <div className="p-5 rounded-2xl bg-white border border-amber-300 shadow-xs space-y-3">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
          <Lock className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
            Wallet needed
          </p>
          <h2 className="text-lg font-bold text-slate-900">
            Connect your Solana Devnet wallet to {rolePurpose}
          </h2>
          <p className="text-sm text-slate-600">
            Every action sends a real transaction on Solana Devnet using your connected wallet (Phantom, Solflare, or Wallet Standard).
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={handlers.onOpenWalletModal}
        className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors"
      >
        Connect Devnet wallet
      </button>
    </div>
  );

  const renderBatchSelectorCard = () => {
    if (!selectedBatch) return null;
    const totalPriceDisplay = selectedBatch.priceSol.toFixed(4);
    const labelText = selectedFarmerLabel ? `${selectedFarmerLabel} • ` : '';

    return (
      <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Active Crop Batch
            </p>
            <h2 className="text-lg font-bold text-slate-900">
              Batch #{selectedBatch.batchId} — {labelText}
              {selectedBatch.bagCount} bags {selectedBatch.cropType} ({selectedBatch.totalWeightKg.toLocaleString()} kg)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Asking price: <strong className="text-slate-900">{totalPriceDisplay} SOL</strong> • Location:{' '}
              {selectedBatch.location}
            </p>
          </div>

          {snapshot.batches.length > 1 && (
            <div className="shrink-0">
              <label htmlFor="batch-select" className="sr-only">
                Select crop batch
              </label>
              <select
                id="batch-select"
                value={selectedBatch.pda}
                onChange={(e) => onSelectBatchPda(e.target.value)}
                className="min-h-[44px] w-full sm:w-auto px-3 py-2 text-sm font-medium text-slate-800 bg-slate-50 border border-slate-300 rounded-xl"
              >
                {snapshot.batches.map((b) => {
                  const lbl = batchLabels[b.pda]?.farmerLabel;
                  return (
                    <option key={b.pda} value={b.pda}>
                      Batch #{b.batchId} ({b.cropType}
                      {lbl ? ` — ${lbl}` : ''}) [{b.stage}]
                    </option>
                  );
                })}
              </select>
            </div>
          )}
        </div>

        <BatchProgressBar stage={selectedBatch.stage} disputed={selectedOrder?.disputed} />
      </div>
    );
  };

  const renderCooperativeView = () => {
    const canSettleSelected =
      selectedBatch &&
      selectedOrder &&
      selectedBatch.stage === 'DeliveryAttested' &&
      !selectedOrder.disputed &&
      !selectedOrder.settled &&
      selectedOrder.deliveryAttestedAt !== null &&
      nowSec >= selectedOrder.deliveryAttestedAt + selectedOrder.acceptanceWindowSecs;

    const needsRegistration =
      connectedWallet && (!connectedProfile || connectedProfile.role !== 'Farmer');

    const totalKgPreview =
      (parseInt(bagCount, 10) || 0) * (parseInt(bagWeightKg, 10) || 0);

    return (
      <div className="space-y-5">
        {!connectedWallet && renderWalletGate('register batches and receive payments')}

        {connectedWallet && needsRegistration && (
          <div className="p-5 bg-white border-2 border-emerald-600 rounded-2xl shadow-xs space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Step 1 of 5: Cooperative Setup
            </p>
            {connectedProfile ? (
              <p className="text-sm text-slate-700">
                Your connected wallet ({shortAddress(connectedWallet, 5)}) is already registered as{' '}
                <strong>{connectedProfile.role}</strong>. To create batches, switch to a different wallet for your cooperative.
              </p>
            ) : (
              <>
                <h2 className="text-lg font-bold text-slate-900">
                  Register your wallet as a Cooperative / Field Agent
                </h2>
                <p className="text-sm text-slate-600">
                  Your cooperative wallet registers batches on behalf of farmers and receives the SOL payout once delivery is confirmed.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlers.onRegisterSelf('Farmer')}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>{busy ? 'Confirming on Devnet...' : 'Register as Cooperative / Farmer'}</span>
                </button>
              </>
            )}
          </div>
        )}

        {canSettleSelected && selectedBatch && (
          <div className="p-5 bg-white border-2 border-emerald-600 rounded-2xl shadow-xs space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Step 5 of 5: Collect Payment
            </p>
            <h2 className="text-lg font-bold text-slate-900">
              Waiting period ended — collect {selectedOrder!.amountSol.toFixed(4)} SOL now
            </h2>
            <p className="text-sm text-slate-600">
              Delivery was confirmed and the buyer’s waiting period has finished without a dispute. Anyone can release the locked SOL to the cooperative wallet now.
            </p>
            <button
              type="button"
              disabled={busy || !connectedWallet}
              onClick={() => handlers.onSettleOrder(selectedBatch.pda, selectedBatch.farmer)}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl transition-colors"
            >
              {busy ? 'Releasing payment...' : 'Release payment to cooperative'}
            </button>
          </div>
        )}

        {(!connectedWallet || (connectedProfile && connectedProfile.role === 'Farmer')) && (
          <div className="p-5 bg-white border-2 border-emerald-600 rounded-2xl shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Step 1 of 5: Register Crop Batch
                </p>
                <h2 className="text-lg font-bold text-slate-900">
                  Log a harvest batch for inspection &amp; escrow
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrefillDemoScript}
                  className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-xl hover:bg-amber-100 inline-flex items-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-amber-700" aria-hidden="true" />
                  <span>Demo script</span>
                </button>
                {snapshot.batches.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowCreateForm((v) => !v)}
                    className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>{showCreateForm ? 'Hide form' : 'New batch'}</span>
                  </button>
                )}
              </div>
            </div>

            {showCreateForm && (
              <form
                className="space-y-4 pt-2 border-t border-slate-100"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const harvestSec = Math.floor(new Date(harvestDateStr).getTime() / 1000) || nowSec;
                  await handlers.onCreateBatch({
                    farmerLabel: farmerLabel.trim(),
                    cropType,
                    priceSol: parseFloat(priceSol) || 0,
                    bagCount: parseInt(bagCount, 10) || 0,
                    bagWeightKg: parseInt(bagWeightKg, 10) || 0,
                    harvestDateSec: harvestSec,
                    location: location.trim(),
                    gradeClaim: gradeClaim.trim(),
                    moistureNote: moistureNote.trim(),
                    evidenceHex: coopEvidenceHex,
                    evidenceType: coopEvidenceType,
                    evidenceFileName: coopEvidenceName || 'crop_evidence.jpg',
                  });
                }}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="farmer-label" className="block text-xs font-semibold text-slate-700 mb-1">
                      Farmer name (reference label)
                    </label>
                    <input
                      id="farmer-label"
                      type="text"
                      value={farmerLabel}
                      onChange={(e) => setFarmerLabel(e.target.value)}
                      placeholder="e.g. Danjuma Farms (Demo)"
                      className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                    />
                  </div>

                  <div>
                    <label htmlFor="crop-type-select" className="block text-xs font-semibold text-slate-700 mb-1">
                      Crop type
                    </label>
                    <select
                      id="crop-type-select"
                      value={cropType}
                      onChange={(e) => setCropType(e.target.value as CropTypeOption)}
                      className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                    >
                      {CROP_TYPES.map((ct) => (
                        <option key={ct} value={ct}>
                          {ct}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="price-sol" className="block text-xs font-semibold text-slate-700 mb-1">
                      Asking price (SOL)
                    </label>
                    <input
                      id="price-sol"
                      type="number"
                      step="0.001"
                      min="0.001"
                      required
                      value={priceSol}
                      onChange={(e) => setPriceSol(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="bag-count" className="block text-xs font-semibold text-slate-700 mb-1">
                        Bags
                      </label>
                      <input
                        id="bag-count"
                        type="number"
                        min="1"
                        required
                        value={bagCount}
                        onChange={(e) => setBagCount(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="bag-weight" className="block text-xs font-semibold text-slate-700 mb-1">
                        Kg per bag
                      </label>
                      <input
                        id="bag-weight"
                        type="number"
                        min="1"
                        required
                        value={bagWeightKg}
                        onChange={(e) => setBagWeightKg(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="batch-location" className="block text-xs font-semibold text-slate-700 mb-1">
                      Harvest location
                    </label>
                    <input
                      id="batch-location"
                      type="text"
                      required
                      maxLength={64}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. Greenfield Valley Sector 4"
                      className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                    />
                  </div>

                  <div>
                    <label htmlFor="harvest-date" className="block text-xs font-semibold text-slate-700 mb-1">
                      Harvest date
                    </label>
                    <input
                      id="harvest-date"
                      type="date"
                      required
                      value={harvestDateStr}
                      onChange={(e) => setHarvestDateStr(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                    />
                  </div>

                  <div>
                    <label htmlFor="grade-claim" className="block text-xs font-semibold text-slate-700 mb-1">
                      Grade claim
                    </label>
                    <input
                      id="grade-claim"
                      type="text"
                      required
                      maxLength={32}
                      value={gradeClaim}
                      onChange={(e) => setGradeClaim(e.target.value)}
                      placeholder="e.g. Grade A Yellow Maize"
                      className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                    />
                  </div>

                  <div>
                    <label htmlFor="moisture-note" className="block text-xs font-semibold text-slate-700 mb-1">
                      Moisture note
                    </label>
                    <input
                      id="moisture-note"
                      type="text"
                      maxLength={64}
                      value={moistureNote}
                      onChange={(e) => setMoistureNote(e.target.value)}
                      placeholder="e.g. 12.4% sun-dried"
                      className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                    />
                  </div>
                </div>

                <FileFingerprintTool
                  label="Attach crop photo or receipt (creates local file fingerprint)"
                  mode="produce"
                  defaultSampleKind="crop_photo"
                  valueHex={coopEvidenceHex}
                  onGenerated={(res) => {
                    setCoopEvidenceHex(res.hex);
                    setCoopEvidenceType(res.evidenceType);
                    setCoopEvidenceName(res.fileName);
                  }}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-slate-600">
                    Total batch weight:{' '}
                    <strong className="text-slate-900">{totalKgPreview.toLocaleString()} kg</strong>
                  </p>
                  <button
                    type="submit"
                    disabled={busy || !connectedWallet || !coopEvidenceHex}
                    className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl transition-colors"
                  >
                    {busy ? 'Sending to Solana...' : 'Register batch'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {renderBatchSelectorCard()}
        {selectedBatch && (
          <BatchDetailsDrawer
            batch={selectedBatch}
            order={selectedOrder}
            farmerLabel={selectedFarmerLabel}
            isPracticeMode={isPracticeMode}
          />
        )}
      </div>
    );
  };

  const renderInspectorView = () => {
    const isApprovedInspector = Boolean(
      connectedProfile && connectedProfile.role === 'Verifier' && connectedProfile.active
    );

    return (
      <div className="space-y-5">
        {!connectedWallet && renderWalletGate('confirm crop quality or delivery')}

        {connectedWallet && !isApprovedInspector && (
          <div className="p-5 bg-white border-2 border-amber-400 rounded-2xl shadow-xs space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
              Inspector Approval Needed
            </p>
            <h2 className="text-lg font-bold text-slate-900">
              Your wallet is not an active approved inspector yet
            </h2>
            <p className="text-sm text-slate-600">
              Only the HarvestRail Admin can approve inspectors. Copy your wallet address below and approve it on the <strong>Admin</strong> screen.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="text-xs font-mono bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 break-all">
                {connectedWallet}
              </code>
              <button
                type="button"
                onClick={copyMyAddress}
                className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copiedWallet ? 'Copied' : 'Copy address'}</span>
              </button>
            </div>
          </div>
        )}

        {renderBatchSelectorCard()}

        {!selectedBatch && (
          <div className="p-5 bg-white border border-slate-200 rounded-2xl text-sm text-slate-600">
            No crop batches have been logged yet. Ask a cooperative or field agent to log a batch first.
          </div>
        )}

        {selectedBatch && isApprovedInspector && selectedBatch.stage === 'Created' && (
          <form
            className="p-5 bg-white border-2 border-emerald-600 rounded-2xl shadow-xs space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              await handlers.onAttestBatch(selectedBatch.pda, {
                attestedGrade,
                attestedMoistureNote,
                evidenceHex: inspEvidenceHex,
                evidenceType: inspEvidenceType,
                evidenceFileName: inspEvidenceName || 'inspection_report.pdf',
              });
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Step 2 of 5: Inspect this batch
                </p>
                <h2 className="text-lg font-bold text-slate-900">
                  Confirm crop quality &amp; attach inspection file
                </h2>
              </div>
              <button
                type="button"
                onClick={handleUseDemoInspection}
                className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-xl hover:bg-amber-100 inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4 text-amber-700" aria-hidden="true" />
                <span>Fill sample inspection</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="insp-grade" className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirmed grade
                </label>
                <input
                  id="insp-grade"
                  type="text"
                  required
                  maxLength={32}
                  value={attestedGrade}
                  onChange={(e) => setAttestedGrade(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                />
              </div>
              <div>
                <label htmlFor="insp-moisture" className="block text-xs font-semibold text-slate-700 mb-1">
                  Moisture check note
                </label>
                <input
                  id="insp-moisture"
                  type="text"
                  maxLength={64}
                  value={attestedMoistureNote}
                  onChange={(e) => setAttestedMoistureNote(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                />
              </div>
            </div>

            <FileFingerprintTool
              label="Inspection report (PDF or photo)"
              mode="produce"
              defaultSampleKind="inspection_pdf"
              valueHex={inspEvidenceHex}
              onGenerated={(res) => {
                setInspEvidenceHex(res.hex);
                setInspEvidenceType(res.evidenceType);
                setInspEvidenceName(res.fileName);
              }}
            />

            <button
              type="submit"
              disabled={busy || !inspEvidenceHex}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2"
            >
              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
              <span>{busy ? 'Confirming on Solana...' : 'Confirm quality'}</span>
            </button>
          </form>
        )}

        {selectedBatch && isApprovedInspector && selectedBatch.stage === 'EscrowFunded' && (
          <div className="p-5 bg-white border-2 border-emerald-600 rounded-2xl shadow-xs space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Step 4 of 5: Confirm physical delivery
            </p>
            <h2 className="text-lg font-bold text-slate-900">
              Confirm Batch #{selectedBatch.batchId} arrived at destination
            </h2>
            <p className="text-sm text-slate-600">
              Confirming delivery starts the buyer’s waiting period. If the buyer is happy, they can pay right away; if they stay silent after the waiting period, anyone can settle payment to the cooperative.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => handlers.onAttestDelivery(selectedBatch.pda)}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl"
            >
              {busy ? 'Confirming delivery...' : 'Confirm delivery arrived'}
            </button>
          </div>
        )}

        {selectedBatch &&
          isApprovedInspector &&
          selectedBatch.stage !== 'Created' &&
          selectedBatch.stage !== 'EscrowFunded' && (
            <div className="p-5 bg-white border border-slate-200 rounded-2xl space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                No inspector action required right now
              </p>
              <p className="text-sm text-slate-700">
                {selectedBatch.stage === 'Verified'
                  ? 'Quality is confirmed. Waiting for a Buyer to lock SOL in the escrow vault.'
                  : selectedBatch.stage === 'DeliveryAttested'
                  ? 'Delivery has been confirmed. Waiting for the Buyer to release payment.'
                  : 'This batch is settled and the cooperative has been paid.'}
              </p>
            </div>
          )}

        {selectedBatch && (
          <BatchDetailsDrawer
            batch={selectedBatch}
            order={selectedOrder}
            farmerLabel={selectedFarmerLabel}
            isPracticeMode={isPracticeMode}
          />
        )}
      </div>
    );
  };

  const renderBuyerView = () => {
    const isRegisteredBuyer = Boolean(
      connectedProfile && connectedProfile.role === 'Buyer' && connectedProfile.active
    );
    const sameWalletAsFarmer = Boolean(
      connectedWallet && selectedBatch && connectedWallet === selectedBatch.farmer
    );
    const waitingRemaining =
      selectedOrder?.deliveryAttestedAt !== null && selectedOrder?.deliveryAttestedAt !== undefined
        ? selectedOrder.deliveryAttestedAt + selectedOrder.acceptanceWindowSecs - nowSec
        : null;
    const deadlinePassed = Boolean(
      selectedOrder && nowSec >= selectedOrder.deliveryDeadline && !selectedOrder.deliveryAttested
    );

    return (
      <div className="space-y-5">
        {!connectedWallet && renderWalletGate('lock payment in escrow or confirm delivery')}

        {connectedWallet && !isRegisteredBuyer && (
          <div className="p-5 bg-white border-2 border-emerald-600 rounded-2xl shadow-xs space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Buyer Setup
            </p>
            {connectedProfile ? (
              <p className="text-sm text-slate-700">
                Your connected wallet ({shortAddress(connectedWallet, 5)}) is already registered as{' '}
                <strong>{connectedProfile.role}</strong>. Switch to a Buyer wallet to fund escrow orders.
              </p>
            ) : (
              <>
                <h2 className="text-lg font-bold text-slate-900">
                  Register your wallet as a Buyer
                </h2>
                <p className="text-sm text-slate-600">
                  Once registered, you can lock SOL in a safe escrow vault until physical delivery is confirmed.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlers.onRegisterSelf('Buyer')}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>{busy ? 'Registering...' : 'Register as Buyer'}</span>
                </button>
              </>
            )}
          </div>
        )}

        {renderBatchSelectorCard()}

        {!selectedBatch && (
          <div className="p-5 bg-white border border-slate-200 rounded-2xl text-sm text-slate-600">
            No crop batches are available yet.
          </div>
        )}

        {selectedBatch && isRegisteredBuyer && selectedBatch.stage === 'Verified' && (
          <form
            className="p-5 bg-white border-2 border-emerald-600 rounded-2xl shadow-xs space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              await handlers.onFundEscrow(selectedBatch.pda, {
                amountSol: parseFloat(escrowSol) || 0,
                deliveryDeadlineSec: nowSec + deadlinePresetSecs,
                acceptanceWindowSecs,
              });
            }}
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Step 3 of 5: Lock payment in escrow vault
              </p>
              <h2 className="text-lg font-bold text-slate-900">
                Pay {selectedBatch.priceSol.toFixed(4)} SOL into escrow for Batch #{selectedBatch.batchId}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Funds remain safely locked in the escrow vault and can only go to the cooperative after delivery, or back to you if delivery misses the deadline.
              </p>
            </div>

            {sameWalletAsFarmer && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900">
                Notice: You are connected with the same wallet that created this batch. Switch to a different Buyer wallet before locking escrow.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="escrow-sol" className="block text-xs font-semibold text-slate-700 mb-1">
                  Escrow amount (SOL)
                </label>
                <input
                  id="escrow-sol"
                  type="number"
                  step="0.001"
                  min={selectedBatch.priceSol}
                  required
                  value={escrowSol}
                  onChange={(e) => setEscrowSol(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                />
              </div>

              <div>
                <label htmlFor="delivery-deadline" className="block text-xs font-semibold text-slate-700 mb-1">
                  Delivery deadline
                </label>
                <select
                  id="delivery-deadline"
                  value={deadlinePresetSecs}
                  onChange={(e) => setDeadlinePresetSecs(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  <option value={120}>2 minutes (Quick refund demo)</option>
                  <option value={2 * 86400}>2 days</option>
                  <option value={7 * 86400}>7 days</option>
                  <option value={14 * 86400}>14 days</option>
                </select>
              </div>

              <div>
                <label htmlFor="waiting-period" className="block text-xs font-semibold text-slate-700 mb-1">
                  Inspection waiting period
                </label>
                <select
                  id="waiting-period"
                  value={acceptanceWindowSecs}
                  onChange={(e) => setAcceptanceWindowSecs(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  <option value={30}>30 seconds (Demo)</option>
                  <option value={3600}>1 hour</option>
                  <option value={86400}>24 hours</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || sameWalletAsFarmer}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl"
            >
              {busy ? 'Locking SOL...' : `Lock ${escrowSol} SOL in escrow vault`}
            </button>
          </form>
        )}

        {selectedBatch &&
          selectedOrder &&
          selectedBatch.stage === 'DeliveryAttested' &&
          !selectedOrder.disputed && (
            <div className="p-5 bg-white border-2 border-emerald-600 rounded-2xl shadow-xs space-y-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Step 5 of 5: Confirm receipt &amp; release payment
                </p>
                <h2 className="text-lg font-bold text-slate-900">
                  Delivery is confirmed — pay {selectedOrder.amountSol.toFixed(4)} SOL to the cooperative
                </h2>
                {waitingRemaining !== null && (
                  <p className="text-sm text-slate-600 mt-1">
                    Waiting period remaining: <strong>{formatCountdown(waitingRemaining)}</strong>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={busy || !connectedWallet}
                  onClick={() => handlers.onAcceptDelivery(selectedBatch.pda, selectedBatch.farmer)}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>{busy ? 'Releasing SOL...' : 'Confirm receipt & pay cooperative'}</span>
                </button>

                {waitingRemaining !== null && waitingRemaining <= 0 && (
                  <button
                    type="button"
                    disabled={busy || !connectedWallet}
                    onClick={() => handlers.onSettleOrder(selectedBatch.pda, selectedBatch.farmer)}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 text-sm font-semibold text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-xl hover:bg-emerald-100"
                  >
                    Settle after waiting period
                  </button>
                )}

                {waitingRemaining !== null && waitingRemaining > 0 && (
                  <button
                    type="button"
                    disabled={busy || !connectedWallet}
                    onClick={() => handlers.onRaiseDispute(selectedBatch.pda)}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 text-sm font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl hover:bg-red-100 inline-flex items-center justify-center gap-1.5"
                  >
                    <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                    <span>Raise a dispute</span>
                  </button>
                )}
              </div>
            </div>
          )}

        {selectedBatch &&
          selectedOrder &&
          selectedBatch.stage === 'EscrowFunded' &&
          deadlinePassed &&
          !selectedOrder.disputed && (
            <div className="p-5 bg-white border-2 border-amber-500 rounded-2xl shadow-xs space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Delivery Deadline Passed
              </p>
              <h2 className="text-lg font-bold text-slate-900">
                Reclaim your {selectedOrder.vaultSol.toFixed(4)} SOL from escrow
              </h2>
              <p className="text-sm text-slate-600">
                The delivery deadline passed without delivery confirmation. You can claim a full refund now.
              </p>
              <button
                type="button"
                disabled={busy || !connectedWallet}
                onClick={() => handlers.onRefundBuyer(selectedBatch.pda)}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-xl"
              >
                {busy ? 'Refunding...' : 'Claim full refund'}
              </button>
            </div>
          )}

        {selectedBatch &&
          selectedBatch.stage !== 'Verified' &&
          selectedBatch.stage !== 'DeliveryAttested' &&
          !(selectedBatch.stage === 'EscrowFunded' && deadlinePassed) && (
            <div className="p-5 bg-white border border-slate-200 rounded-2xl space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Current Status
              </p>
              <p className="text-sm text-slate-700">
                {selectedBatch.stage === 'Created'
                  ? 'Waiting for an approved Inspector to confirm crop quality before payment can be locked.'
                  : selectedBatch.stage === 'EscrowFunded'
                  ? `Payment (${selectedOrder?.amountSol.toFixed(4) || '0'} SOL) is locked in the escrow vault. Waiting for an Inspector to confirm physical delivery.`
                  : selectedOrder?.disputed
                  ? 'This order is under dispute and awaiting an Admin decision.'
                  : 'This batch is complete and paid.'}
              </p>
            </div>
          )}

        {selectedBatch && (
          <BatchDetailsDrawer
            batch={selectedBatch}
            order={selectedOrder}
            farmerLabel={selectedFarmerLabel}
            isPracticeMode={isPracticeMode}
          />
        )}
      </div>
    );
  };

  const renderAdminView = () => {
    const adminStr = ADMIN_PUBLIC_KEY.toBase58();
    const isAdminWallet = Boolean(
      isPracticeMode || (connectedWallet && connectedWallet === adminStr)
    );
    const verifiers = Object.values(snapshot.actors).filter((a) => a.role === 'Verifier');
    const disputedOrders = Object.values(snapshot.orders).filter(
      (o) => o.disputed && !o.settled
    );

    return (
      <div className="space-y-5">
        {!connectedWallet && renderWalletGate('initialize the registry or manage inspectors')}

        {connectedWallet && !isAdminWallet && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900">
            Admin actions require the designated Admin wallet:{' '}
            <code className="font-mono font-semibold">{adminStr}</code>. You are currently connected as{' '}
            <code className="font-mono">{shortAddress(connectedWallet, 5)}</code>.
          </div>
        )}

        {!snapshot.registry.initialized ? (
          <div className="p-5 bg-white border-2 border-emerald-600 rounded-2xl shadow-xs space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              One-Time Setup Required
            </p>
            <h2 className="text-lg font-bold text-slate-900">
              Initialize HarvestRail Registry on Solana Devnet
            </h2>
            <p className="text-sm text-slate-600">
              The deployed Devnet program needs its registry account initialized once by{' '}
              <code className="font-mono text-xs">{shortAddress(adminStr, 6)}</code> before inspectors can be approved.
            </p>
            <button
              type="button"
              disabled={busy || !isAdminWallet}
              onClick={handlers.onInitializeRegistry}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>{busy ? 'Initializing...' : 'Initialize Registry'}</span>
            </button>
          </div>
        ) : (
          <div className="p-5 bg-white border-2 border-emerald-600 rounded-2xl shadow-xs space-y-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Inspector Governance
              </p>
              <h2 className="text-lg font-bold text-slate-900">
                Approve or revoke an inspector wallet
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Inspectors cannot self-register. Only the Admin can authorize an inspector wallet.
              </p>
            </div>

            <form
              className="flex flex-col sm:flex-row gap-2.5"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!verifierInput.trim()) return;
                await handlers.onApproveVerifier(verifierInput.trim());
                setVerifierInput('');
              }}
            >
              <label htmlFor="verifier-wallet-input" className="sr-only">
                Inspector wallet address
              </label>
              <input
                id="verifier-wallet-input"
                type="text"
                required
                value={verifierInput}
                onChange={(e) => setVerifierInput(e.target.value)}
                placeholder="Paste inspector Solana wallet address"
                className="flex-1 min-h-[44px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl bg-white"
              />
              <button
                type="submit"
                disabled={busy || !isAdminWallet || !verifierInput.trim()}
                className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl shrink-0"
              >
                {busy ? 'Approving...' : 'Approve inspector'}
              </button>
            </form>

            {verifiers.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  Registered Inspectors ({verifiers.length})
                </p>
                <div className="space-y-2">
                  {verifiers.map((v) => (
                    <div
                      key={v.wallet}
                      className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <div className="space-y-0.5">
                        <p className="font-mono text-xs font-semibold text-slate-900">
                          {shortAddress(v.wallet, 8)}
                        </p>
                        <p className="text-xs text-slate-600">
                          Status:{' '}
                          <strong className={v.active ? 'text-emerald-700' : 'text-red-700'}>
                            {v.active ? 'Active' : 'Revoked'}
                          </strong>
                        </p>
                      </div>
                      {v.active ? (
                        <button
                          type="button"
                          disabled={busy || !isAdminWallet}
                          onClick={() => handlers.onRevokeVerifier(v.wallet)}
                          className="min-h-[44px] px-4 py-2 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-xl hover:bg-red-50 disabled:opacity-50"
                        >
                          Revoke
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy || !isAdminWallet}
                          onClick={() => handlers.onApproveVerifier(v.wallet)}
                          className="min-h-[44px] px-4 py-2 text-xs font-semibold text-emerald-800 bg-white border border-emerald-200 rounded-xl hover:bg-emerald-50 disabled:opacity-50"
                        >
                          Re-approve
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {disputedOrders.length > 0 && (
          <div className="p-5 bg-white border-2 border-red-400 rounded-2xl shadow-xs space-y-4">
            <div className="flex items-center gap-2 text-red-800">
              <Gavel className="w-5 h-5" aria-hidden="true" />
              <h3 className="text-base font-bold">Open Disputes ({disputedOrders.length})</h3>
            </div>
            {disputedOrders.map((o) => {
              const b = snapshot.batches.find((item) => item.pda === o.batchPda);
              return (
                <div
                  key={o.pda}
                  className="p-4 rounded-xl bg-red-50/50 border border-red-200 space-y-3"
                >
                  <p className="text-sm font-semibold text-slate-900">
                    Batch #{b?.batchId ?? '?'} — {o.vaultSol.toFixed(4)} SOL locked in vault
                  </p>
                  <p className="text-xs text-slate-600">
                    Cooperative: <span className="font-mono">{shortAddress(o.farmer, 5)}</span> • Buyer:{' '}
                    <span className="font-mono">{shortAddress(o.buyer, 5)}</span>
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={busy || !isAdminWallet}
                      onClick={() => handlers.onResolveDispute(o.batchPda, o.farmer, o.buyer, true)}
                      className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl disabled:opacity-50"
                    >
                      Pay cooperative
                    </button>
                    <button
                      type="button"
                      disabled={busy || !isAdminWallet}
                      onClick={() => handlers.onResolveDispute(o.batchPda, o.farmer, o.buyer, false)}
                      className="min-h-[44px] px-4 py-2 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-xl disabled:opacity-50"
                    >
                      Refund buyer
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {renderBatchSelectorCard()}
        {selectedBatch && (
          <BatchDetailsDrawer
            batch={selectedBatch}
            order={selectedOrder}
            farmerLabel={selectedFarmerLabel}
            isPracticeMode={isPracticeMode}
          />
        )}
      </div>
    );
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToRoles}
          className="min-h-[44px] px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 inline-flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Switch role</span>
        </button>

        <span className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl">
          Role: {ROLE_TITLES[role]}
        </span>
      </div>

      {role === 'cooperative' && renderCooperativeView()}
      {role === 'inspector' && renderInspectorView()}
      {role === 'buyer' && renderBuyerView()}
      {role === 'admin' && renderAdminView()}
    </section>
  );
};
