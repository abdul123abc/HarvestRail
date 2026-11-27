import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  ShieldCheck,
  Lock,
  Banknote,
  Sprout,
} from 'lucide-react';
import { BatchStage, CropBatch, EscrowOrder } from '../lib/protocol';
import { explorerAddressUrl, LAMPORTS_PER_SOL } from '../lib/solanaRpc';
import { shortAddress } from '../lib/crypto';
import { EvidenceHasher } from './EvidenceHasher';

interface PassportDetailProps {
  batch: CropBatch;
  order?: EscrowOrder;
  activeWallet: string;
  isActiveVerifier: boolean;
  hasDevnetTx?: boolean;
  onAttestDelivery: (batchPda: string) => void;
  onAcceptDelivery: (batchPda: string) => void;
  onSettleOrder: (batchPda: string) => void;
}

const STAGE_STEPS: { key: BatchStage; label: string }[] = [
  { key: 'Created', label: '1. Created' },
  { key: 'Verified', label: '2. Verified' },
  { key: 'EscrowFunded', label: '3. Escrow' },
  { key: 'DeliveryAttested', label: '4. Delivered' },
  { key: 'Paid', label: '5. Paid' },
];

export function stageLabel(stage: BatchStage): string {
  switch (stage) {
    case 'Created':
      return 'Created (Awaiting Inspection)';
    case 'Verified':
      return 'Verified (Open for Escrow)';
    case 'EscrowFunded':
      return 'Escrow Funded (In Transit)';
    case 'DeliveryAttested':
      return 'Delivery Attested (Acceptance Window)';
    case 'Paid':
      return 'Paid & Settled';
  }
}

