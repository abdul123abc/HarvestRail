import React from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { shortAddress } from '../lib/crypto';
import type { BatchLocalMetadata } from '../lib/localLabels';
import type {
  ChainCropBatch,
  ChainEscrowOrder,
  ChainSnapshot,
} from '../lib/programClient';
import { explorerAddressUrl } from '../lib/solanaRpc';
import { stageToPlainLabel } from './BatchProgressBar';
import { FileFingerprintTool } from './FileFingerprintTool';

interface BatchDetailsDrawerProps {
  snapshot: ChainSnapshot;
  selectedBatch?: ChainCropBatch;
  selectedOrder?: ChainEscrowOrder;
  batchLabels: Record<string, BatchLocalMetadata>;
  onSelectBatchPda: (pda: string) => void;
  isPracticeMode?: boolean;
  extraContent?: React.ReactNode;
}

function formatDate(unixSec: number | null): string {
  if (!unixSec) return '—';
  return new Date(unixSec * 1000).toLocaleString();
}

export const BatchDetailsDrawer: React.FC<BatchDetailsDrawerProps> = ({
  snapshot,
  selectedBatch,
  selectedOrder,
  batchLabels,
  onSelectBatchPda,
  isPracticeMode,
  extraContent,
}) => {
  const zeroFingerprint = selectedBatch
    ? /^0+$/.test(selectedBatch.verifierEvidenceHash)
    : true;
  const farmerLabel = selectedBatch ? batchLabels[selectedBatch.pda]?.farmerLabel : undefined;

  return (
    <details className="group border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900">
      <summary className="list-none cursor-pointer min-h-[48px] px-4 sm:px-6 py-4 flex items-center justify-between gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-2xl">
        <span>Details (ledger, file fingerprints &amp; account records)</span>
        <ChevronDown
          className="w-5 h-5 text-slate-500 dark:text-slate-400 transition-transform group-open:rotate-180 shrink-0"
          aria-hidden="true"
        />
      </summary>

      <div className="px-4 sm:px-6 pb-6 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-6 text-sm">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Batch ledger ({snapshot.batches.length})
            </h3>
          </div>

          {snapshot.batches.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300">
              No crop batches yet — open the Cooperative role to register your first batch.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
              {snapshot.batches.map((b) => {
                const isSelected = selectedBatch?.pda === b.pda;
                const lbl = batchLabels[b.pda]?.farmerLabel;
                const order = snapshot.orders[b.pda];
                return (
                  <div
                    key={b.pda}
                    className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0 space-y-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 break-words">
                        Batch #{b.batchId} · {b.cropType} ({b.totalWeightKg.toLocaleString()} kg)
                        {lbl ? ` · ${lbl}` : ''}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                        {b.priceSol.toFixed(4)} SOL · {stageToPlainLabel(b.stage)}
                        {order?.disputed ? ' · Disputed' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectBatchPda(b.pda)}
                      className={`w-full sm:w-auto min-h-[48px] px-4 py-2 text-sm font-semibold rounded-xl border transition-colors shrink-0 ${
                        isSelected
                          ? 'bg-emerald-700 dark:bg-emerald-600 text-white border-emerald-700 dark:border-emerald-600'
                          : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-700 hover:border-emerald-600 dark:hover:border-emerald-500'
                      }`}
                    >
                      {isSelected ? 'Selected' : 'Select batch'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {extraContent}

        {selectedBatch ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Batch Summary</p>
                <p className="text-slate-700 dark:text-slate-300">
                  <span className="text-slate-500 dark:text-slate-400">Crop:</span> {selectedBatch.cropType}
                </p>
                <p className="text-slate-700 dark:text-slate-300 tabular-nums">
                  <span className="text-slate-500 dark:text-slate-400">Quantity:</span> {selectedBatch.bagCount} bags ×{' '}
                  {selectedBatch.bagWeightKg} kg = {selectedBatch.totalWeightKg.toLocaleString()} kg
                </p>
                <p className="text-slate-700 dark:text-slate-300 tabular-nums">
                  <span className="text-slate-500 dark:text-slate-400">Asking price:</span>{' '}
                  {selectedBatch.priceSol.toFixed(4)} SOL
                </p>
                <p className="text-slate-700 dark:text-slate-300">
                  <span className="text-slate-500 dark:text-slate-400">Location:</span> {selectedBatch.location}
                </p>
                {farmerLabel && (
                  <p className="text-slate-700 dark:text-slate-300">
                    <span className="text-slate-500 dark:text-slate-400">Farmer label (local):</span> {farmerLabel}
                  </p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Wallets &amp; Escrow Vault</p>
                <p className="text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Cooperative wallet:</span>
                  <span className="font-mono">{shortAddress(selectedBatch.farmer, 5)}</span>
                </p>
                <p className="text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Inspector wallet:</span>
                  <span className="font-mono">
                    {selectedBatch.verifier
                      ? shortAddress(selectedBatch.verifier, 5)
                      : 'Waiting for inspector'}
                  </span>
                </p>
                <p className="text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Batch record ID:</span>
                  {isPracticeMode ? (
                    <span className="font-mono">{shortAddress(selectedBatch.pda, 5)}</span>
                  ) : (
                    <a
                      href={explorerAddressUrl(selectedBatch.pda)}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-2"
                    >
                      {shortAddress(selectedBatch.pda, 5)}
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    </a>
                  )}
                </p>
                {selectedOrder && (
                  <>
                    <p className="text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">Buyer wallet:</span>
                      <span className="font-mono">{shortAddress(selectedOrder.buyer, 5)}</span>
                    </p>
                    <p className="text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">Escrow vault:</span>
                      {isPracticeMode ? (
                        <span className="font-mono">{shortAddress(selectedOrder.vaultPda, 5)}</span>
                      ) : (
                        <a
                          href={explorerAddressUrl(selectedOrder.vaultPda)}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-2"
                        >
                          {shortAddress(selectedOrder.vaultPda, 5)}
                          <ExternalLink className="w-4 h-4" aria-hidden="true" />
                        </a>
                      )}
                    </p>
                    <p className="text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2 tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400">Escrow vault balance:</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {selectedOrder.vaultSol.toFixed(4)} SOL (Agreed:{' '}
                        {selectedOrder.amountSol.toFixed(4)} SOL)
                      </span>
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Cooperative Claim</p>
                <p className="text-slate-700 dark:text-slate-300">
                  <span className="text-slate-500 dark:text-slate-400">Grade:</span> {selectedBatch.grade}
                </p>
                <p className="text-slate-700 dark:text-slate-300">
                  <span className="text-slate-500 dark:text-slate-400">Moisture note:</span>{' '}
                  {selectedBatch.moistureNote || '—'}
                </p>
                <p className="text-slate-700 dark:text-slate-300">
                  <span className="text-slate-500 dark:text-slate-400">Logged at:</span>{' '}
                  {formatDate(selectedBatch.createdAt)}
                </p>
                <p className="text-slate-500 dark:text-slate-400 pt-2">
                  File fingerprint ({selectedBatch.farmerEvidenceType}):
                </p>
                <p className="font-mono text-xs text-slate-700 dark:text-slate-300 break-all bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2">
                  {selectedBatch.farmerEvidenceHash}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Inspector Confirmation</p>
                <p className="text-slate-700 dark:text-slate-300">
                  <span className="text-slate-500 dark:text-slate-400">Confirmed grade:</span>{' '}
                  {selectedBatch.attestedGrade || 'Not inspected yet'}
                </p>
                <p className="text-slate-700 dark:text-slate-300">
                  <span className="text-slate-500 dark:text-slate-400">Confirmed moisture:</span>{' '}
                  {selectedBatch.attestedMoistureNote || '—'}
                </p>
                <p className="text-slate-700 dark:text-slate-300">
                  <span className="text-slate-500 dark:text-slate-400">Confirmed at:</span>{' '}
                  {formatDate(selectedBatch.verifierAttestedAt)}
                </p>
                {!zeroFingerprint && (
                  <>
                    <p className="text-slate-500 dark:text-slate-400 pt-2">
                      Inspection file fingerprint ({selectedBatch.verifierEvidenceType}):
                    </p>
                    <p className="font-mono text-xs text-slate-700 dark:text-slate-300 break-all bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2">
                      {selectedBatch.verifierEvidenceHash}
                    </p>
                  </>
                )}
              </div>
            </div>

            <FileFingerprintTool
              label="Verify original harvest file against this record"
              mode="verify"
              expectedFingerprint={selectedBatch.farmerEvidenceHash}
              expectedLabel="the cooperative's harvest file fingerprint"
              defaultSampleKind="crop_photo"
            />
          </>
        ) : (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300">
            Select or create a crop batch to inspect its escrow vault details and file fingerprints.
          </div>
        )}
      </div>
    </details>
  );
};
