import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Gavel,
  Loader2,
  Lock,
  ShieldCheck,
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
import { BatchProgressBar, stageToPlainLabel } from './BatchProgressBar';
import { FileFingerprintTool } from './FileFingerprintTool';
import { VoiceInput } from './VoiceInput';
import { parseBatchSpeech } from '../lib/parseBatchSpeech';
import { VoiceReceipt } from './VoiceReceipt';
import { FairPricePanel } from './FairPricePanel';
import { ROLE_META, type GuidedRole } from './RoleLanding';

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

const INPUT_CLASS =
  'w-full min-h-[48px] px-4 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500';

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

  const roleMeta = ROLE_META[role];
  const RoleIcon = roleMeta.icon;

  const renderWalletGate = (rolePurpose: string) => (
    <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
      <div className="flex items-start gap-4 min-w-0">
        <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
          <Lock className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-2 min-w-0">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Next action</p>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Connect your Solana Devnet wallet to {rolePurpose}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Every action sends a Devnet transaction from your connected wallet.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={handlers.onOpenWalletModal}
        className="w-full lg:w-auto min-h-[48px] px-6 py-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 rounded-xl transition-colors inline-flex items-center justify-center gap-2 shrink-0"
      >
        <span>Connect Devnet wallet</span>
      </button>
    </div>
  );

  const renderBatchHeaderStrip = () => {
    if (!selectedBatch) return null;
    const labelText = selectedFarmerLabel ? ` · ${selectedFarmerLabel}` : '';
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Selected crop batch</p>
          <p className="text-base font-bold text-slate-900 dark:text-slate-100 break-words">
            Batch #{selectedBatch.batchId} · {selectedBatch.bagCount} bags {selectedBatch.cropType} (
            {selectedBatch.totalWeightKg.toLocaleString()} kg){labelText}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
            Asking price:{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {selectedBatch.priceSol.toFixed(4)} SOL
            </strong>{' '}
            · {selectedBatch.location}
          </p>
        </div>

        {snapshot.batches.length > 1 && (
          <div className="w-full sm:w-auto shrink-0">
            <label htmlFor="batch-select" className="sr-only">
              Switch active crop batch
            </label>
            <select
              id="batch-select"
              value={selectedBatch.pda}
              onChange={(e) => onSelectBatchPda(e.target.value)}
              className="min-h-[48px] w-full sm:w-auto px-4 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
            >
              {snapshot.batches.map((b) => {
                const lbl = batchLabels[b.pda]?.farmerLabel;
                return (
                  <option key={b.pda} value={b.pda}>
                    Batch #{b.batchId} · {b.cropType}
                    {lbl ? ` (${lbl})` : ''} · {stageToPlainLabel(b.stage)}
                  </option>
                );
              })}
            </select>
          </div>
        )}
      </div>
    );
  };

  const renderCooperativeJob = () => {
    if (!connectedWallet) {
      return renderWalletGate('register crop batches and collect SOL payments');
    }

    const canSettleSelected =
      selectedBatch &&
      selectedOrder &&
      selectedBatch.stage === 'DeliveryAttested' &&
      !selectedOrder.disputed &&
      !selectedOrder.settled &&
      selectedOrder.deliveryAttestedAt !== null &&
      nowSec >= selectedOrder.deliveryAttestedAt + selectedOrder.acceptanceWindowSecs;

    const needsRegistration = !connectedProfile || connectedProfile.role !== 'Farmer';

    if (needsRegistration) {
      if (connectedProfile) {
        return (
          <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-2">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Account mismatch</p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Switch to a Cooperative wallet
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Your wallet ({shortAddress(connectedWallet, 5)}) is registered as{' '}
              <strong>
                {connectedProfile.role === 'Verifier' ? 'Inspector' : connectedProfile.role}
              </strong>
              . Connect a different wallet to register cooperative batches.
            </p>
          </div>
        );
      }

      return (
        <div className="p-6 bg-white dark:bg-slate-900 border border-emerald-600 dark:border-emerald-500 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Next action · Step 1 of 5
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Register your wallet as a Cooperative
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Your cooperative wallet logs crop batches and receives SOL payouts once delivery is confirmed.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => handlers.onRegisterSelf('Farmer')}
            className="w-full lg:w-auto min-h-[48px] px-6 py-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2 transition-colors shrink-0"
          >
            {busy ? (
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            ) : (
              <UserPlus className="w-5 h-5" aria-hidden="true" />
            )}
            <span>{busy ? 'Confirming on Devnet...' : 'Register as Cooperative'}</span>
          </button>
        </div>
      );
    }

    if (canSettleSelected && selectedBatch && selectedOrder) {
      return (
        <div className="p-6 bg-white dark:bg-slate-900 border border-emerald-600 dark:border-emerald-500 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Next action · Step 5 of 5
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              Collect {selectedOrder.amountSol.toFixed(4)} SOL payment
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Delivery was confirmed and the buyer waiting period finished without a dispute. Release the SOL from the escrow vault now.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => handlers.onSettleOrder(selectedBatch.pda, selectedBatch.farmer)}
            className="w-full lg:w-auto min-h-[48px] px-6 py-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2 transition-colors shrink-0"
          >
            {busy && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
            <span>{busy ? 'Releasing SOL from escrow vault...' : 'Collect SOL payment'}</span>
          </button>
        </div>
      );
    }

    const totalKgPreview =
      (parseInt(bagCount, 10) || 0) * (parseInt(bagWeightKg, 10) || 0);

    return (
      <form
        className="p-6 bg-white dark:bg-slate-900 border border-emerald-600 dark:border-emerald-500 rounded-2xl space-y-6"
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Next action · Step 1 of 5
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Register a new crop batch
            </h2>
          </div>

          <button
            type="button"
            onClick={handlePrefillDemoScript}
            className="w-full sm:w-auto min-h-[48px] px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors shrink-0"
          >
            Fill sample values
          </button>
        </div>

        <VoiceInput
          onTranscript={(text) => {
            const parsed = parseBatchSpeech(text);
            if (parsed.crop) setCropType(parsed.crop as CropTypeOption);
            if (parsed.bags) setBagCount(String(parsed.bags));
            if (parsed.bagWeightKg) setBagWeightKg(String(parsed.bagWeightKg));
            if (parsed.location) setLocation(parsed.location);
          }}
          batchParams={{
            bags: parseInt(bagCount, 10) || 0,
            crop: cropType,
            kg: (parseInt(bagCount, 10) || 0) * (parseInt(bagWeightKg, 10) || 0),
          }}
        />

        <FairPricePanel crop={cropType} />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label
              htmlFor="farmer-label"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
            >
              Farmer name (local reference)
            </label>
            <input
              id="farmer-label"
              type="text"
              value={farmerLabel}
              onChange={(e) => setFarmerLabel(e.target.value)}
              placeholder="e.g. Danjuma Farms"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="crop-type-select"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
            >
              Crop type
            </label>
            <select
              id="crop-type-select"
              value={cropType}
              onChange={(e) => setCropType(e.target.value as CropTypeOption)}
              className={INPUT_CLASS}
            >
              {CROP_TYPES.map((ct) => (
                <option key={ct} value={ct}>
                  {ct}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="price-sol"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
            >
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
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="bag-count"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
              >
                Bags
              </label>
              <input
                id="bag-count"
                type="number"
                min="1"
                required
                value={bagCount}
                onChange={(e) => setBagCount(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label
                htmlFor="bag-weight"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
              >
                Kg per bag
              </label>
              <input
                id="bag-weight"
                type="number"
                min="1"
                required
                value={bagWeightKg}
                onChange={(e) => setBagWeightKg(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="batch-location"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
            >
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
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="harvest-date"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
            >
              Harvest date
            </label>
            <input
              id="harvest-date"
              type="date"
              required
              value={harvestDateStr}
              onChange={(e) => setHarvestDateStr(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="grade-claim"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
            >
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
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="moisture-note"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
            >
              Moisture note
            </label>
            <input
              id="moisture-note"
              type="text"
              maxLength={64}
              value={moistureNote}
              onChange={(e) => setMoistureNote(e.target.value)}
              placeholder="e.g. 12.4% sun-dried"
              className={INPUT_CLASS}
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

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
            Total batch weight:{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {totalKgPreview.toLocaleString()} kg
            </strong>
          </p>
          <button
            type="submit"
            disabled={busy || !coopEvidenceHex}
            className="w-full sm:w-auto min-h-[48px] px-8 py-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2 transition-colors shrink-0"
          >
            {busy && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
            <span>{busy ? 'Recording batch on Devnet...' : 'Yes, this is correct — register batch'}</span>
          </button>
        </div>
      </form>
    );
  };

  const renderInspectorJob = () => {
    if (!connectedWallet) {
      return renderWalletGate('confirm crop quality or physical delivery');
    }

    const isApprovedInspector = Boolean(
      connectedProfile && connectedProfile.role === 'Verifier' && connectedProfile.active
    );

    if (!isApprovedInspector) {
      return (
        <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Approval needed</p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Ask the Admin to approve your inspector wallet
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Copy your wallet address below, open the Admin role, and approve it once.
            </p>
          </div>
          <code className="block text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 break-all text-slate-800 dark:text-slate-200">
            {connectedWallet}
          </code>
          <button
            type="button"
            onClick={copyMyAddress}
            className="w-full sm:w-auto min-h-[48px] px-6 py-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Copy className="w-5 h-5" aria-hidden="true" />
            <span>{copiedWallet ? 'Wallet address copied' : 'Copy inspector wallet address'}</span>
          </button>
        </div>
      );
    }

    if (!selectedBatch) {
      return (
        <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-2">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">No crop batches yet</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Ask a cooperative to register the first crop batch before you confirm quality.
          </p>
        </div>
      );
    }

    if (selectedBatch.stage === 'Created') {
      return (
        <form
          className="p-6 bg-white dark:bg-slate-900 border border-emerald-600 dark:border-emerald-500 rounded-2xl space-y-6"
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Next action · Step 2 of 5
              </p>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Confirm crop quality &amp; attach report
              </h2>
            </div>
            <button
              type="button"
              onClick={handleUseDemoInspection}
              className="w-full sm:w-auto min-h-[48px] px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors shrink-0"
            >
              Fill sample report
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="insp-grade"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
              >
                Confirmed grade
              </label>
              <input
                id="insp-grade"
                type="text"
                required
                maxLength={32}
                value={attestedGrade}
                onChange={(e) => setAttestedGrade(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label
                htmlFor="insp-moisture"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
              >
                Moisture check note
              </label>
              <input
                id="insp-moisture"
                type="text"
                maxLength={64}
                value={attestedMoistureNote}
                onChange={(e) => setAttestedMoistureNote(e.target.value)}
                className={INPUT_CLASS}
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

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy || !inspEvidenceHex}
              className="w-full sm:w-auto min-h-[48px] px-8 py-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
            >
              {busy ? (
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ) : (
                <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
              )}
              <span>{busy ? 'Confirming on Devnet...' : 'Confirm quality'}</span>
            </button>
          </div>
        </form>
      );
    }

    if (selectedBatch.stage === 'EscrowFunded') {
      return (
        <div className="p-6 bg-white dark:bg-slate-900 border border-emerald-600 dark:border-emerald-500 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Next action · Step 4 of 5
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Confirm physical delivery arrived
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Confirming delivery starts the buyer waiting period so the cooperative can be paid from the escrow vault.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => handlers.onAttestDelivery(selectedBatch.pda)}
            className="w-full lg:w-auto min-h-[48px] px-8 py-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2 transition-colors shrink-0"
          >
            {busy && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
            <span>{busy ? 'Confirming delivery on Devnet...' : 'Confirm delivery arrived'}</span>
          </button>
        </div>
      );
    }

    return (
      <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-2">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">All caught up</p>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          No inspector action needed right now
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {selectedBatch.stage === 'Verified'
            ? 'Quality is confirmed. Waiting for a Buyer to lock SOL in the escrow vault.'
            : selectedBatch.stage === 'DeliveryAttested'
            ? 'Delivery is confirmed. Waiting for the Buyer to release payment.'
            : 'This batch is complete and the cooperative has been paid.'}
        </p>
      </div>
    );
  };

  const renderBuyerJob = () => {
    if (!connectedWallet) {
      return renderWalletGate('lock SOL in an escrow vault or confirm delivery');
    }

    const isRegisteredBuyer = Boolean(
      connectedProfile && connectedProfile.role === 'Buyer' && connectedProfile.active
    );
    const sameWalletAsFarmer = Boolean(
      selectedBatch && connectedWallet === selectedBatch.farmer
    );
    const waitingRemaining =
      selectedOrder?.deliveryAttestedAt !== null && selectedOrder?.deliveryAttestedAt !== undefined
        ? selectedOrder.deliveryAttestedAt + selectedOrder.acceptanceWindowSecs - nowSec
        : null;
    const deadlinePassed = Boolean(
      selectedOrder && nowSec >= selectedOrder.deliveryDeadline && !selectedOrder.deliveryAttested
    );

    if (!isRegisteredBuyer) {
      if (connectedProfile) {
        return (
          <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-2">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Account mismatch</p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Switch to a Buyer wallet
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Your wallet ({shortAddress(connectedWallet, 5)}) is registered as{' '}
              <strong>
                {connectedProfile.role === 'Verifier' ? 'Inspector' : connectedProfile.role}
              </strong>
              . Connect a Buyer wallet to lock SOL in escrow.
            </p>
          </div>
        );
      }

      return (
        <div className="p-6 bg-white dark:bg-slate-900 border border-emerald-600 dark:border-emerald-500 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Next action · Account setup
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Register your wallet as a Buyer
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Once registered, you can lock SOL in a safe escrow vault until physical delivery is confirmed.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => handlers.onRegisterSelf('Buyer')}
            className="w-full lg:w-auto min-h-[48px] px-8 py-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2 transition-colors shrink-0"
          >
            {busy ? (
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            ) : (
              <UserPlus className="w-5 h-5" aria-hidden="true" />
            )}
            <span>{busy ? 'Confirming on Devnet...' : 'Register as Buyer'}</span>
          </button>
        </div>
      );
    }

    if (!selectedBatch) {
      return (
        <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-2">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            No crop batches available yet
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Check back after a cooperative registers a batch and an inspector confirms quality.
          </p>
        </div>
      );
    }

    if (selectedBatch.stage === 'Verified') {
      return (
        <form
          className="p-6 bg-white dark:bg-slate-900 border border-emerald-600 dark:border-emerald-500 rounded-2xl space-y-6"
          onSubmit={async (e) => {
            e.preventDefault();
            await handlers.onFundEscrow(selectedBatch.pda, {
              amountSol: parseFloat(escrowSol) || 0,
              deliveryDeadlineSec: nowSec + deadlinePresetSecs,
              acceptanceWindowSecs,
            });
          }}
        >
          <div className="space-y-2">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Next action · Step 3 of 5
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              Lock {selectedBatch.priceSol.toFixed(4)} SOL in the escrow vault
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Funds stay locked in the escrow vault until delivery is confirmed, or return to you if delivery misses the deadline.
            </p>
          </div>

          {sameWalletAsFarmer && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs font-medium text-red-900 dark:text-red-200">
              Switch to a different Buyer wallet — you cannot fund an escrow vault for your own cooperative batch.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="escrow-sol"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
              >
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
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>

            <div>
              <label
                htmlFor="delivery-deadline"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
              >
                Delivery deadline
              </label>
              <select
                id="delivery-deadline"
                value={deadlinePresetSecs}
                onChange={(e) => setDeadlinePresetSecs(Number(e.target.value))}
                className={INPUT_CLASS}
              >
                <option value={120}>2 minutes (Quick refund test)</option>
                <option value={2 * 86400}>2 days</option>
                <option value={7 * 86400}>7 days</option>
                <option value={14 * 86400}>14 days</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="waiting-period"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
              >
                Inspection waiting period
              </label>
              <select
                id="waiting-period"
                value={acceptanceWindowSecs}
                onChange={(e) => setAcceptanceWindowSecs(Number(e.target.value))}
                className={INPUT_CLASS}
              >
                <option value={30}>30 seconds (Quick test)</option>
                <option value={3600}>1 hour</option>
                <option value={86400}>24 hours</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy || sameWalletAsFarmer}
              className="w-full sm:w-auto min-h-[48px] px-8 py-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
            >
              {busy && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
              <span>{busy ? 'Locking SOL in escrow vault...' : `Lock ${escrowSol} SOL in escrow vault`}</span>
            </button>
          </div>
        </form>
      );
    }

    if (selectedBatch.stage === 'EscrowFunded' && selectedOrder && deadlinePassed && !selectedOrder.disputed) {
      return (
        <div className="p-6 bg-white dark:bg-slate-900 border border-emerald-600 dark:border-emerald-500 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Next action · Delivery deadline passed
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              Claim your {selectedOrder.vaultSol.toFixed(4)} SOL refund
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              The delivery deadline passed without confirmation. Reclaim your locked SOL from the escrow vault.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => handlers.onRefundBuyer(selectedBatch.pda)}
            className="w-full lg:w-auto min-h-[48px] px-8 py-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2 transition-colors shrink-0"
          >
            {busy && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
            <span>{busy ? 'Refunding SOL from escrow vault...' : 'Claim full SOL refund'}</span>
          </button>
        </div>
      );
    }

    if (selectedBatch.stage === 'DeliveryAttested' && selectedOrder && !selectedOrder.disputed) {
      const countdownEnded = waitingRemaining !== null && waitingRemaining <= 0;
      return (
        <div className="p-6 bg-white dark:bg-slate-900 border border-emerald-600 dark:border-emerald-500 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Next action · Step 5 of 5
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              Confirm receipt &amp; pay {selectedOrder.amountSol.toFixed(4)} SOL
            </h2>
            {waitingRemaining !== null && (
              <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                Waiting period remaining:{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {formatCountdown(waitingRemaining)}
                </strong>
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              countdownEnded
                ? handlers.onSettleOrder(selectedBatch.pda, selectedBatch.farmer)
                : handlers.onAcceptDelivery(selectedBatch.pda, selectedBatch.farmer)
            }
            className="w-full lg:w-auto min-h-[48px] px-8 py-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2 transition-colors shrink-0"
          >
            {busy ? (
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            )}
            <span>
              {busy
                ? 'Releasing SOL to cooperative...'
                : countdownEnded
                ? 'Release payment to cooperative'
                : 'Confirm receipt & pay cooperative'}
            </span>
          </button>
        </div>
      );
    }

    return (
      <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-2">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Current status</p>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          No buyer action needed right now
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {selectedBatch.stage === 'Created'
            ? 'Waiting for an approved Inspector to confirm crop quality before you can lock SOL in the escrow vault.'
            : selectedBatch.stage === 'EscrowFunded'
            ? `Payment (${selectedOrder?.amountSol.toFixed(4) || '0'} SOL) is locked in the escrow vault. Waiting for an Inspector to confirm physical delivery.`
            : selectedOrder?.disputed
            ? 'This order is under dispute and awaiting an Admin resolution.'
            : 'This batch is complete and the cooperative has been paid.'}
        </p>
      </div>
    );
  };

  const renderAdminJob = () => {
    if (!connectedWallet) {
      return renderWalletGate('set up the registry, approve inspectors, or settle disputes');
    }

    const adminStr = ADMIN_PUBLIC_KEY.toBase58();
    const isAdminWallet = Boolean(isPracticeMode || connectedWallet === adminStr);
    const disputedOrders = Object.values(snapshot.orders).filter(
      (o) => o.disputed && !o.settled
    );

    if (!snapshot.registry.initialized) {
      return (
        <div className="p-6 bg-white dark:bg-slate-900 border border-emerald-600 dark:border-emerald-500 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Next action · First-time setup
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Initialize HarvestRail Registry
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Run this one-time setup from the Admin wallet ({shortAddress(adminStr, 6)}) before approving inspectors.
            </p>
            {!isAdminWallet && (
              <p className="text-xs font-semibold text-red-700 dark:text-red-400">
                Connected wallet ({shortAddress(connectedWallet, 5)}) is not the designated Admin wallet.
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={busy || !isAdminWallet}
            onClick={handlers.onInitializeRegistry}
            className="w-full lg:w-auto min-h-[48px] px-8 py-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2 transition-colors shrink-0"
          >
            {busy ? (
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            )}
            <span>{busy ? 'Initializing on Devnet...' : 'Initialize Registry'}</span>
          </button>
        </div>
      );
    }

    if (disputedOrders.length > 0) {
      const topDispute = disputedOrders[0];
      const disputeBatch = snapshot.batches.find((b) => b.pda === topDispute.batchPda);
      return (
        <div className="p-6 bg-white dark:bg-slate-900 border border-red-400 dark:border-red-700 rounded-2xl space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-red-700 dark:text-red-400">
              <Gavel className="w-5 h-5 shrink-0" aria-hidden="true" />
              <p className="text-xs font-semibold">Next action · Resolve open dispute</p>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              Decide escrow payout for Batch #{disputeBatch?.batchId ?? '?'} ({topDispute.vaultSol.toFixed(4)} SOL)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Release locked SOL from the escrow vault to the cooperative or refund the buyer.
            </p>
            {!isAdminWallet && (
              <p className="text-xs font-semibold text-red-700 dark:text-red-400">
                Switch to Admin wallet {shortAddress(adminStr, 6)} to resolve disputes.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              disabled={busy || !isAdminWallet}
              onClick={() =>
                handlers.onResolveDispute(
                  topDispute.batchPda,
                  topDispute.farmer,
                  topDispute.buyer,
                  true
                )
              }
              className="w-full min-h-[48px] px-6 py-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
            >
              {busy && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
              <span>{busy ? 'Resolving...' : 'Pay cooperative'}</span>
            </button>

            <button
              type="button"
              disabled={busy || !isAdminWallet}
              onClick={() =>
                handlers.onResolveDispute(
                  topDispute.batchPda,
                  topDispute.farmer,
                  topDispute.buyer,
                  false
                )
              }
              className="w-full min-h-[48px] px-6 py-2 text-base font-semibold text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 disabled:opacity-50 rounded-xl transition-colors"
            >
              Refund buyer
            </button>
          </div>
        </div>
      );
    }

    return (
      <form
        className="p-6 bg-white dark:bg-slate-900 border border-emerald-600 dark:border-emerald-500 rounded-2xl space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!verifierInput.trim()) return;
          await handlers.onApproveVerifier(verifierInput.trim());
          setVerifierInput('');
        }}
      >
        <div className="space-y-2">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Next action · Inspector access
          </p>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Approve an inspector wallet
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Only approved inspectors can confirm crop quality and physical delivery.
          </p>
          {!isAdminWallet && (
            <p className="text-xs font-semibold text-red-700 dark:text-red-400">
              Switch to Admin wallet {shortAddress(adminStr, 6)} to approve inspectors.
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-4">
          <div className="flex-1 min-w-0">
            <label
              htmlFor="verifier-wallet-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2"
            >
              Inspector wallet address
            </label>
            <input
              id="verifier-wallet-input"
              type="text"
              required
              value={verifierInput}
              onChange={(e) => setVerifierInput(e.target.value)}
              placeholder="Paste inspector Solana wallet address"
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>
          <button
            type="submit"
            disabled={busy || !isAdminWallet || !verifierInput.trim()}
            className="w-full sm:w-auto min-h-[48px] px-8 py-2 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-50 rounded-xl inline-flex items-center justify-center gap-2 transition-colors shrink-0"
          >
            {busy && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
            <span>{busy ? 'Approving on Devnet...' : 'Approve inspector'}</span>
          </button>
        </div>
      </form>
    );
  };

  const renderDetailsExtraContent = () => {
    const verifiers = Object.values(snapshot.actors).filter((a) => a.role === 'Verifier');
    const disputedOrders = Object.values(snapshot.orders).filter((o) => o.disputed && !o.settled);
    const adminStr = ADMIN_PUBLIC_KEY.toBase58();
    const isAdminWallet = Boolean(
      isPracticeMode || (connectedWallet && connectedWallet === adminStr)
    );

    const waitingRemaining =
      selectedOrder?.deliveryAttestedAt !== null && selectedOrder?.deliveryAttestedAt !== undefined
        ? selectedOrder.deliveryAttestedAt + selectedOrder.acceptanceWindowSecs - nowSec
        : null;

    const canRaiseDispute = Boolean(
      role === 'buyer' &&
        connectedWallet &&
        selectedBatch &&
        selectedOrder &&
        selectedBatch.stage === 'DeliveryAttested' &&
        !selectedOrder.disputed &&
        waitingRemaining !== null &&
        waitingRemaining > 0
    );

    return (
      <div className="space-y-6">
        {canRaiseDispute && selectedBatch && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-semibold text-red-900 dark:text-red-200">
                Problem with this delivery?
              </p>
              <p className="text-xs text-red-800 dark:text-red-300">
                Opening a dispute freezes the escrow vault so an Admin can review and decide the payout.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => handlers.onRaiseDispute(selectedBatch.pda)}
              className="w-full sm:w-auto min-h-[48px] px-4 py-2 text-sm font-semibold text-red-800 dark:text-red-200 bg-white dark:bg-slate-900 border border-red-300 dark:border-red-700 rounded-xl hover:bg-red-100 dark:hover:bg-red-950 inline-flex items-center justify-center gap-2"
            >
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              <span>Raise a dispute</span>
            </button>
          </div>
        )}

        {role === 'admin' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Approved inspectors ({verifiers.length})
              </h3>
              {verifiers.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300">
                  No inspectors approved yet — paste an inspector wallet address above and click Approve inspector.
                </div>
              ) : (
                <div className="space-y-2">
                  {verifiers.map((v) => (
                    <div
                      key={v.wallet}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-2">
                        <p className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 break-all">
                          {shortAddress(v.wallet, 8)}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Status:{' '}
                          <strong
                            className={
                              v.active
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-700 dark:text-red-400'
                            }
                          >
                            {v.active ? 'Active' : 'Revoked'}
                          </strong>
                        </p>
                      </div>
                      {v.active ? (
                        <button
                          type="button"
                          disabled={busy || !isAdminWallet}
                          onClick={() => handlers.onRevokeVerifier(v.wallet)}
                          className="w-full sm:w-auto min-h-[48px] px-4 py-2 text-sm font-semibold text-red-700 dark:text-red-300 bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/60 disabled:opacity-50 shrink-0"
                        >
                          Revoke
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy || !isAdminWallet}
                          onClick={() => handlers.onApproveVerifier(v.wallet)}
                          className="w-full sm:w-auto min-h-[48px] px-4 py-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl hover:bg-emerald-50 dark:hover:bg-emerald-950/60 disabled:opacity-50 shrink-0"
                        >
                          Re-approve
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Open disputes ({disputedOrders.length})
              </h3>
              {disputedOrders.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300">
                  No open disputes — buyer disputes will appear here for review.
                </div>
              ) : (
                <div className="space-y-2">
                  {disputedOrders.map((o) => {
                    const b = snapshot.batches.find((item) => item.pda === o.batchPda);
                    return (
                      <div
                        key={o.pda}
                        className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 space-y-2"
                      >
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          Batch #{b?.batchId ?? '?'} · {o.vaultSol.toFixed(4)} SOL locked in escrow vault
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Cooperative: <span className="font-mono">{shortAddress(o.farmer, 5)}</span> · Buyer:{' '}
                          <span className="font-mono">{shortAddress(o.buyer, 5)}</span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToRoles}
          className="min-h-[48px] px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Switch role</span>
        </button>

        <span
          className={`min-h-[48px] px-4 py-2 text-sm font-semibold border rounded-xl inline-flex items-center gap-2 ${roleMeta.badgeClass}`}
        >
          <RoleIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{roleMeta.label}</span>
        </span>
      </div>

      {renderBatchHeaderStrip()}

      <BatchProgressBar
        stage={selectedBatch ? selectedBatch.stage : 'Created'}
        disputed={selectedOrder?.disputed}
        hasBatch={Boolean(selectedBatch)}
      />

      {selectedBatch && (
        <FairPricePanel crop={selectedBatch.cropType} />
      )}

      {selectedBatch?.stage === 'EscrowFunded' && (
        <VoiceReceipt template="escrow_funded" />
      )}
      {selectedBatch?.stage === 'DeliveryAttested' && (
        <VoiceReceipt template="delivery_confirmed" />
      )}
      {selectedBatch?.stage === 'Paid' && (
        <VoiceReceipt
          template="payment_released"
          amount={selectedOrder?.amountSol}
        />
      )}

      <div key={`${role}-${selectedBatch?.stage ?? 'empty'}`} className="hr-fade-up">
        {role === 'cooperative' && renderCooperativeJob()}
        {role === 'inspector' && renderInspectorJob()}
        {role === 'buyer' && renderBuyerJob()}
        {role === 'admin' && renderAdminJob()}
      </div>

      <BatchDetailsDrawer
        snapshot={snapshot}
        selectedBatch={selectedBatch}
        selectedOrder={selectedOrder}
        batchLabels={batchLabels}
        onSelectBatchPda={onSelectBatchPda}
        isPracticeMode={isPracticeMode}
        extraContent={renderDetailsExtraContent()}
      />
    </section>
  );
};
