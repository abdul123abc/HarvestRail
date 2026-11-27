import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  ActorProfile,
  AttestBatchInput,
  CreateBatchInput,
  EvidenceType,
  ProtocolState,
} from '../lib/protocol';
import {
  DEFAULT_DEVNET_RPC,
  fetchDevnetBalanceSol,
  LAMPORTS_PER_SOL,
} from '../lib/solanaRpc';
import { shortAddress } from '../lib/crypto';
import { EvidenceHasher } from './EvidenceHasher';

/* ---------- FARMER DESK ---------- */

export const FarmerDesk: React.FC<{
  activeActor?: ActorProfile;
  onSwitchToFarmer: () => void;
  onCreateBatch: (input: CreateBatchInput) => Promise<void>;
}> = ({ activeActor, onSwitchToFarmer, onCreateBatch }) => {
  const [bagCount, setBagCount] = useState('25');
  const [bagWeightKg, setBagWeightKg] = useState('50');
  const [harvestDate, setHarvestDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [location, setLocation] = useState('Kaduna, Nigeria');
  const [grade, setGrade] = useState('Grade A Yellow Maize');
  const [moistureNote, setMoistureNote] = useState('12.2% sun-dried');
  const [evidence, setEvidence] = useState<{
    hex: string;
    evidenceType: EvidenceType;
    fileName: string;
    sampleImageUrl?: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const parsedBags = Number(bagCount);
  const parsedWeight = Number(bagWeightKg);
  const totalKg =
    Number.isFinite(parsedBags) &&
    Number.isFinite(parsedWeight) &&
    parsedBags > 0 &&
    parsedWeight > 0
      ? Math.round(parsedBags * parsedWeight)
      : 0;

  const isFarmer = activeActor?.role === 'Farmer' && activeActor.active;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const harvestUnix = Math.floor(new Date(harvestDate).getTime() / 1000) || Math.floor(Date.now() / 1000);
      await onCreateBatch({
        bagCount: parsedBags,
        bagWeightKg: parsedWeight,
        harvestDate: harvestUnix,
        location,
        grade,
        moistureNote,
        evidenceHash: evidence?.hex || '',
        evidenceType: evidence?.evidenceType || 'Photo',
        evidenceLabel: evidence?.fileName || '',
        sampleImageUrl: evidence?.sampleImageUrl,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="border-b border-slate-200 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Create Maize Crop Passport</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Record bag count, canonical weight in kg, location, and a local SHA-256 crop photo fingerprint.
          </p>
        </div>
        {!isFarmer && (
          <button
            type="button"
            onClick={onSwitchToFarmer}
            className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 whitespace-nowrap"
          >
            Switch to Farmer Wallet
          </button>
        )}
      </div>

      {!isFarmer && (
        <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            Active wallet is not an active Farmer profile. Switch to a Farmer wallet or submit to verify on-chain role enforcement.
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="farmer-bags" className="block text-xs font-semibold text-slate-700 mb-1">
              Bag Count
            </label>
            <input
              id="farmer-bags"
              type="number"
              min={1}
              step={1}
              value={bagCount}
              onChange={(e) => setBagCount(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md bg-white focus-visible:outline-2 focus-visible:outline-emerald-700"
            />
          </div>

          <div>
            <label htmlFor="farmer-weight" className="block text-xs font-semibold text-slate-700 mb-1">
              Weight per Bag (kg)
            </label>
            <input
              id="farmer-weight"
              type="number"
              min={1}
              step={1}
              value={bagWeightKg}
              onChange={(e) => setBagWeightKg(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md bg-white focus-visible:outline-2 focus-visible:outline-emerald-700"
            />
          </div>

          <div>
            <label htmlFor="farmer-date" className="block text-xs font-semibold text-slate-700 mb-1">
              Harvest Date
            </label>
            <input
              id="farmer-date"
              type="date"
              value={harvestDate}
              onChange={(e) => setHarvestDate(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white focus-visible:outline-2 focus-visible:outline-emerald-700"
            />
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5 flex items-center justify-between text-xs">
          <span className="text-slate-600">Canonical On-Chain Weight</span>
          <span className="font-mono font-bold tabular-nums text-emerald-900">
            {totalKg.toLocaleString()} kg Yellow Maize
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="farmer-location" className="block text-xs font-semibold text-slate-700 mb-1">
              Broad Location
            </label>
            <input
              id="farmer-location"
              type="text"
              maxLength={64}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Kaduna, Nigeria"
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus-visible:outline-2 focus-visible:outline-emerald-700"
            />
          </div>

          <div>
            <label htmlFor="farmer-grade" className="block text-xs font-semibold text-slate-700 mb-1">
              Declared Grade
            </label>
            <input
              id="farmer-grade"
              type="text"
              maxLength={32}
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              placeholder="e.g. Grade A Yellow Maize"
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus-visible:outline-2 focus-visible:outline-emerald-700"
            />
          </div>
        </div>

        <div>
          <label htmlFor="farmer-moisture" className="block text-xs font-semibold text-slate-700 mb-1">
            Moisture Note
          </label>
          <input
            id="farmer-moisture"
            type="text"
            maxLength={64}
            value={moistureNote}
            onChange={(e) => setMoistureNote(e.target.value)}
            placeholder="e.g. 12.2% sun-dried"
            className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus-visible:outline-2 focus-visible:outline-emerald-700"
          />
        </div>

        <EvidenceHasher
          mode="produce"
          label="Crop Photo Evidence (SHA-256 hashed locally)"
          acceptedTypes=".jpg,.jpeg,.png"
          defaultSampleKind="kaduna"
          onHashed={(res) => setEvidence(res)}
        />

        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-emerald-800 rounded-md hover:bg-emerald-900 disabled:opacity-60 transition-colors"
          >
            {submitting ? 'Submitting Batch...' : 'Create Maize Batch Passport'}
          </button>
        </div>
      </form>
    </div>
  );
};

/* ---------- VERIFIER DESK ---------- */

export const VerifierDesk: React.FC<{
  state: ProtocolState;
  activeActor?: ActorProfile;
  onSwitchToVerifier: () => void;
  onAttestBatch: (batchPda: string, input: AttestBatchInput) => Promise<void>;
  onAttestDelivery: (batchPda: string) => Promise<void>;
}> = ({ state, activeActor, onSwitchToVerifier, onAttestBatch, onAttestDelivery }) => {
  const createdBatches = state.batches.filter((b) => b.stage === 'Created');
  const fundedBatches = state.batches.filter((b) => b.stage === 'EscrowFunded');

  const [selectedCreatedPda, setSelectedCreatedPda] = useState(
    createdBatches[0]?.pda || state.batches[0]?.pda || ''
  );
  const [selectedDeliveryPda, setSelectedDeliveryPda] = useState(
    fundedBatches[0]?.pda || ''
  );
  const [attestedGrade, setAttestedGrade] = useState('Grade A Verified');
  const [attestedMoisture, setAttestedMoisture] = useState('12.1% digital moisture meter');
  const [evidence, setEvidence] = useState<{
    hex: string;
    evidenceType: EvidenceType;
    fileName: string;
  } | null>(null);

  const isVerifier = activeActor?.role === 'Verifier';
  const isActiveVerifier = isVerifier && activeActor.active;

  const targetQualityPda =
    createdBatches.find((b) => b.pda === selectedCreatedPda)?.pda ||
    createdBatches[0]?.pda ||
    selectedCreatedPda;

  const targetDeliveryPda =
    fundedBatches.find((b) => b.pda === selectedDeliveryPda)?.pda ||
    fundedBatches[0]?.pda ||
    selectedDeliveryPda;

  const handleAttestQuality = async (e: React.FormEvent) => {
    e.preventDefault();
    await onAttestBatch(targetQualityPda, {
      attestedGrade,
      attestedMoistureNote: attestedMoisture,
      evidenceHash: evidence?.hex || '',
      evidenceType: evidence?.evidenceType || 'Pdf',
      evidenceLabel: evidence?.fileName || '',
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {!isActiveVerifier && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              {isVerifier && !activeActor?.active
                ? 'This verifier profile has been revoked by the Registry Admin and cannot submit new attestations.'
                : 'Active wallet is not an approved active Verifier.'}
            </span>
          </div>
          {!isVerifier && (
            <button
              type="button"
              onClick={onSwitchToVerifier}
              className="min-h-[34px] px-3 py-1 font-semibold bg-white border border-amber-300 rounded-md hover:bg-amber-100 whitespace-nowrap"
            >
              Switch to Dr. Amina Bello (Verifier)
            </button>
          )}
        </div>
      )}

      {/* Stage 1: Quality Attestation */}
      <form
        onSubmit={handleAttestQuality}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-base font-bold text-slate-900">1. Attest Batch Quality & Inspection PDF</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Inspect batches in the Created stage and attach the SHA-256 fingerprint of your inspection report.
          </p>
        </div>

        <div>
          <label htmlFor="verifier-batch-select" className="block text-xs font-semibold text-slate-700 mb-1">
            Batch Awaiting Quality Attestation
          </label>
          <select
            id="verifier-batch-select"
            value={targetQualityPda}
            onChange={(e) => setSelectedCreatedPda(e.target.value)}
            className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            {createdBatches.length === 0 ? (
              <option value="">No batches in Created stage (create one in Farmer Desk)</option>
            ) : (
              createdBatches.map((b) => (
                <option key={b.pda} value={b.pda}>
                  Batch #{b.batchId} · {b.totalWeightKg.toLocaleString()} kg · {b.location}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="verifier-grade" className="block text-xs font-semibold text-slate-700 mb-1">
              Attested Grade
            </label>
            <input
              id="verifier-grade"
              type="text"
              maxLength={32}
              value={attestedGrade}
              onChange={(e) => setAttestedGrade(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="verifier-moisture" className="block text-xs font-semibold text-slate-700 mb-1">
              Verified Moisture Measurement
            </label>
            <input
              id="verifier-moisture"
              type="text"
              maxLength={64}
              value={attestedMoisture}
              onChange={(e) => setAttestedMoisture(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        </div>

        <EvidenceHasher
          mode="produce"
          label="Inspection PDF Report (SHA-256 hashed locally)"
          acceptedTypes=".pdf,.jpg,.jpeg,.png"
          defaultSampleKind="pdf"
          onHashed={(res) => setEvidence(res)}
        />

        <button
          type="submit"
          disabled={!targetQualityPda}
          className="w-full min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-emerald-800 rounded-md hover:bg-emerald-900 disabled:opacity-50 transition-colors"
        >
          Attest Batch Quality
        </button>
      </form>

      {/* Stage 2: Delivery Attestation */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-base font-bold text-slate-900">2. Attest Physical Delivery Occurred</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Confirm delivery on an EscrowFunded order to start the buyer acceptance window.
          </p>
        </div>

        <div>
          <label htmlFor="verifier-delivery-select" className="block text-xs font-semibold text-slate-700 mb-1">
            Escrow-Funded Batch
          </label>
          <select
            id="verifier-delivery-select"
            value={targetDeliveryPda}
            onChange={(e) => setSelectedDeliveryPda(e.target.value)}
            className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            {fundedBatches.length === 0 ? (
              <option value="">No batches currently in EscrowFunded stage</option>
            ) : (
              fundedBatches.map((b) => (
                <option key={b.pda} value={b.pda}>
                  Batch #{b.batchId} · {b.totalWeightKg.toLocaleString()} kg · {b.location}
                </option>
              ))
            )}
          </select>
        </div>

        <button
          type="button"
          disabled={!targetDeliveryPda}
          onClick={() => targetDeliveryPda && onAttestDelivery(targetDeliveryPda)}
          className="w-full min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors"
        >
          Attest Delivery Occurred
        </button>
      </div>
    </div>
  );
};

/* ---------- BUYER ESCROW DESK ---------- */

export const BuyerDesk: React.FC<{
  state: ProtocolState;
  activeWallet: string;
  activeActor?: ActorProfile;
  onSwitchToBuyer: () => void;
  onFundEscrow: (
    batchPda: string,
    amountSol: number,
    deadlineHours: number,
    windowSecs: number
  ) => Promise<void>;
  onAcceptDelivery: (batchPda: string) => Promise<void>;
  onSettleOrder: (batchPda: string) => Promise<void>;
}> = ({
  state,
  activeWallet,
  activeActor,
  onSwitchToBuyer,
  onFundEscrow,
  onAcceptDelivery,
  onSettleOrder,
}) => {
  const verifiedBatches = state.batches.filter((b) => b.stage === 'Verified');
  const activeOrders = state.batches.filter(
    (b) => b.stage === 'EscrowFunded' || b.stage === 'DeliveryAttested'
  );

  const [selectedPda, setSelectedPda] = useState(verifiedBatches[0]?.pda || '');
  const [amountSol, setAmountSol] = useState('0.75');
  const [deadlineHours, setDeadlineHours] = useState('48');
  const [windowSecs, setWindowSecs] = useState('300');

  const isBuyer = activeActor?.role === 'Buyer' && activeActor.active;
  const targetPda =
    verifiedBatches.find((b) => b.pda === selectedPda)?.pda ||
    verifiedBatches[0]?.pda ||
    '';

  const handleFund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetPda) return;
    await onFundEscrow(
      targetPda,
      Number(amountSol),
      Number(deadlineHours),
      Number(windowSecs)
    );
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {!isBuyer && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              Active wallet is not an active Buyer profile. Switch to a Buyer wallet to fund SOL escrow.
            </span>
          </div>
          <button
            type="button"
            onClick={onSwitchToBuyer}
            className="min-h-[34px] px-3 py-1 font-semibold bg-white border border-amber-300 rounded-md hover:bg-amber-100 whitespace-nowrap"
          >
            Switch to Kano Grain Mills (Buyer)
          </button>
        </div>
      )}

      <form
        onSubmit={handleFund}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-base font-bold text-slate-900">Fund SOL Escrow for Verified Maize</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Payout is locked on-chain to the farmer wallet recorded on the selected CropBatch.
          </p>
        </div>

        <div>
          <label htmlFor="buyer-batch-select" className="block text-xs font-semibold text-slate-700 mb-1">
            Verified Maize Batch
          </label>
          <select
            id="buyer-batch-select"
            value={targetPda}
            onChange={(e) => setSelectedPda(e.target.value)}
            className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            {verifiedBatches.length === 0 ? (
              <option value="">No batches in Verified stage</option>
            ) : (
              verifiedBatches.map((b) => (
                <option key={b.pda} value={b.pda}>
                  Batch #{b.batchId} · {b.totalWeightKg.toLocaleString()} kg · {b.attestedGrade} · {b.location}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="buyer-sol" className="block text-xs font-semibold text-slate-700 mb-1">
              Escrow Amount (SOL)
            </label>
            <input
              id="buyer-sol"
              type="number"
              min="0.001"
              step="0.001"
              value={amountSol}
              onChange={(e) => setAmountSol(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="buyer-deadline" className="block text-xs font-semibold text-slate-700 mb-1">
              Delivery Deadline (Hours)
            </label>
            <input
              id="buyer-deadline"
              type="number"
              min="1"
              step="1"
              value={deadlineHours}
              onChange={(e) => setDeadlineHours(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="buyer-window" className="block text-xs font-semibold text-slate-700 mb-1">
              Acceptance Window (Secs)
            </label>
            <input
              id="buyer-window"
              type="number"
              min="1"
              step="1"
              value={windowSecs}
              onChange={(e) => setWindowSecs(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span>Quick window presets:</span>
          {[
            { label: '5s (Demo)', val: '5' },
            { label: '5 min', val: '300' },
            { label: '1 hour', val: '3600' },
          ].map((preset) => (
            <button
              key={preset.val}
              type="button"
              onClick={() => setWindowSecs(preset.val)}
              className="px-2.5 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 font-medium text-slate-700"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <button
          type="submit"
          disabled={!targetPda}
          className="w-full min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-emerald-800 rounded-md hover:bg-emerald-900 disabled:opacity-50 transition-colors"
        >
          Fund SOL Escrow Vault
        </button>
      </form>

      {/* Active Escrows List */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-900">Active Escrow Orders</h3>
        {activeOrders.length === 0 ? (
          <p className="text-sm text-slate-600">No unsettled escrow orders right now.</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {activeOrders.map((b) => {
              const order = state.orders[b.pda];
              if (!order) return null;
              return (
                <div
                  key={b.pda}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-slate-900">
                      Batch #{b.batchId} · {b.totalWeightKg.toLocaleString()} kg ·{' '}
                      <span className="font-mono tabular-nums">
                        {(order.amountLamports / LAMPORTS_PER_SOL).toFixed(4)} SOL
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      Stage: {b.stage} · Farmer: {b.farmerName} · Buyer:{' '}
                      <span className="font-mono">{shortAddress(order.buyer, 4)}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeWallet === order.buyer && (
                      <button
                        type="button"
                        onClick={() => onAcceptDelivery(b.pda)}
                        className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-800 rounded-md hover:bg-emerald-900 whitespace-nowrap"
                      >
                        Accept Delivery & Pay Farmer
                      </button>
                    )}
                    {order.deliveryAttested && (
                      <button
                        type="button"
                        onClick={() => onSettleOrder(b.pda)}
                        className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap"
                      >
                        Settle Order
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------- ADMIN REGISTRY DESK ---------- */

export const AdminDesk: React.FC<{
  state: ProtocolState;
  activeWallet: string;
  onSwitchToAdmin: () => void;
  onApproveVerifier: (wallet: string, displayName: string) => Promise<void>;
  onRevokeVerifier: (wallet: string) => Promise<void>;
}> = ({ state, activeWallet, onSwitchToAdmin, onApproveVerifier, onRevokeVerifier }) => {
  const [newVerifierWallet, setNewVerifierWallet] = useState('');
  const [newVerifierName, setNewVerifierName] = useState('');
  const isAdmin = activeWallet === state.registry.authority;
  const verifiers = Object.values(state.actors).filter((a) => a.role === 'Verifier');

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    await onApproveVerifier(newVerifierWallet, newVerifierName);
    setNewVerifierWallet('');
    setNewVerifierName('');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {!isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
          <span>
            Verifier approval and revocation require the Registry Authority wallet.
          </span>
          <button
            type="button"
            onClick={onSwitchToAdmin}
            className="min-h-[34px] px-3 py-1 font-semibold bg-white border border-amber-300 rounded-md hover:bg-amber-100 whitespace-nowrap"
          >
            Switch to Registry Admin
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-base font-bold text-slate-900">Verifier Governance</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Verifiers cannot self-register. Revoking a verifier blocks future attestations while keeping prior batches intact.
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {verifiers.map((v) => (
            <div key={v.wallet} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <span>{v.displayName}</span>
                  <span
                    className={`text-xs font-semibold inline-flex items-center gap-1 ${
                      v.active ? 'text-emerald-800' : 'text-red-700'
                    }`}
                  >
                    {v.active ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5" aria-hidden="true" /> Active
                      </>
                    ) : (
                      <>
                        <UserX className="w-3.5 h-3.5" aria-hidden="true" /> Revoked
                      </>
                    )}
                  </span>
                </div>
                <p className="text-xs font-mono text-slate-500">{v.wallet}</p>
              </div>

              {v.active ? (
                <button
                  type="button"
                  onClick={() => onRevokeVerifier(v.wallet)}
                  className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 whitespace-nowrap"
                >
                  Revoke Verifier
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onApproveVerifier(v.wallet, v.displayName)}
                  className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 whitespace-nowrap"
                >
                  Re-Approve Verifier
                </button>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleApprove} className="pt-4 border-t border-slate-200 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Approve New Verifier</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="admin-verifier-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Inspector / Org Name
              </label>
              <input
                id="admin-verifier-name"
                type="text"
                value={newVerifierName}
                onChange={(e) => setNewVerifierName(e.target.value)}
                placeholder="e.g. Kaduna Grain Board"
                className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="admin-verifier-wallet" className="block text-xs font-semibold text-slate-700 mb-1">
                Solana Public Key
              </label>
              <input
                id="admin-verifier-wallet"
                type="text"
                value={newVerifierWallet}
                onChange={(e) => setNewVerifierWallet(e.target.value)}
                placeholder="Base58 wallet address"
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <button
            type="submit"
            className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800"
          >
            Approve Verifier On-Chain
          </button>
        </form>
      </div>
    </div>
  );
};

/* ---------- ANCHOR CONTRACT & DEVNET INSPECTOR ---------- */

export const ContractView: React.FC<{
  state: ProtocolState;
  activeWallet: string;
  broadcastToDevnet: boolean;
  rpcUrl: string;
  onToggleBroadcast: (enabled: boolean) => void;
  onChangeRpcUrl: (url: string) => void;
}> = ({
  state,
  activeWallet,
  broadcastToDevnet,
  rpcUrl,
  onToggleBroadcast,
  onChangeRpcUrl,
}) => {
  const [lookupAddr, setLookupAddr] = useState(activeWallet);
  const [lookupSol, setLookupSol] = useState<string | null>(null);
  const [lookupErr, setLookupErr] = useState('');
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);

  const handleCheckBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupAddr.trim()) return;
    setChecking(true);
    setLookupErr('');
    setLookupSol(null);
    try {
      const sol = await fetchDevnetBalanceSol(lookupAddr.trim(), rpcUrl);
      setLookupSol(`${sol.toFixed(6)} SOL`);
    } catch (err) {
      setLookupErr(err instanceof Error ? err.message : 'RPC lookup failed');
    } finally {
      setChecking(false);
    }
  };

  const cliCommands = `anchor keys sync
anchor build
anchor test
solana config set --url devnet
anchor deploy --provider.cluster devnet`;

  const copyCommands = () => {
    navigator.clipboard?.writeText(cliCommands);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const copyActiveWallet = () => {
    navigator.clipboard?.writeText(activeWallet);
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 1800);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Real Ed25519 Signing & Live Solana Devnet Broadcast */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Ed25519 Signing & Solana Devnet Broadcast
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Every instruction signs a real Solana Transaction with an Ed25519 Keypair and verifies its signature.
            </p>
          </div>
          <span className="text-xs font-semibold text-emerald-800">
            {broadcastToDevnet ? 'Live Devnet Broadcast' : 'Local Ed25519 Signing'}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onToggleBroadcast(false)}
            className={`min-h-[38px] px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors ${
              !broadcastToDevnet
                ? 'bg-emerald-800 text-white border-emerald-800'
                : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
            }`}
          >
            Real Ed25519 (Local Ledger)
          </button>
          <button
            type="button"
            onClick={() => onToggleBroadcast(true)}
            className={`min-h-[38px] px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors ${
              broadcastToDevnet
                ? 'bg-emerald-800 text-white border-emerald-800'
                : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
            }`}
          >
            Live Solana Devnet Broadcast
          </button>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-700">Active Actor Ed25519 Public Key</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={copyActiveWallet}
                className="inline-flex items-center gap-1 font-medium text-emerald-800 hover:underline"
              >
                {copiedAddr ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedAddr ? 'Copied' : 'Copy Address'}</span>
              </button>
              <a
                href="https://faucet.solana.com"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-emerald-800 hover:underline"
              >
                Get Devnet SOL (faucet.solana.com)
              </a>
            </div>
          </div>
          <p className="font-mono text-slate-900 break-all">{activeWallet}</p>
          <p className="text-slate-600">
            Fund this real public key on faucet.solana.com and enable Live Solana Devnet Broadcast to submit confirmed SPL Memo + SOL transfer transactions viewable on Solana Explorer.
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="border-b border-slate-200 pb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Anchor Program Architecture</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Source located at <code className="font-mono">programs/harvestrail/src/lib.rs</code> and{' '}
              <code className="font-mono">tests/harvestrail.ts</code>.
            </p>
          </div>
          <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
        </div>

        <dl className="grid sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <dt className="text-slate-500">Program ID</dt>
            <dd className="font-mono font-semibold text-slate-900 break-all mt-0.5">
              {state.programId}
            </dd>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <dt className="text-slate-500">RegistryConfig PDA (Curve-Checked)</dt>
            <dd className="font-mono font-semibold text-slate-900 break-all mt-0.5">
              {state.registry.pda}
            </dd>
          </div>
        </dl>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-700">PDA Seed Derivation</h3>
          <ul className="text-xs font-mono text-slate-700 space-y-1 bg-slate-50 border border-slate-200 rounded-lg p-3">
            <li>RegistryConfig: ["registry"]</li>
            <li>ActorProfile:   ["actor", wallet.pubkey]</li>
            <li>CropBatch:      ["batch", farmer.pubkey, batch_id.to_le_bytes()]</li>
            <li>EscrowOrder:    ["order", batch.pubkey]</li>
            <li>Vault PDA:      ["vault", order.pubkey] (SystemAccount, 0 bytes)</li>
          </ul>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-700">Build & Devnet Deploy CLI</h3>
            <button
              type="button"
              onClick={copyCommands}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy commands'}</span>
            </button>
          </div>
          <pre className="text-xs font-mono bg-slate-900 text-slate-100 rounded-lg p-3.5 overflow-x-auto">
            {cliCommands}
          </pre>
        </div>
      </div>

      {/* Live Devnet RPC Balance Check */}
      <form
        onSubmit={handleCheckBalance}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div>
          <h3 className="text-sm font-bold text-slate-900">Solana Devnet Balance Lookup</h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Query live Devnet RPC for any funded wallet or deployed program account.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="rpc-endpoint" className="block text-xs font-semibold text-slate-700 mb-1">
              Devnet RPC Endpoint
            </label>
            <input
              id="rpc-endpoint"
              type="url"
              value={rpcUrl}
              onChange={(e) => onChangeRpcUrl(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="rpc-pubkey" className="block text-xs font-semibold text-slate-700 mb-1">
              Solana Public Key
            </label>
            <input
              id="rpc-pubkey"
              type="text"
              value={lookupAddr}
              onChange={(e) => setLookupAddr(e.target.value)}
              placeholder="Paste Devnet public key"
              className="w-full min-h-[40px] px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={checking}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-emerald-800 rounded-md hover:bg-emerald-900 disabled:opacity-50"
          >
            {checking ? 'Querying Devnet...' : 'Query Devnet Balance'}
          </button>
          {lookupSol && (
            <span className="text-xs font-mono font-semibold text-emerald-800">
              Balance: {lookupSol}
            </span>
          )}
          {lookupErr && <span className="text-xs text-red-700">{lookupErr}</span>}
        </div>
      </form>
    </div>
  );
};
