export interface BatchLocalMetadata {
  farmerLabel?: string;
  farmerEvidenceLabel?: string;
  verifierEvidenceLabel?: string;
  sampleImageUrl?: string;
}

const STORAGE_KEY = 'harvestrail_batch_labels_v1';

export function loadBatchLabels(): Record<string, BatchLocalMetadata> {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, BatchLocalMetadata>;
  } catch {
    return {};
  }
}

export function saveBatchLabel(batchPda: string, patch: BatchLocalMetadata): Record<string, BatchLocalMetadata> {
  const existing = loadBatchLabels();
  const next: Record<string, BatchLocalMetadata> = {
    ...existing,
    [batchPda]: {
      ...(existing[batchPda] || {}),
      ...patch,
    },
  };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}
