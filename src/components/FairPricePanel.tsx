import { ChevronDown, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

interface FairPriceResult {
  crop: string;
  referencePricePerKgNgn: number | null;
  sourceCount: number;
  discarded: number;
  sources: Array<{ url: string; itemsUsed: number }>;
  fetchedAt: string;
  mode: 'live' | 'cached' | 'fixture' | 'insufficient';
}

interface FairPricePanelProps {
  crop: string;
  askingPricePerKgNgn?: number;
}

export function FairPricePanel({ crop, askingPricePerKgNgn }: FairPricePanelProps) {
  const [result, setResult] = useState<FairPriceResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/market-price?crop=${encodeURIComponent(crop)}`)
      .then((response) => response.ok ? response.json() : null)
      .then((data: FairPriceResult | null) => {
        if (!cancelled) setResult(data);
      })
      .catch(() => {
        if (!cancelled) setResult(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [crop]);

  const reference = result?.referencePricePerKgNgn;
  const deviation =
    reference && askingPricePerKgNgn
      ? ((askingPricePerKgNgn - reference) / reference) * 100
      : null;
  const badge =
    deviation === null
      ? 'Unknown'
      : Math.abs(deviation) < 5
      ? 'Close'
      : Math.abs(deviation) <= 15
      ? 'Check'
      : 'Large difference';
  const badgeClass =
    badge === 'Close'
      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
      : badge === 'Check'
      ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
      : badge === 'Large difference'
      ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';

  return (
    <aside className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Fair price check</p>
          <p className="mt-1 text-sm font-bold">
            {loading ? 'Checking public market pages...' : reference ? `Reference: ₦${reference.toLocaleString()}/kg` : 'Reference unavailable'}
          </p>
        </div>
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin text-emerald-700" />
        ) : (
          <span className={`inline-flex min-h-10 items-center rounded-full px-3 py-2 text-xs font-bold ${badgeClass}`}>
            {badge}
          </span>
        )}
      </div>
      {result?.mode === 'fixture' && (
        <p className="mt-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
          Demo data — not live market information.
        </p>
      )}
      {result && (
        <details className="mt-3 text-xs text-slate-600 dark:text-slate-300">
          <summary className="flex min-h-10 cursor-pointer items-center gap-2 font-bold">
            <ChevronDown className="h-4 w-4" />
            How we got this
          </summary>
          <div className="space-y-1 pt-2">
            <p>Mode: {result.mode}</p>
            <p>Sources used: {result.sourceCount}</p>
            <p>Discarded outliers: {result.discarded}</p>
            <p>Fetched: {result.fetchedAt}</p>
            {result.sources.map((source) => (
              <p key={source.url} className="break-all">
                {source.url} — {source.itemsUsed} items
              </p>
            ))}
          </div>
        </details>
      )}
    </aside>
  );
}
