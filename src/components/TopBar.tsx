import React from 'react';
import { Menu } from 'lucide-react';
import { NavSection } from './Sidebar';

interface TopBarProps {
  activeSection: NavSection;
  activeActorSummary: string;
  broadcastToDevnet: boolean;
  onOpenNetworkSettings: () => void;
  onOpenMobileMenu: () => void;
  onPrimaryAction: () => void;
}

const SECTION_TITLES: Record<NavSection, string> = {
  ledger: 'Maize Passports Ledger',
  farmer: 'Farmer Desk',
  verifier: 'Verifier Desk',
  buyer: 'Buyer Escrow',
  admin: 'Admin Registry',
  contract: 'Anchor Program',
};

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  activeActorSummary,
  broadcastToDevnet,
  onOpenNetworkSettings,
  onOpenMobileMenu,
  onPrimaryAction,
}) => {
  return (
    <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-8">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-100 shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>
        <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate whitespace-nowrap">
          HarvestRail / {SECTION_TITLES[activeSection]}
        </h1>
      </div>

      <div className="hidden md:flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap shrink-0">
        <span>{activeActorSummary}</span>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={onOpenNetworkSettings}
          className={`px-2 py-1 rounded border text-xs font-medium transition-colors ${
            broadcastToDevnet
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          {broadcastToDevnet ? 'Live Devnet Broadcast' : 'Local Ed25519 (Not Broadcast)'}
        </button>
      </div>

      <div className="shrink-0">
        <button
          type="button"
          onClick={onPrimaryAction}
          className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-emerald-800 rounded-md hover:bg-emerald-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          New Maize Batch
        </button>
      </div>
    </header>
  );
};
