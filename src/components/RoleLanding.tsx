import React from 'react';
import { ArrowRight, ClipboardCheck, ShieldCheck, ShoppingBag, Sprout } from 'lucide-react';

export type GuidedRole = 'cooperative' | 'inspector' | 'buyer' | 'admin';

interface RoleLandingProps {
  onSelectRole: (role: GuidedRole) => void;
  batchCount: number;
  registryInitialized: boolean;
}

const ROLE_CARDS: {
  id: GuidedRole;
  title: string;
  subtitle: string;
  actionHint: string;
  icon: React.FC<{ className?: string }>;
  accentClass: string;
}[] = [
  {
    id: 'cooperative',
    title: 'Cooperative or field agent',
    subtitle: 'Register farmer batches, log bag counts & asking price, and receive escrow payouts.',
    actionHint: 'Log a batch or track payout',
    icon: Sprout,
    accentClass: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
  {
    id: 'inspector',
    title: 'Inspector',
    subtitle: 'Confirm crop quality with a local inspection file and confirm physical delivery.',
    actionHint: 'Inspect batch or confirm delivery',
    icon: ClipboardCheck,
    accentClass: 'text-sky-700 bg-sky-50 border-sky-200',
  },
  {
    id: 'buyer',
    title: 'Buyer',
    subtitle: 'Lock SOL payment in an escrow vault until delivery is confirmed, or raise a dispute.',
    actionHint: 'Fund escrow or confirm receipt',
    icon: ShoppingBag,
    accentClass: 'text-amber-700 bg-amber-50 border-amber-200',
  },
  {
    id: 'admin',
    title: 'Admin',
    subtitle: 'Initialize the HarvestRail registry, approve or revoke inspectors, and resolve disputes.',
    actionHint: 'Manage inspectors & disputes',
    icon: ShieldCheck,
    accentClass: 'text-slate-700 bg-slate-100 border-slate-200',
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
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          I am a:
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
          Choose your role to follow a simple step-by-step flow on Solana Devnet.
          {batchCount > 0 ? ` ${batchCount} crop ${batchCount === 1 ? 'batch is' : 'batches are'} currently recorded.` : ''}
        </p>
        {!registryInitialized && (
          <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 inline-block">
            First-time setup needed: the Admin wallet must click <strong>Initialize Registry</strong> on the Admin screen once before inspectors can be approved.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {ROLE_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onSelectRole(card.id)}
              className="group text-left min-h-[132px] p-5 bg-white border border-slate-200 rounded-2xl shadow-xs hover:border-emerald-500 hover:shadow-md transition-all flex flex-col justify-between gap-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <div className="flex items-start gap-3.5">
                <div className={`p-2.5 rounded-xl border shrink-0 ${card.accentClass}`}>
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-emerald-800 transition-colors">
                    {card.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {card.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs font-semibold text-emerald-700">
                <span>{card.actionHint}</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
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
