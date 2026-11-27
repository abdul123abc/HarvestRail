import React, { useId, useState } from 'react';
import { CheckCircle2, AlertTriangle, FileCheck2, Upload } from 'lucide-react';
import { hashFileSha256, sha256Hex } from '../lib/crypto';
import {
  EvidenceType,
  SAMPLE_INSPECTION_PDF_BYTES,
  SAMPLE_KADUNA_PHOTO_BYTES,
  SAMPLE_ZARIA_PHOTO_BYTES,
} from '../lib/protocol';

interface EvidenceHasherProps {
  label: string;
  acceptedTypes?: string;
  mode: 'produce' | 'verify';
  expectedHex?: string;
  expectedLabel?: string;
  defaultSampleKind?: 'kaduna' | 'zaria' | 'pdf';
  onHashed?: (result: {
    hex: string;
    evidenceType: EvidenceType;
    fileName: string;
    sampleImageUrl?: string;
  }) => void;
}

export const EvidenceHasher: React.FC<EvidenceHasherProps> = ({
  label,
  acceptedTypes = '.jpg,.jpeg,.png,.pdf',
  mode,
  expectedHex,
  expectedLabel,
  defaultSampleKind = 'kaduna',
  onHashed,
}) => {
  const inputId = useId();
  const [fileName, setFileName] = useState<string>('');
  const [computedHex, setComputedHex] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isHashing, setIsHashing] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setIsHashing(true);
    try {
      const res = await hashFileSha256(file);
      setFileName(res.fileName);
      setComputedHex(res.hex);
      onHashed?.({
        hex: res.hex,
        evidenceType: res.evidenceType,
        fileName: res.fileName,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to hash selected file.');
    } finally {
      setIsHashing(false);
    }
  };

  const handleHashSample = async (kind: 'kaduna' | 'zaria' | 'pdf') => {
    setErrorMsg('');
    setIsHashing(true);
    try {
      const config =
        kind === 'kaduna'
          ? {
              bytes: SAMPLE_KADUNA_PHOTO_BYTES,
              name: 'kaduna_harvest_lot_1041.jpg',
              type: 'Photo' as EvidenceType,
              img: '/src/assets/images/maize_batch_kaduna_1795811531891.jpg',
            }
          : kind === 'zaria'
          ? {
              bytes: SAMPLE_ZARIA_PHOTO_BYTES,
              name: 'zaria_grading_lot_1040.jpg',
              type: 'Photo' as EvidenceType,
              img: '/src/assets/images/maize_batch_zaria_1795811532813.jpg',
            }
          : {
              bytes: SAMPLE_INSPECTION_PDF_BYTES,
              name: 'naerls_inspection_report.pdf',
              type: 'Pdf' as EvidenceType,
              img: undefined,
            };

      const hex = await sha256Hex(config.bytes);
      setFileName(config.name);
      setComputedHex(hex);
      onHashed?.({
        hex,
        evidenceType: config.type,
        fileName: config.name,
        sampleImageUrl: config.img,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to compute sample hash.');
    } finally {
      setIsHashing(false);
    }
  };

  const normalizedExpected = expectedHex?.toLowerCase();
  const matches =
    mode === 'verify' && normalizedExpected && computedHex
      ? normalizedExpected === computedHex.toLowerCase()
      : null;

  return (
    <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/70 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">{label}</p>
          <p className="text-xs text-slate-600 mt-0.5">
            Files remain local on your device. Only the 32-byte SHA-256 fingerprint is stored on-chain.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleHashSample(defaultSampleKind)}
          disabled={isHashing}
          className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-emerald-800 bg-white border border-emerald-200 rounded-md hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          {defaultSampleKind === 'pdf'
            ? 'Hash Sample Inspection PDF'
            : defaultSampleKind === 'zaria'
            ? 'Hash Zaria Maize Sample'
            : 'Hash Kaduna Maize Sample'}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor={inputId}
          className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer transition-colors whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
          <span>Choose Local File</span>
        </label>
        <input
          id={inputId}
          aria-label="Choose local file for SHA-256 hashing"
          type="file"
          accept={acceptedTypes}
          onChange={handleFileChange}
          className="sr-only"
        />
        <span className="text-xs text-slate-600 truncate max-w-[260px]">
          {fileName || 'No file hashed yet'}
        </span>
      </div>

      {errorMsg && (
        <p className="text-xs font-medium text-red-700" role="alert">
          {errorMsg}
        </p>
      )}

      {computedHex && (
        <div className="pt-2 border-t border-slate-200 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-700">
            <FileCheck2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            <span className="font-medium">{fileName}</span>
          </div>
          <p className="font-mono text-[11px] text-slate-700 break-all bg-white border border-slate-200 rounded px-2.5 py-1.5">
            {computedHex}
          </p>

          {matches === true && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 pt-1">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Hash Verified: Local file bytes match {expectedLabel || 'on-chain record'}.
              </span>
            </div>
          )}

          {matches === false && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700 pt-1">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Mismatch: File bytes do not match the SHA-256 recorded on-chain.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
