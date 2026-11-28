import { Loader2, Volume2 } from 'lucide-react';
import { useState } from 'react';

interface VoiceReceiptProps {
  template: 'escrow_funded' | 'delivery_confirmed' | 'payment_released';
  amount?: number;
}

export function VoiceReceipt({ template, amount }: VoiceReceiptProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const play = async () => {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/speak', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          template,
          params: template === 'payment_released' ? { amount: amount ?? 0 } : {},
        }),
      });
      if (!response.ok) {
        setError('Voice is unavailable in this environment.');
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch {
      setError('Voice is unavailable in this environment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
      <p className="text-sm font-bold">Play voice receipt</p>
      <button
        type="button"
        onClick={play}
        disabled={busy}
        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2 font-bold dark:border-slate-700"
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Volume2 className="h-5 w-5" />}
        {busy ? 'Preparing audio...' : 'Play receipt'}
      </button>
      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
