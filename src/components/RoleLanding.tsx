import React from 'react';
import { ArrowRight, ClipboardCheck, ShieldCheck, ShoppingBag, Sprout } from 'lucide-react';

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

export const RoleLanding: React.FC<RoleLandingProps> = ({
  onSelectRole,
  batchCount,
  registryInitialized,
}) => {
  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          I am a:
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
          Choose your role to see your single next action on Solana Devnet.
          {batchCount > 0
            ? ` ${batchCount} crop ${batchCount === 1 ? 'batch is' : 'batches are'} currently recorded.`
            : ' No crop batches have been logged yet.'}
        </p>
        {!registryInitialized && (
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            First-time setup needed: the Admin wallet must click <strong>Initialize Registry</strong> on the Admin screen once before inspectors can be approved.
          </p>
        )}
      </div>

      <ol className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 text-sm">
        {[
          'Cooperative logs batch',
          'Inspector confirms quality',
          'Buyer locks SOL in escrow',
          'Inspector confirms delivery',
          'Cooperative gets paid',
        ].map((step, idx) => (
          <li key={step} className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              {step}
            </span>
            {idx < 4 && (
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
            )}
          </li>
        ))}
      </ol>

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
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-800 dark:group-hover:text-emerald-400 transition-colors">
                    {meta.title}
                  </h2>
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
    </section>
  );
};