export const PassportDetail: React.FC<PassportDetailProps> = ({
  batch,
  order,
  activeWallet,
  isActiveVerifier,
  hasDevnetTx = false,
  onAttestDelivery,
  onAcceptDelivery,
  onSettleOrder,
}) => {
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [imageError, setImageError] = useState(false);
  const [copiedPda, setCopiedPda] = useState(false);

  useEffect(() => {
    setImageError(false);
    setCopiedPda(false);
  }, [batch.pda]);

  useEffect(() => {
    if (!order || order.settled || !order.deliveryAttestedAt) return;
    const timer = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [order]);

  const handleCopyPda = () => {
    navigator.clipboard?.writeText(batch.pda);
    setCopiedPda(true);
    window.setTimeout(() => setCopiedPda(false), 1800);
  };

  const currentIdx = STAGE_STEPS.findIndex((s) => s.key === batch.stage);

  const windowRemainingSecs =
    order && order.deliveryAttestedAt !== null
      ? Math.max(0, order.deliveryAttestedAt + order.acceptanceWindowSecs - nowSec)
      : null;

  const formattedHarvestDate = new Date(batch.harvestDate * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-semibold text-emerald-800">Maize Passport</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Batch #{batch.batchId}</span>
            <span aria-hidden="true">·</span>
            <span>{batch.location}</span>
            <span aria-hidden="true">·</span>
            <span>Harvested {formattedHarvestDate}</span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 tabular-nums">
            {batch.bagCount} bags × {batch.bagWeightKg} kg = {batch.totalWeightKg.toLocaleString()} kg Yellow Maize
          </h2>
          <p className="text-xs text-slate-600">
            Farmer: <span className="font-medium text-slate-900">{batch.farmerName}</span>{' '}
            <span className="font-mono text-slate-500">({shortAddress(batch.farmer, 5)})</span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyPda}
            title={batch.pda}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            <span className="font-mono">
              {copiedPda ? 'PDA Copied' : `PDA ${shortAddress(batch.pda, 4)}`}
            </span>
            {copiedPda ? (
              <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
          {hasDevnetTx && (
            <a
              href={explorerAddressUrl(batch.pda)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors whitespace-nowrap"
            >
              <span>Devnet</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      {/* 5-Stage Lifecycle Stepper */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-700">Lifecycle Stage</span>
          <span className="text-xs font-semibold text-slate-900">{stageLabel(batch.stage)}</span>
        </div>
        <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {STAGE_STEPS.map((step, idx) => {
            const done = idx <= currentIdx;
            const current = idx === currentIdx;
            return (
              <li
                key={step.key}
                className={`px-2.5 py-2 rounded-md border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                  current
                    ? 'bg-emerald-50 border-emerald-700 text-emerald-900 font-semibold'
                    : done
                    ? 'bg-slate-50 border-slate-300 text-slate-800'
                    : 'bg-white border-slate-200 text-slate-400'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                )}
                <span>{step.label}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Sample Crop Photo if available */}
      {batch.sampleImageUrl && !imageError && (
        <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
          <img
            src={batch.sampleImageUrl}
            alt={`Maize harvest batch ${batch.batchId} in ${batch.location}`}
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="w-full h-48 sm:h-56 object-cover"
          />
          <div className="px-3 py-2 bg-white border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>Evidence file: {batch.farmerEvidenceLabel}</span>
            <span className="font-mono">Type: {batch.farmerEvidenceType}</span>
          </div>
        </div>
      )}

      {(!batch.sampleImageUrl || imageError) && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Sprout className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>Evidence recorded: {batch.farmerEvidenceLabel}</span>
          </div>
          <span className="font-mono">{batch.farmerEvidenceType}</span>
        </div>
      )}

      {/* Farmer Claim vs Verifier Attestation */}
      <div className="grid sm:grid-cols-2 gap-6 pt-2 border-t border-slate-200">
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-700">Farmer Declaration</h3>
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Claimed Grade</dt>
              <dd className="font-medium text-slate-900">{batch.grade}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Moisture Note</dt>
              <dd className="font-medium text-slate-900">{batch.moistureNote || '—'}</dd>
            </div>
          </dl>
          <div className="pt-1">
            <span className="block text-[11px] font-medium text-slate-500 mb-1">
              Photo SHA-256 Fingerprint
            </span>
            <p className="font-mono text-[11px] text-slate-700 break-all bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
              {batch.farmerEvidenceHash}
            </p>
          </div>
        </div>

        <div className="space-y-2 sm:border-l sm:border-slate-200 sm:pl-6">
          <h3 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>Verifier Attestation</span>
          </h3>
          {batch.verifier ? (
            <>
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Inspector</dt>
                  <dd className="font-medium text-slate-900">{batch.verifierName}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Verified Grade</dt>
                  <dd className="font-medium text-emerald-800">{batch.attestedGrade}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Moisture Check</dt>
                  <dd className="font-medium text-slate-900">
                    {batch.attestedMoistureNote || '—'}
                  </dd>
                </div>
              </dl>
              <div className="pt-1">
                <span className="block text-[11px] font-medium text-slate-500 mb-1">
                  Inspection PDF SHA-256
                </span>
                <p className="font-mono text-[11px] text-slate-700 break-all bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
                  {batch.verifierEvidenceHash}
                </p>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-600 py-2">
              Awaiting inspection from an approved active verifier.
            </p>
          )}
        </div>
      </div>

      {/* Escrow Vault Panel */}
      {order && (
        <div className="pt-5 border-t border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {order.settled ? (
                <Banknote className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4 text-amber-600" aria-hidden="true" />
              )}
              <h3 className="text-sm font-semibold text-slate-900">
                SOL Escrow Vault{' '}
                <span className="font-mono text-xs text-slate-500">
                  ({shortAddress(order.vaultPda, 4)})
                </span>
              </h3>
            </div>
            <span
              className={`text-xs font-semibold ${
                order.settled ? 'text-emerald-800' : 'text-amber-700'
              }`}
            >
              {order.settled
                ? `Settled: ${(order.amountLamports / LAMPORTS_PER_SOL).toFixed(4)} SOL paid to Farmer`
                : `Locked: ${(order.vaultLamports / LAMPORTS_PER_SOL).toFixed(4)} SOL`}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div>
              <span className="text-slate-500 block">Escrow Amount</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {(order.amountLamports / LAMPORTS_PER_SOL).toFixed(4)} SOL
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Buyer</span>
              <span className="font-mono text-slate-800">{shortAddress(order.buyer, 4)}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Payout Target (Locked)</span>
              <span className="font-mono text-slate-800">{shortAddress(order.farmer, 4)}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Acceptance Window</span>
              <span className="font-mono tabular-nums text-slate-900">
                {order.settled
                  ? 'Completed'
                  : order.deliveryAttested
                  ? windowRemainingSecs === 0
                    ? 'Elapsed (Ready)'
                    : `${windowRemainingSecs}s remaining`
                  : `${order.acceptanceWindowSecs}s after delivery`}
              </span>
            </div>
          </div>

          {!order.settled && (
            <div className="flex flex-wrap gap-3">
              {batch.stage === 'EscrowFunded' && isActiveVerifier && (
                <button
                  type="button"
                  onClick={() => onAttestDelivery(batch.pda)}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  Verifier: Attest Delivery Occurred
                </button>
              )}

              {activeWallet === order.buyer &&
                (batch.stage === 'EscrowFunded' || batch.stage === 'DeliveryAttested') && (
                  <button
                    type="button"
                    onClick={() => onAcceptDelivery(batch.pda)}
                    className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-emerald-800 rounded-md hover:bg-emerald-900 transition-colors whitespace-nowrap"
                  >
                    Buyer: Accept Delivery & Pay Farmer
                  </button>
                )}

              {order.deliveryAttested && (
                <button
                  type="button"
                  onClick={() => onSettleOrder(batch.pda)}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
                >
                  {windowRemainingSecs === 0
                    ? 'Settle Order (Release Vault)'
                    : `Settle Order (${windowRemainingSecs}s left)`}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Local File Hash Verification Tool */}
      <div className="pt-5 border-t border-slate-200">
        <EvidenceHasher
          mode="verify"
          label="Verify Original Crop Photo Against On-Chain SHA-256"
          expectedHex={batch.farmerEvidenceHash}
          expectedLabel={`Batch #${batch.batchId} farmer photo`}
          defaultSampleKind={batch.batchId === 1040 ? 'zaria' : 'kaduna'}
        />
      </div>
    </div>
  );
};
