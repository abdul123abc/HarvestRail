import React from 'react';
import {
  FileSpreadsheet,
  Sprout,
  ShieldCheck,
  Landmark,
  Users,
  Code2,
  Plus,
  X,
} from 'lucide-react';
import { ActorProfile } from '../lib/protocol';
import { LAMPORTS_PER_SOL } from '../lib/solanaRpc';
import { shortAddress } from '../lib/crypto';

export type NavSection =
  | 'ledger'
  | 'farmer'
  | 'verifier'
  | 'buyer'
  | 'admin'
  | 'contract';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  activeWallet: string;
  adminWallet: string;
  actors: Record<string, ActorProfile>;
  adminBalanceLamports: number;
  onSwitchWallet: (wallet: string) => void;
  onOpenWalletModal: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'ledger', label: 'Passports Ledger', icon: FileSpreadsheet },
  { id: 'farmer', label: 'Farmer Desk', icon: Sprout },
  { id: 'verifier', label: 'Verifier Desk', icon: ShieldCheck },
  { id: 'buyer', label: 'Buyer Escrow', icon: Landmark },
  { id: 'admin', label: 'Admin Registry', icon: Users },
  { id: 'contract', label: 'Anchor Program', icon: Code2 },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  activeWallet,
  adminWallet,
  actors,
  adminBalanceLamports,
  onSwitchWallet,
  onOpenWalletModal,
  mobileOpen,
  onCloseMobile,
}) => {
  const actorList = Object.values(actors);
  const currentActor = actors[activeWallet];
  const isAdmin = activeWallet === adminWallet;
  const activeBalanceSol = isAdmin
    ? adminBalanceLamports / LAMPORTS_PER_SOL
    : (currentActor?.balanceLamports ?? 0) / LAMPORTS_PER_SOL;

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectSection('ledger');
            onCloseMobile();
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          HarvestRail
        </a>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              className={`w-full min-h-[42px] px-3 py-2 rounded-md text-sm font-medium flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-emerald-800 text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 bg-slate-50/70 space-y-3">
        <div>
          <label
            htmlFor="active-wallet-select"
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Active Actor Wallet
          </label>
          <select
            id="active-wallet-select"
            value={activeWallet}
            onChange={(e) => onSwitchWallet(e.target.value)}
            className="w-full min-h-[40px] px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            {actorList.map((actor) => (
              <option key={actor.wallet} value={actor.wallet}>
                {actor.role}: {actor.displayName}
                {!actor.active ? ' (Revoked)' : ''}
              </option>
            ))}
            <option value={adminWallet}>Admin: HarvestRail Registry</option>
          </select>
        </div>

        <div className="text-xs text-slate-600 space-y-1">
          <div className="flex items-center justify-between">
            <span>Role</span>
            <span className="font-semibold text-slate-900">
              {isAdmin
                ? 'Registry Admin'
                : currentActor
                ? `${currentActor.role}${currentActor.active ? '' : ' (Revoked)'}`
                : 'Unregistered'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>SOL Balance</span>
            <span className="font-mono font-semibold tabular-nums text-slate-900">
              {activeBalanceSol.toFixed(4)} SOL
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Pubkey</span>
            <span className="font-mono text-slate-700">{shortAddress(activeWallet, 5)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenWalletModal}
          className="w-full min-h-[40px] px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Register / Connect Wallet</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
