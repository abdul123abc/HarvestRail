import React, { useId, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileCheck2, Upload } from 'lucide-react';
import { hashFileSha256, sha256Hex } from '../lib/crypto';
import { SAMPLE_COOP_PHOTO_TEXT, SAMPLE_INSPECTION_PDF_TEXT } from '../lib/practiceMode';
import type { EvidenceType } from '../lib/programClient';

interface FileFingerprintToolProps {
  label: string;
  acceptedTypes?: string;
  mode: 'produce' | 'verify';
  expectedFingerprint?: string;
  expectedLabel?: string;
  defaultSampleKind?: 'crop_photo' | 'inspection_pdf';
  valueHex?: string;
  onGenerated?: (result: {
    hex: string;
    evidenceType: EvidenceType;
    fileName: string;
  }) => void;
}

export const FileFingerprintTool: React.FC<FileFingerprintToolProps> = ({
  label,
  acceptedTypes = '.jpg,.jpeg,.png,.pdf',
  mode,
  expectedFingerprint,
  expectedLabel,
  defaultSampleKind = 'crop_photo',
  valueHex,
  onGenerated,
}) => {
  const inputId = useId();
  const [fileName, setFileName] = useState<string>('');
  const [computedHex, setComputedHex] = useState<string>(valueHex || '');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const activeHex = valueHex !== undefined && valueHex !== '' ? valueHex : computedHex;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setBusy(true);
    try {
      const res = await hashFileSha256(file);
      setFileName(res.fileName);
      setComputedHex(res.hex);
      onGenerated?.({
        hex: res.hex,
        evidenceType: res.evidenceType,
        fileName: res.fileName,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read that file.');
    } finally {
      setBusy(false);
    }
  };

  const handleSample = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      const isPdf = defaultSampleKind === 'inspection_pdf';
      const payload = isPdf ? SAMPLE_INSPECTION_PDF_TEXT : SAMPLE_COOP_PHOTO_TEXT;
      const sampleName = isPdf ? 'sample_inspection_report.pdf' : 'sample_harvest_bags.jpg';
      const hex = await sha256Hex(payload);
      setFileName(sampleName);
      setComputedHex(hex);
      onGenerated?.({
        hex,
        evidenceType: isPdf ? 'Pdf' : 'Photo',
        fileName: sampleName,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not prepare sample file fingerprint.');
    } finally {
      setBusy(false);
    }
  };

  const normalizedExpected = expectedFingerprint?.toLowerCase();
  const matches =
    mode === 'verify' && normalizedExpected && activeHex
      ? normalizedExpected === activeHex.toLowerCase()
      : null;

  return (
    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">{label}</p>
          <p className="text-xs text-slate-600 mt-0.5">
            Your file stays on this device. Only a 32-byte digital file fingerprint is stored on Solana.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSample}
          disabled={busy}
          className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-white border border-emerald-300 rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0"
        >
          {defaultSampleKind === 'inspection_pdf'
            ? 'Use sample inspection PDF'
            : 'Use sample crop photo'}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor={inputId}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer transition-colors whitespace-nowrap"
        >
          <Upload className="w-4 h-4 text-slate-600" aria-hidden="true" />
          <span>Choose local file</span>
        </label>
        <input
          id={inputId}
          aria-label="Choose local file to generate a file fingerprint"
          type="file"
          accept={acceptedTypes}
          onChange={handleFileChange}
          className="sr-only"
        />
        <span className="text-xs text-slate-600 truncate max-w-[240px]">
          {fileName || (activeHex ? 'File fingerprint ready' : 'No file selected yet')}
        </span>
      </div>

      {errorMsg && (
        <p className="text-xs font-medium text-red-700" role="alert">
          {errorMsg}
        </p>
      )}

      {activeHex && (
        <div className="pt-2 border-t border-slate-200 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-700">
            <FileCheck2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            <span className="font-medium">{fileName || 'Attached file fingerprint'}</span>
          </div>
          <p className="font-mono text-[11px] text-slate-700 break-all bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
            {activeHex}
          </p>

          {matches === true && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 pt-1">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Match confirmed: This local file matches {expectedLabel || 'the recorded file fingerprint'}.
              </span>
            </div>
          )}

          {matches === false && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700 pt-1">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Mismatch: This file does not match the recorded file fingerprint.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
