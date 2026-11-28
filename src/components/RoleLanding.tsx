import React from 'react';
import {
  ArrowRight,
  ClipboardCheck,
  FileCheck2,
  Lock,
  PlayCircle,
  ShieldCheck,
  ShoppingBag,
  Sprout,
} from 'lucide-react';

export type GuidedRole = 'cooperative' | 'inspector' | 'buyer' | 'admin';

export const ROLE_META: Record<
  GuidedRole,
  {
    label: string;
    title: string;
    badgeClass: string;
    icon: React.FC<{ className?: string }>;
  }
> = {
  cooperative: {
    label: 'Cooperative',
    title: 'Cooperative or field agent',
    badgeClass:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    icon: Sprout,
  },
  inspector: {
    label: 'Inspector',
    title: 'Inspector',
    badgeClass:
      'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    icon: ClipboardCheck,
  },
  buyer: {
    label: 'Buyer',
    title: 'Buyer',
    badgeClass:
      'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    icon: ShoppingBag,
  },
  admin: {
    label: 'Admin',
    title: 'Admin',
    badgeClass:
      'bg-violet-50 text-violet-900 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800',
    icon: ShieldCheck,
  },
};

interface RoleLandingProps {
  onSelectRole: (role: GuidedRole) => void;
  batchCount: number;
  registryInitialized: boolean;
  onTryPracticeMode?: () => void;
}

const ROLE_CARDS: {
  id: GuidedRole;
  subtitle: string;
  actionHint: string;
}[] = [
  {
    id: 'cooperative',
    subtitle: 'Register farmer crop batches, set asking price in SOL, and receive escrow payouts.',
    actionHint: 'Log batch or collect SOL',
  },
  {
    id: 'inspector',
    subtitle: 'Confirm crop quality with a local inspection file and confirm physical delivery.',
    actionHint: 'Confirm quality or delivery',
  },
  {
    id: 'buyer',
    subtitle: 'Lock SOL payment in an escrow vault until delivery is confirmed.',
    actionHint: 'Fund escrow or confirm receipt',
  },
  {
    id: 'admin',
    subtitle: 'Set up the registry, approve inspectors, and settle disputed escrow orders.',
    actionHint: 'Manage inspectors and disputes',
  },
];

const FLOW_STEPS: { title: string; detail: string }[] = [
  {
    title: 'Cooperative logs the batch',
    detail: 'Crop, bag count, weight, harvest date and asking price are recorded with a photo fingerprint.',
  },
  {
    title: 'Inspector confirms quality',
    detail: 'An approved inspector stamps the claimed grade and moisture with their own evidence file.',
  },
  {
    title: 'Buyer locks SOL in escrow',
    detail: 'Payment goes into a program-owned vault — not to any person — until delivery is confirmed.',
  },
  {
    title: 'Inspector confirms delivery',
    detail: 'A second attestation records that the physical batch actually arrived.',
  },
  {
    title: 'Cooperative gets paid',
    detail: 'After a short buyer waiting period, the escrow vault releases the SOL automatically.',
  },
];

const TRUST_POINTS: { icon: React.FC<{ className?: string }>; title: string; detail: string }[] = [
  {
    icon: Lock,
    title: 'Buyer can’t lose the payment',
    detail: 'SOL sits in an escrow vault owned by the on-chain program, so the cooperative is guaranteed payment once delivery is confirmed — and the buyer is protected if it isn’t.',
  },
  {
    icon: FileCheck2,
    title: 'Every claim has accountable evidence',
    detail: 'Quality grades, moisture readings and deliveries are signed by a named inspector wallet, so attestations can be traced and revoked if an inspector misbehaves.',
  },
  {
    icon: ShieldCheck,
    title: 'Records live on Solana, not on trust',
    detail: 'Each batch has a digital passport on Solana Devnet that nobody can quietly edit after the fact — everyone sees the same history.',
  },
];

export const RoleLanding: React.FC<RoleLandingProps> = ({
  onSelectRole,
  batchCount,
  registryInitialized,
  onTryPracticeMode,
}) => {
  return (
    <section className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 max-w-3xl">
          Sell crop batches with payment locked in escrow until delivery is proven
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
          HarvestRail gives every crop batch a digital passport on Solana. Cooperatives log what they
          harvested, approved inspectors confirm quality and delivery, and the buyer’s SOL stays in a
          program-owned escrow vault until the batch arrives — so neither side has to go first.
          {batchCount > 0
            ? ` ${batchCount} crop ${batchCount === 1 ? 'batch is' : 'batches are'} currently recorded.`
            : ' No crop batches have been logged yet.'}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Runs on Solana Devnet — free test funds only
          </span>
          <span className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-full bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800">
            <PlayCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            New here? Turn on Practice mode (top of the page) to try the whole flow without a wallet.
          </span>
        </div>
        {!registryInitialized && (
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 max-w-3xl">
            First-time setup needed: the Admin wallet must click <strong>Initialize Registry</strong> on the Admin screen once before inspectors can be approved.
          </p>
        )}
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">How a sale works</h2>
        <ol className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {FLOW_STEPS.map((step, idx) => {
            const isLast = idx === FLOW_STEPS.length - 1;
            return (
              <li
                key={step.title}
                className={`relative flex flex-col gap-2 p-4 bg-white dark:bg-slate-900 border rounded-2xl ${
                  isLast
                    ? 'border-emerald-300 dark:border-emerald-700'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-7 h-7 text-xs font-bold rounded-full shrink-0 ${
                    isLast
                      ? 'bg-emerald-700 dark:bg-emerald-600 text-white'
                      : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                  }`}
                >
                  {idx + 1}
                </span>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  {step.title}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {step.detail}
                </p>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Why the money is safe</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {TRUST_POINTS.map((point) => {
            const Icon = point.icon;
            return (
              <div
                key={point.title}
                className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-start gap-4"
              >
                <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 shrink-0">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{point.title}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {point.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">I am a:</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {ROLE_CARDS.map((card, idx) => {
            const meta = ROLE_META[card.id];
            const Icon = meta.icon;
            const delayClass =
              idx === 1
                ? '[animation-delay:45ms]'
                : idx === 2
                ? '[animation-delay:90ms]'
                : idx === 3
                ? '[animation-delay:135ms]'
                : '';
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectRole(card.id)}
                className={`hr-fade-up ${delayClass} group text-left min-h-[168px] p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl hover:border-emerald-600 dark:hover:border-emerald-500 hover:-translate-y-0.5 active:scale-[0.99] transition-all duration-200 flex flex-col justify-between gap-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-2 px-2 py-1 text-xs font-semibold border rounded-md ${meta.badgeClass}`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{meta.label}</span>
                    </span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-800 dark:group-hover:text-emerald-400 transition-colors">
                      {meta.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {card.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  <span>{card.actionHint}</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1 shrink-0"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
