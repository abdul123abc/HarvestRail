import React from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { shortAddress } from '../lib/crypto';
import type { ChainCropBatch, ChainEscrowOrder } from '../lib/programClient';
import { explorerAddressUrl } from '../lib/solanaRpc';
import { FileFingerprintTool } from './FileFingerprintTool';

interface BatchDetailsDrawerProps {
  batch: ChainCropBatch;
  order?: ChainEscrowOrder;
  farmerLabel?: string;
  isPracticeMode?: boolean;
}

function formatDate(unixSec: number | null): string {
  if (!unixSec) return '—';
  return new Date(unixSec * 1000).toLocaleString();
}

export const BatchDetailsDrawer: React.FC<BatchDetailsDrawerProps> = ({
  batch,
  order,
  farmerLabel,
  isPracticeMode,
}) => {
  const zeroHash = /^0+$/.test(batch.verifierEvidenceHash);

  return (
    <details className="group border border-slate-200 rounded-xl bg-white">
      <summary className="list-none cursor-pointer min-h-[44px] px-4 py-3 flex items-center justify-between gap-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 rounded-xl">
        <span>Details (vault, timestamps &amp; file fingerprint check)</span>
        <ChevronDown
          className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-180 shrink-0"
          aria-hidden="true"
        />
      </summary>

      <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-4 text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
            <p className="font-semibold text-slate-900">Batch Summary</p>
            <p className="text-slate-700">
              <span className="text-slate-500">Crop:</span> {batch.cropType}
            </p>
            <p className="text-slate-700">
              <span className="text-slate-500">Quantity:</span> {batch.bagCount} bags ×{' '}
              {batch.bagWeightKg} kg = {batch.totalWeightKg.toLocaleString()} kg
            </p>
            <p className="text-slate-700">
              <span className="text-slate-500">Asking price:</span> {batch.priceSol.toFixed(4)} SOL
            </p>
            <p className="text-slate-700">
              <span className="text-slate-500">Location:</span> {batch.location}
            </p>
            {farmerLabel && (
              <p className="text-slate-700">
                <span className="text-slate-500">Farmer label (local):</span> {farmerLabel}
              </p>
            )}
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
            <p className="font-semibold text-slate-900">Wallets &amp; Vault</p>
            <p className="text-slate-700 flex items-center justify-between gap-2">
              <span className="text-slate-500">Cooperative wallet:</span>
              <span className="font-mono">{shortAddress(batch.farmer, 5)}</span>
            </p>
            <p className="text-slate-700 flex items-center justify-between gap-2">
              <span className="text-slate-500">Inspector wallet:</span>
              <span className="font-mono">
                {batch.verifier ? shortAddress(batch.verifier, 5) : 'Waiting for inspector'}
              </span>
            </p>
            <p className="text-slate-700 flex items-center justify-between gap-2">
              <span className="text-slate-500">Batch account:</span>
              {isPracticeMode ? (
                <span className="font-mono">{shortAddress(batch.pda, 5)}</span>
              ) : (
                <a
                  href={explorerAddressUrl(batch.pda)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-emerald-700 hover:underline inline-flex items-center gap-1"
                >
                  {shortAddress(batch.pda, 5)}
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              )}
            </p>
            {order && (
              <>
                <p className="text-slate-700 flex items-center justify-between gap-2">
                  <span className="text-slate-500">Buyer wallet:</span>
                  <span className="font-mono">{shortAddress(order.buyer, 5)}</span>
                </p>
                <p className="text-slate-700 flex items-center justify-between gap-2">
                  <span className="text-slate-500">Escrow vault:</span>
                  {isPracticeMode ? (
                    <span className="font-mono">{shortAddress(order.vaultPda, 5)}</span>
                  ) : (
                    <a
                      href={explorerAddressUrl(order.vaultPda)}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-emerald-700 hover:underline inline-flex items-center gap-1"
                    >
                      {shortAddress(order.vaultPda, 5)}
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </p>
                <p className="text-slate-700 flex items-center justify-between gap-2">
                  <span className="text-slate-500">Vault balance:</span>
                  <span className="font-semibold text-slate-900">
                    {order.vaultSol.toFixed(4)} SOL (Agreed: {order.amountSol.toFixed(4)} SOL)
                  </span>
                </p>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
            <p className="font-semibold text-slate-900">Cooperative Claim</p>
            <p className="text-slate-700">
              <span className="text-slate-500">Grade:</span> {batch.grade}
            </p>
            <p className="text-slate-700">
              <span className="text-slate-500">Moisture note:</span> {batch.moistureNote || '—'}
            </p>
            <p className="text-slate-700">
              <span className="text-slate-500">Logged at:</span> {formatDate(batch.createdAt)}
            </p>
            <p className="text-slate-500 pt-1">File fingerprint ({batch.farmerEvidenceType}):</p>
            <p className="font-mono text-[11px] text-slate-700 break-all bg-white border border-slate-200 rounded px-2 py-1">
              {batch.farmerEvidenceHash}
            </p>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
            <p className="font-semibold text-slate-900">Inspector Confirmation</p>
            <p className="text-slate-700">
              <span className="text-slate-500">Confirmed grade:</span>{' '}
              {batch.attestedGrade || 'Not inspected yet'}
            </p>
            <p className="text-slate-700">
              <span className="text-slate-500">Confirmed moisture:</span>{' '}
              {batch.attestedMoistureNote || '—'}
            </p>
            <p className="text-slate-700">
              <span className="text-slate-500">Inspected at:</span>{' '}
              {formatDate(batch.verifierAttestedAt)}
            </p>
            {!zeroHash && (
              <>
                <p className="text-slate-500 pt-1">
                  Inspection file fingerprint ({batch.verifierEvidenceType}):
                </p>
                <p className="font-mono text-[11px] text-slate-700 break-all bg-white border border-slate-200 rounded px-2 py-1">
                  {batch.verifierEvidenceHash}
                </p>
              </>
            )}
          </div>
        </div>

        <FileFingerprintTool
          label="Verify original harvest file against this record"
          mode="verify"
          expectedFingerprint={batch.farmerEvidenceHash}
          expectedLabel="the cooperative's harvest file fingerprint"
          defaultSampleKind="crop_photo"
        />
      </div>
    </details>
  );
};
