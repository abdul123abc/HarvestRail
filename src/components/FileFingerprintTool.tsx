import React, { useId, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileCheck2, Loader2, Upload } from 'lucide-react';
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
    <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50 dark:bg-slate-800/60 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{label}</p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Your file stays on this device. Only a digital file fingerprint is saved on Solana.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSample}
          disabled={busy}
          className="w-full sm:w-auto min-h-[48px] px-4 py-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-xl hover:bg-emerald-50 dark:hover:bg-emerald-950/50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          <span>
            {defaultSampleKind === 'inspection_pdf'
              ? 'Use sample inspection PDF'
              : 'Use sample crop photo'}
          </span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <label
          htmlFor={inputId}
          className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[48px] px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors whitespace-nowrap"
        >
          <Upload className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" aria-hidden="true" />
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
        <span className="text-xs text-slate-600 dark:text-slate-400 truncate min-w-0">
          {fileName || (activeHex ? 'File fingerprint ready' : 'No file selected yet')}
        </span>
      </div>

      {errorMsg && (
        <p className="text-xs font-medium text-red-700 dark:text-red-400" role="alert">
          {errorMsg}
        </p>
      )}

      {activeHex && (
        <div className="pt-4 border-t border-slate-200 dark:border-slate-700 space-y-2">
          <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <FileCheck2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="font-semibold">{fileName || 'Attached file fingerprint'}</span>
          </div>
          <p className="font-mono text-xs text-slate-700 dark:text-slate-300 break-all bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2">
            {activeHex}
          </p>

          {matches === true && (
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 pt-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Match confirmed: this local file matches {expectedLabel || 'the saved file fingerprint'}.
              </span>
            </div>
          )}

          {matches === false && (
            <div className="flex items-center gap-2 text-xs font-semibold text-red-700 dark:text-red-400 pt-2">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Mismatch: this file does not match the saved file fingerprint.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
